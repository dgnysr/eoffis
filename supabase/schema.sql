-- AppBüro Web-App – Datenbank für Supabase
-- Einmal im Supabase-Dashboard unter „SQL Editor“ einfügen und ausführen (mehrfaches Ausführen ist unschädlich).
-- Jeder Betrieb sieht nur seine eigenen Daten (Row Level Security). Ablage als Dokumente je Pfad:
--   data/users/<Konto-ID>/<Bereich>                 Profil des Betriebs (Bereich: main oder demo)
--   data/users/<Konto-ID>/<Bereich>/<Sammlung>/<ID> Belege, Seiten, Fristen, Rechnungen, Antworten …

create table if not exists public.kv (
  path text primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  parent text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint kv_size check (octet_length(data::text) <= 262144),
  constraint kv_path check (path ~ '^data/users/[0-9a-f-]{36}(/[A-Za-z0-9_.~:@+-]{1,200})*$')
);
create index if not exists kv_parent_created on public.kv (parent, (data->>'created_at'), path);
create index if not exists kv_parent_doc on public.kv (parent, (data->>'docId'));
create index if not exists kv_parent_number on public.kv (parent, (data->>'number'));
create index if not exists kv_owner on public.kv (owner);

alter table public.kv enable row level security;
-- Zugriff nur auf den eigenen Bereich data/users/<eigene ID>
create or replace function public.kv_mine(p_path text) returns boolean
language sql stable set search_path = '' as $$
  select split_part(p_path, '/', 1) = 'data' and split_part(p_path, '/', 2) = 'users'
     and split_part(p_path, '/', 3) = (select auth.uid())::text
$$;
drop policy if exists "eigene Daten" on public.kv;
create policy "eigene Daten" on public.kv for all to authenticated
  using (owner = (select auth.uid()) and public.kv_mine(path))
  with check (owner = (select auth.uid()) and public.kv_mine(path));

create or replace function public.kv_touch() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.parent := regexp_replace(new.path, '/[^/]+$', '');
  return new;
end $$;
drop trigger if exists kv_touch on public.kv;
create trigger kv_touch before insert or update on public.kv for each row execute function public.kv_touch();

-- Kurze Sperren (z. B. fortlaufende Rechnungsnummer, zwei Geräte gleichzeitig)
create table if not exists public.kv_lease (
  path text primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  holder text not null,
  until timestamptz not null
);
alter table public.kv_lease enable row level security;
drop policy if exists "eigene Sperren" on public.kv_lease;
create policy "eigene Sperren" on public.kv_lease for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

create or replace function public.kv_acquire(p_path text, p_holder text, p_ttl_ms int default 30000) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare l public.kv_lease; v_until timestamptz := now() + make_interval(secs => least(600000, greatest(1000, coalesce(p_ttl_ms, 30000))) / 1000.0);
begin
  if not public.kv_mine(p_path) then raise exception 'not allowed'; end if;
  select * into l from public.kv_lease where path = p_path for update;
  if found and l.until > now() and l.holder <> p_holder then
    return jsonb_build_object('acquired', false, 'expiresAt', l.until);
  end if;
  insert into public.kv_lease (path, holder, until) values (p_path, p_holder, v_until)
  on conflict (path) do update set holder = excluded.holder, until = excluded.until;
  return jsonb_build_object('acquired', true, 'holder', p_holder, 'expiresAt', v_until);
end $$;
grant execute on function public.kv_acquire(text, text, int) to authenticated;

-- KI-Tageskontingent je Konto (schützt vor Kostenfallen)
-- Zähler ändert NUR der Server (Funktion „ai“ mit Service-Schlüssel); Nutzer können ihn weder erhöhen noch zurücksetzen.
create table if not exists public.ai_usage (
  owner uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  calls integer not null default 0,
  primary key (owner, day)
);
alter table public.ai_usage enable row level security;
drop policy if exists "eigenes Kontingent lesen" on public.ai_usage;
create policy "eigenes Kontingent lesen" on public.ai_usage for select to authenticated using (owner = (select auth.uid()));
-- alte, für Nutzer aufrufbare Fassungen entfernen (Sicherheitslücke bis 08.11.2026)
drop function if exists public.ai_take(int, int);
drop function if exists public.ai_give_back();
create or replace function public.ai_take(p_owner uuid, p_limit int, p_demo_limit int) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare lim int; used int; anon boolean;
begin
  if p_owner is null then raise exception 'Nicht angemeldet'; end if;
  select coalesce(is_anonymous, false) into anon from auth.users where id = p_owner;
  if not found then raise exception 'Konto unbekannt'; end if;
  lim := case when anon then p_demo_limit else p_limit end;
  insert into public.ai_usage (owner, day, calls) values (p_owner, current_date, 1)
  on conflict (owner, day) do update set calls = public.ai_usage.calls + 1 where public.ai_usage.calls < lim
  returning calls into used;
  if used is null then return jsonb_build_object('ok', false, 'limit', lim, 'anon', anon); end if;
  return jsonb_build_object('ok', true, 'used', used, 'limit', lim, 'anon', anon);
end $$;
create or replace function public.ai_give_back(p_owner uuid) returns void
language sql security definer set search_path = public as $$
  update public.ai_usage set calls = greatest(calls - 1, 0) where owner = p_owner and day = current_date;
$$;
revoke all on function public.ai_take(uuid, int, int) from public, anon, authenticated;
revoke all on function public.ai_give_back(uuid) from public, anon, authenticated;
grant execute on function public.ai_take(uuid, int, int) to service_role;
grant execute on function public.ai_give_back(uuid) to service_role;


-- Kostenbremse für die KI (08.12.2026): geschätzte KI-Kosten je Tag (USD), nur der Server schreibt.
-- Die Funktion „ai“ prüft vor jeder Auswertung Tages- und Monatsdeckel (AI_DAY_CAP_USD, AI_MONTH_CAP_USD) und bucht danach die Kosten aus den Token-Angaben.
create table if not exists public.ai_spend (
  day date primary key default current_date,
  usd numeric(12,4) not null default 0,
  calls integer not null default 0
);
alter table public.ai_spend enable row level security;
revoke all on public.ai_spend from public, anon, authenticated;
create or replace function public.ai_budget(p_day_cap numeric, p_month_cap numeric) returns jsonb
language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'day', coalesce((select usd from public.ai_spend where day = current_date), 0),
    'month', coalesce((select sum(usd) from public.ai_spend where day >= date_trunc('month', current_date)::date), 0),
    'ok', coalesce((select usd from public.ai_spend where day = current_date), 0) < p_day_cap
      and coalesce((select sum(usd) from public.ai_spend where day >= date_trunc('month', current_date)::date), 0) < p_month_cap);
$$;
create or replace function public.ai_spend_add(p_usd numeric) returns void
language sql security definer set search_path = public as $$
  insert into public.ai_spend (day, usd, calls) values (current_date, greatest(p_usd, 0), 1)
  on conflict (day) do update set usd = public.ai_spend.usd + greatest(p_usd, 0), calls = public.ai_spend.calls + 1;
$$;
revoke all on function public.ai_budget(numeric, numeric) from public, anon, authenticated;
revoke all on function public.ai_spend_add(numeric) from public, anon, authenticated;
grant execute on function public.ai_budget(numeric, numeric) to service_role;
grant execute on function public.ai_spend_add(numeric) to service_role;

-- Rechte ausdrücklich vergeben (funktioniert auch, wenn „Neue Tabellen automatisch anzeigen“ beim Projekt ausgeschaltet ist)
grant usage on schema public to authenticated;
grant execute on function public.kv_mine(text) to authenticated;
grant select, insert, update, delete on public.kv, public.kv_lease to authenticated;
grant select on public.ai_usage to authenticated;

-- ===== Paket 2 (08.11.2026): Morgen-Erinnerung (Web Push) =====
-- Ein Eintrag je Gerät; jeder sieht und ändert nur seine eigenen Geräte.
create table if not exists public.push_subs (
  endpoint text primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  lang text not null default 'de',
  space text not null default 'main',
  created_at timestamptz not null default now(),
  last_sent timestamptz
);
alter table public.push_subs enable row level security;
drop policy if exists "eigene Geräte" on public.push_subs;
create policy "eigene Geräte" on public.push_subs for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
grant select, insert, update, delete on public.push_subs to authenticated;

-- Täglicher Aufruf um 06:00 UTC (= 07:00 Winterzeit / 08:00 Sommerzeit in Deutschland).
-- GEHEIM durch denselben Wert wie das Secret CRON_SECRET der Funktion appbuero-api ersetzen; PROJEKT durch die Projekt-ID.
-- create extension if not exists pg_cron; create extension if not exists pg_net;
-- select cron.unschedule('appbuero-morgen') where exists (select 1 from cron.job where jobname = 'appbuero-morgen');
-- select cron.schedule('appbuero-morgen', '0 6 * * *', $$
--   select net.http_post(url := 'https://PROJEKT.supabase.co/functions/v1/appbuero-api',
--     headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', 'GEHEIM'),
--     body := '{"action":"push_daily"}'::jsonb) $$);

-- ===== Freigabe-Links für den Steuerberater (Paket 3) =====
-- Im Speicher liegen nur im Browser verschlüsselte Dateien (AES-GCM); der Schlüssel steht nur im Link (#…) und im Code.
create table if not exists public.shares (
  id text primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  path text not null,
  filename text,
  size bigint,
  count int not null default 1,
  days int,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_opened_at timestamptz,
  created_at timestamptz not null default now()
);
-- Herztest EO-CL-29 (08.12.2026): Prüfwert des Codes + Sperre nach 5 falschen Codes (Server entschlüsselt weiterhin nichts)
alter table public.shares add column if not exists code_hash text;
alter table public.shares add column if not exists fails int not null default 0;
alter table public.shares add column if not exists locked_at timestamptz;
alter table public.shares enable row level security;
drop policy if exists "eigene Freigaben" on public.shares;
create policy "eigene Freigaben" on public.shares for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
grant select, insert, update, delete on public.shares to authenticated;

insert into storage.buckets (id, name, public, file_size_limit) values ('shares', 'shares', false, 52428800)
  on conflict (id) do nothing;
drop policy if exists "eigene Freigabe-Dateien" on storage.objects;
create policy "eigene Freigabe-Dateien" on storage.objects for all to authenticated
  using (bucket_id = 'shares' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'shares' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Abgelaufene Freigaben täglich löschen (optional, mit pg_cron):
-- select cron.schedule('appbuero-freigaben', '30 3 * * *', $$ delete from storage.objects o using public.shares s
--   where o.bucket_id = 'shares' and o.name = s.path and (s.expires_at < now() - interval '1 day' or s.revoked_at is not null);
--   delete from public.shares where expires_at < now() - interval '30 days' $$);

-- ===== Sicherheit & Probezeit (Paket A/B, 08.11.2026) =====
-- Zeiträume an EINER Stelle (Regel Dogan 05.12.2026, für alle Konten gleich – mit und ohne E-Mail):
-- Tag 1–35 Test mit vollem Umfang (Hinweis ab Tag 28), Tag 36–65 nur lesen + „Alles herunterladen“, Tag 66 Löschung
-- (letzte Warnung 7 Tage vorher; nie, solange eine Anfrage „AppBüro weiter nutzen“ vorliegt). Art. 5/28 DSGVO.
-- Auf ausdrücklichen Wunsch löscht der Kunde sofort selbst (Aktion account_delete). Speicher: 200 MB je Konto, 20 MB ohne E-Mail.
create or replace function public.appbuero_plan() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('warn_days', 28, 'trial_days', 35, 'readonly_days', 30, 'delete_warn_days', 7,
    'quota_bytes', 200 * 1024 * 1024, 'quota_anon_bytes', 20 * 1024 * 1024,
    -- Pflichtpunkt 12 (Dogan 11.12.2026): zahlende Kunden nach Vertragsende 90 Tage nur lesen, dann Löschung
    'contract_readonly_days', 90,
    -- Dogan 18.12.2026: „AppBüro weiter nutzen“ ohne Bezahlung gilt 30 Tage ab Anfrage (einmalig), danach Lesemodus und Löschung wie beim Test
    'request_days', 30)
$$;

-- Freischaltung (status 'active') und Probezeit-Status je Konto (Zeile fehlt = Probezeit ab Kontoerstellung)
create table if not exists public.subscriptions (
  owner uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'trial' check (status in ('trial', 'active')),
  trial_start timestamptz,
  extra_bytes bigint not null default 0,
  abo_requested_at timestamptz,
  notified_warn timestamptz, notified_end timestamptz, notified_delwarn timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.subscriptions add column if not exists notified_remind timestamptz;
-- Pflichtpunkt 12: bezahlt bis (leer = unbefristet freigeschaltet; später setzt das Bezahlsystem den Wert)
-- und verschickte Hinweise nach Vertragsende ({"cend": Zeit, "c30": …}; zählen nur, wenn nach paid_until verschickt)
alter table public.subscriptions add column if not exists paid_until timestamptz;
alter table public.subscriptions add column if not exists contract_notified jsonb not null default '{}'::jsonb;
alter table public.subscriptions enable row level security;
drop policy if exists "eigenes Abo lesen" on public.subscriptions;
create policy "eigenes Abo lesen" on public.subscriptions for select to authenticated using (owner = (select auth.uid()));
revoke insert, update, delete on public.subscriptions from anon, authenticated;
grant select on public.subscriptions to authenticated;

-- KI-Monatsgrenzen je Paket (Dogan 16.12.2026): Start 120 Auswertungen + 3 $ Kostenbremse je Monat,
-- Komplett und Testphase 300 + 5 $. Konten ohne E-Mail behalten zusätzlich ihr Tageslimit (5).
-- Paket eines freigeschalteten Kontos: subscriptions.plan ('start' | 'komplett'); leer = Komplett (Testphase, Anfrage, ältere Freischaltungen).
alter table public.subscriptions add column if not exists plan text check (plan in ('start', 'komplett'));
-- geschätzte KI-Kosten je Konto und Tag (USD), nur der Server schreibt
alter table public.ai_usage add column if not exists usd numeric(12,4) not null default 0;
create or replace function public.ai_take_month(p_owner uuid, p_demo_limit int, p_start_limit int, p_full_limit int,
  p_start_usd numeric, p_full_usd numeric) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare anon boolean; pl text; lim int; cap numeric; m_calls int; m_usd numeric; d_calls int; m0 date := date_trunc('month', current_date)::date;
begin
  if p_owner is null then raise exception 'Nicht angemeldet'; end if;
  select coalesce(is_anonymous, false) into anon from auth.users where id = p_owner;
  if not found then raise exception 'Konto unbekannt'; end if;
  -- gleichzeitige Anfragen desselben Kontos nacheinander zählen (keine Überschreitung durch Parallelaufrufe)
  perform pg_advisory_xact_lock(hashtextextended('ai_take_month:' || p_owner::text, 0));
  select case when s.status = 'active' and s.plan = 'start' then 'start' else 'komplett' end into pl
    from public.subscriptions s where s.owner = p_owner;
  pl := coalesce(pl, 'komplett');
  lim := case when pl = 'start' then p_start_limit else p_full_limit end;
  cap := case when pl = 'start' then p_start_usd else p_full_usd end;
  select coalesce(sum(calls), 0), coalesce(sum(usd), 0) into m_calls, m_usd from public.ai_usage where owner = p_owner and day >= m0;
  select coalesce(max(calls), 0) into d_calls from public.ai_usage where owner = p_owner and day = current_date;
  if anon and d_calls >= p_demo_limit then
    return jsonb_build_object('ok', false, 'reason', 'day', 'limit', p_demo_limit, 'anon', true, 'plan', pl);
  end if;
  if m_calls >= lim then return jsonb_build_object('ok', false, 'reason', 'count', 'used', m_calls, 'limit', lim, 'anon', anon, 'plan', pl); end if;
  if m_usd >= cap then return jsonb_build_object('ok', false, 'reason', 'cost', 'used', m_calls, 'limit', lim, 'anon', anon, 'plan', pl); end if;
  insert into public.ai_usage (owner, day, calls) values (p_owner, current_date, 1)
  on conflict (owner, day) do update set calls = public.ai_usage.calls + 1;
  return jsonb_build_object('ok', true, 'used', m_calls + 1, 'limit', lim, 'anon', anon, 'plan', pl);
end $$;
create or replace function public.ai_user_spend_add(p_owner uuid, p_usd numeric) returns void
language sql security definer set search_path = public as $$
  insert into public.ai_usage (owner, day, calls, usd) values (p_owner, current_date, 0, greatest(coalesce(p_usd, 0), 0))
  on conflict (owner, day) do update set usd = public.ai_usage.usd + greatest(coalesce(p_usd, 0), 0);
$$;
revoke all on function public.ai_take_month(uuid, int, int, int, numeric, numeric) from public, anon, authenticated;
revoke all on function public.ai_user_spend_add(uuid, numeric) from public, anon, authenticated;
grant execute on function public.ai_take_month(uuid, int, int, int, numeric, numeric) to service_role;
grant execute on function public.ai_user_spend_add(uuid, numeric) to service_role;

-- Belegter Speicher je Konto (wird bei jedem Schreiben in kv automatisch mitgezählt)
create table if not exists public.kv_usage (
  owner uuid primary key references auth.users(id) on delete cascade,
  bytes bigint not null default 0
);
alter table public.kv_usage enable row level security;
drop policy if exists "eigener Speicher lesen" on public.kv_usage;
create policy "eigener Speicher lesen" on public.kv_usage for select to authenticated using (owner = (select auth.uid()));
revoke insert, update, delete on public.kv_usage from anon, authenticated;
grant select on public.kv_usage to authenticated;

-- Zustand eines Kontos: trial | active | readonly | expired (+ Fristen, Speicher)
create or replace function public.appbuero_account(p_owner uuid) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare u record; s public.subscriptions; pl jsonb := public.appbuero_plan(); st timestamptz; state text; used bigint; lim bigint;
  req_end timestamptz; te timestamptz;
begin
  select id, created_at, coalesce(is_anonymous, false) as anon, email into u from auth.users where id = p_owner;
  if not found then return null; end if;
  select * into s from public.subscriptions where owner = p_owner;
  st := coalesce(s.trial_start, u.created_at);
  select coalesce(bytes, 0) into used from public.kv_usage where owner = p_owner;
  lim := (case when u.anon then pl->>'quota_anon_bytes' else pl->>'quota_bytes' end)::bigint + coalesce(s.extra_bytes, 0);
  -- Pflichtpunkt 12 (Dogan 11.12.2026): Vertrag beendet (paid_until vorbei) → 90 Tage nur lesen + „Alles herunterladen“, dann Löschung.
  -- Wie beim Test (EO-BT-13): Nach „Ich möchte AppBüro weiter nutzen“ (Anfrage nach Vertragsende) alles nutzbar, keine Löschung.
  if s.status = 'active' and s.paid_until is not null and now() >= s.paid_until then
    state := case when s.abo_requested_at >= s.paid_until then 'requested'
      when now() < s.paid_until + make_interval(days => (pl->>'contract_readonly_days')::int) then 'readonly'
      else 'expired' end;
    return jsonb_build_object('state', state, 'contract', true, 'anon', u.anon, 'has_email', u.email is not null and u.email <> '',
      'trial_start', st, 'paid_until', s.paid_until, 'warn_at', s.paid_until, 'trial_end', s.paid_until,
      'delete_at', s.paid_until + make_interval(days => (pl->>'contract_readonly_days')::int),
      'used_bytes', coalesce(used, 0), 'quota_bytes', lim, 'abo_requested', coalesce(s.abo_requested_at >= s.paid_until, false));
  end if;
  -- Blindtest 07.12.2026 (EO-BT-13, Dogan): Nach „Unverbindlich anfragen“ sofort wieder voller Umfang (Zustand 'requested').
  -- Dogan 18.12.2026: das gilt 30 Tage ab Anfrage (request_days). Danach geht es weiter wie beim Test: Lesemodus 30 Tage
  -- ab dem späteren Ende (Test oder Anfrage), dann Löschung mit Warnung. Eine zweite Anfrage verlängert nicht (abo_request).
  req_end := s.abo_requested_at + make_interval(days => (pl->>'request_days')::int);
  te := greatest(st + make_interval(days => (pl->>'trial_days')::int), coalesce(req_end, '-infinity'::timestamptz));
  state := case when s.status = 'active' then 'active'
    when req_end is not null and now() < req_end then 'requested'
    when now() < st + make_interval(days => (pl->>'trial_days')::int) then 'trial'
    when now() < te + make_interval(days => (pl->>'readonly_days')::int) then 'readonly'
    else 'expired' end;
  return jsonb_build_object('state', state, 'contract', false, 'anon', u.anon, 'has_email', u.email is not null and u.email <> '',
    'trial_start', st, 'paid_until', s.paid_until,
    'warn_at', st + make_interval(days => (pl->>'warn_days')::int),
    'trial_end', te,
    'delete_at', te + make_interval(days => (pl->>'readonly_days')::int),
    'request_until', req_end,
    'used_bytes', coalesce(used, 0), 'quota_bytes', lim, 'abo_requested', s.abo_requested_at is not null);
end $$;
revoke all on function public.appbuero_account(uuid) from public, anon, authenticated;
grant execute on function public.appbuero_account(uuid) to service_role;
-- Für die App: nur das eigene Konto
create or replace function public.account_info() returns jsonb
language sql stable security definer set search_path = public as $$ select public.appbuero_account(auth.uid()) $$;
revoke all on function public.account_info() from public, anon;
grant execute on function public.account_info() to authenticated;
-- „AppBüro weiter nutzen“ – Anfrage (bis das Bezahlsystem steht: Anfrage vormerken, Betreiber schaltet frei)
create or replace function public.abo_request() returns jsonb
language sql security definer set search_path = public as $$
  -- Dogan 18.12.2026: nur EINE Anfrage im Test (30 Tage); nach Vertragsende (paid_until) zählt eine neue Anfrage
  insert into public.subscriptions (owner, abo_requested_at) values (auth.uid(), now())
  on conflict (owner) do update set abo_requested_at = case
      when public.subscriptions.abo_requested_at is null
        or (public.subscriptions.paid_until is not null and public.subscriptions.abo_requested_at < public.subscriptions.paid_until) then now()
      else public.subscriptions.abo_requested_at end,
    updated_at = now();
  select public.appbuero_account(auth.uid());
$$;
revoke all on function public.abo_request() from public, anon;
grant execute on function public.abo_request() to authenticated;

-- Schreibschutz: nach der Probezeit nur lesen (Löschen bleibt erlaubt)
create or replace function public.kv_guard_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare st text;
begin
  -- P3 (11.12.2026): Testphase nur mit Einladungscode – ohne eingelösten Code wird nichts gespeichert
  if not public.invite_ok(new.owner) then
    raise exception 'appbuero_invite_required' using errcode = 'P0001', hint = 'Einladungscode fehlt';
  end if;
  st := public.appbuero_account(new.owner)->>'state';
  if st in ('readonly', 'expired') then
    raise exception 'appbuero_read_only' using errcode = 'P0001', hint = 'Probezeit abgelaufen – nur lesen';
  end if;
  return new;
end $$;
drop trigger if exists kv_guard_write on public.kv;
create trigger kv_guard_write before insert or update on public.kv for each row execute function public.kv_guard_write();

-- Speicher zählen und Limit prüfen (AFTER-Trigger: bei „upsert“ wird nur einmal gezählt; Fehler macht das Schreiben rückgängig)
create or replace function public.kv_account_bytes() returns trigger
language plpgsql security definer set search_path = public as $$
declare o uuid; delta bigint; total bigint; lim bigint;
begin
  if tg_op = 'DELETE' then
    -- nur abziehen, nie neu anlegen: beim Löschen eines Kontos ist der Nutzer schon weg (sonst Fremdschlüssel-Fehler)
    update public.kv_usage set bytes = greatest(bytes - (octet_length(old.path) + octet_length(old.data::text)), 0) where owner = old.owner;
    return null;
  end if;
  if tg_op = 'INSERT' then o := new.owner; delta := octet_length(new.path) + octet_length(new.data::text);
  else o := new.owner; delta := (octet_length(new.path) + octet_length(new.data::text)) - (octet_length(old.path) + octet_length(old.data::text));
  end if;
  if delta = 0 then return null; end if;
  insert into public.kv_usage (owner, bytes) values (o, greatest(delta, 0))
  on conflict (owner) do update set bytes = greatest(public.kv_usage.bytes + delta, 0)
  returning bytes into total;
  if delta > 0 then
    lim := (public.appbuero_account(o)->>'quota_bytes')::bigint;
    if total > lim then
      raise exception 'appbuero_quota' using errcode = 'P0001', hint = 'Speicher voll';
    end if;
  end if;
  return null;
end $$;
drop trigger if exists kv_account_bytes on public.kv;
create trigger kv_account_bytes after insert or update or delete on public.kv for each row execute function public.kv_account_bytes();
-- Bestehende Daten einmalig nachzählen
insert into public.kv_usage (owner, bytes)
  select owner, sum(octet_length(path) + octet_length(data::text)) from public.kv group by owner
  on conflict (owner) do update set bytes = excluded.bytes;

-- Lexware-Schlüssel u. Ä.: nur verschlüsselt und nur für den Server (keine Rechte für Nutzer)
create table if not exists public.secrets (
  owner uuid not null references auth.users(id) on delete cascade,
  name text not null,
  value_enc text not null,
  hint text,
  updated_at timestamptz not null default now(),
  primary key (owner, name)
);
alter table public.secrets enable row level security;
revoke all on public.secrets from anon, authenticated;

-- Täglicher Lauf: wer bekommt welche Nachricht, wer wird gelöscht (nur Server)
drop function if exists public.appbuero_trial_due();
create or replace function public.appbuero_trial_due() returns table (owner uuid, email text, anon boolean, stage text, delete_at timestamptz)
language sql stable security definer set search_path = public, auth as $$
  with a as (
    select u.id, u.email, coalesce(u.is_anonymous, false) as anon, s.notified_end, s.notified_warn, s.abo_requested_at,
      public.appbuero_account(u.id) as acc, s.notified_delwarn
    from auth.users u left join public.subscriptions s on s.owner = u.id
    where coalesce(s.status, 'trial') <> 'active'
  ), b as (
    select a.*, (acc->>'delete_at')::timestamptz as del_at,
      make_interval(days => (public.appbuero_plan()->>'delete_warn_days')::int) as dw
    from a
  ), c as (
    -- Eine Löschwarnung zählt nur, wenn sie im letzten Zeitfenster vor der Löschung verschickt wurde (alte Warnungen nach früheren Regeln nicht)
    select b.*, (notified_delwarn is not null and notified_delwarn >= del_at - dw - interval '1 day') as warned,
      (notified_end is not null and notified_end >= (acc->>'trial_end')::timestamptz - interval '1 day') as ended,
      (notified_warn is not null and notified_warn >= (acc->>'warn_at')::timestamptz - interval '1 day') as warned_trial
    from b
  )
  -- Gelöscht wird nur nach einer Warnung, die mindestens 7 Tage vorher verschickt wurde (auch nach Ausfall des täglichen Laufs),
  -- und nie, solange eine Anfrage „AppBüro weiter nutzen“ läuft (30 Tage ab Anfrage, Dogan 18.12.2026; Zustand 'requested').
  -- Ohne E-Mail gehen dieselben Nachrichten nur als Push (Stufen anon_*); die App zeigt sie zusätzlich an.
  select id, email, anon, case
      when (acc->>'state') not in ('trial', 'readonly', 'expired') then null
      when (acc->>'state') = 'expired' and not warned then case when anon then 'anon_delwarn' else 'delete_warn' end
      when (acc->>'state') = 'expired' and notified_delwarn <= now() - dw then 'delete'
      when (acc->>'state') = 'expired' then null
      when (acc->>'state') = 'readonly' and now() >= del_at - dw and not warned then case when anon then 'anon_delwarn' else 'delete_warn' end
      when (acc->>'state') = 'readonly' and now() >= del_at - dw then null
      when (acc->>'state') = 'readonly' and not ended then case when anon then 'anon_end' else 'end' end
      when (acc->>'state') = 'trial' and now() >= (acc->>'warn_at')::timestamptz and not warned_trial then case when anon then 'anon_warn' else 'warn' end
    end as stage, del_at
  from c
$$;
revoke all on function public.appbuero_trial_due() from public, anon, authenticated;
grant execute on function public.appbuero_trial_due() to service_role;
grant select, insert, update, delete on public.subscriptions, public.secrets, public.kv_usage to service_role;

-- Pflichtpunkt 12 (Dogan 11.12.2026): Hinweise nach Vertragsende und Löschung (nur Server, täglicher Lauf)
-- P = paid_until, D = P + 90 Tage. Stufen: cend (ab P), c30 (ab P+30), c14/c7/c2 (ab D-14/-7/-2), c_delete (ab D,
-- frühestens 2 Tage nach dem letzten Hinweis c2). Es wird immer nur die jüngste fällige Stufe geschickt (nach Ausfall des
-- täglichen Laufs keine Nachrichten-Flut). Ein Hinweis zählt nur, wenn er nach P verschickt wurde (nach Verlängerung beginnt alles neu).
create or replace function public.appbuero_contract_due() returns table (owner uuid, email text, anon boolean, stage text, delete_at timestamptz)
language sql stable security definer set search_path = public, auth as $$
  with a as (
    select u.id, u.email, coalesce(u.is_anonymous, false) as anon, s.paid_until as p, s.contract_notified as n,
      s.paid_until + make_interval(days => (public.appbuero_plan()->>'contract_readonly_days')::int) as d
    from public.subscriptions s join auth.users u on u.id = s.owner
    where s.status = 'active' and s.paid_until is not null and s.paid_until <= now()
      and (s.abo_requested_at is null or s.abo_requested_at < s.paid_until)
  ), b as (
    select a.*, case when now() >= d - interval '2 days' then 'c2' when now() >= d - interval '7 days' then 'c7'
        when now() >= d - interval '14 days' then 'c14' when now() >= p + interval '30 days' then 'c30' else 'cend' end as cur,
      nullif(n->>'c2', '')::timestamptz as c2_at
    from a
  )
  select id, email, anon, case
      when c2_at is not null and c2_at >= p and now() >= d and c2_at <= now() - interval '2 days' then 'c_delete'
      when coalesce(nullif(n->>cur, '')::timestamptz < p, true) then cur
    end as stage, d
  from b
$$;
revoke all on function public.appbuero_contract_due() from public, anon, authenticated;
grant execute on function public.appbuero_contract_due() to service_role;

-- Eigenes Betreiber-Konto dauerhaft freischalten (E-Mail anpassen, dann ausführen):
-- insert into public.subscriptions (owner, status) select id, 'active' from auth.users where email = 'DEINE@MAIL.DE'
--   on conflict (owner) do update set status = 'active';
-- Täglicher Lauf (ersetzt den Morgen-Erinnerungs-Aufruf oben; GEHEIM und PROJEKT ersetzen):
-- select cron.unschedule('appbuero-morgen') where exists (select 1 from cron.job where jobname = 'appbuero-morgen');
-- select cron.schedule('appbuero-morgen', '0 6 * * *', $$
--   select net.http_post(url := 'https://PROJEKT.supabase.co/functions/v1/appbuero-api',
--     headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', 'GEHEIM'),
--     body := '{"action":"daily"}'::jsonb, timeout_milliseconds := 300000) $$);

-- ===== Betriebs-Akte (18.11.2026): Branchen und Pflichtenlisten =====
-- Kundendaten der neuen Module liegen wie alles andere in kv (eigene Sammlungen, keine neue Tabelle nötig):
--   …/<Bereich>/assets/<ID>  Inventar (aus Rechnungen)   …/<Bereich>/duties/<ID>  Pflichten des Betriebs (aus Vorlage oder eigene)
--   …/<Bereich>/offers/<ID>  Angebote/Vergleiche         weitere Sammlungen jederzeit ohne Datenbank-Änderung möglich
-- Die Vorlagen unten sind für alle Konten lesbar; ändern kann sie nur der Betreiber (SQL Editor / Service-Schlüssel).
create table if not exists public.industries (
  key text primary key check (key ~ '^[a-z0-9_]{2,40}$'),
  parent text references public.industries(key) on delete set null, -- z. B. juwelier → einzelhandel: erbt dessen Pflichten
  names jsonb not null default '{}'::jsonb,   -- {"de":"Juwelier","tr":"Kuyumcu",…}; fehlende Sprache → de
  aliases text[] not null default '{}',       -- Suchwörter („Goldschmied“, „Uhren“)
  sort int not null default 100,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.duty_templates (
  id text primary key check (id ~ '^[a-z0-9_.-]{2,80}$'),
  industry text not null references public.industries(key) on delete cascade, -- 'alle' = gilt für jeden Betrieb
  title jsonb not null,                        -- {"de":"…", …}
  description jsonb not null default '{}'::jsonb,
  category text not null default 'sonstiges',  -- frei wählbar (hygiene, personal, steuer, geraete, versicherung …)
  recur text not null default 'yearly' check (recur in ('once', 'monthly', 'quarterly', 'halfyearly', 'yearly', 'every_n_months', 'event')),
  every_months int check (every_months is null or every_months between 1 and 240),
  due_rule jsonb not null default '{}'::jsonb, -- z. B. {"month":3,"day":31} oder {"after":"hire","days":14}; App wertet aus
  proof text,                                  -- welcher Nachweis gescannt werden soll
  legal_ref text, source_url text,
  conditions jsonb not null default '{}'::jsonb, -- {"min_employees":1,"facts":{"has_vehicle":true}}; leer = immer
  priority int not null default 2 check (priority between 1 and 3),
  version int not null default 1,              -- erhöhen bei inhaltlicher Änderung → App kann Kunden auf Neuerung hinweisen
  active boolean not null default true,
  sort int not null default 100,
  updated_at timestamptz not null default now()
);
create index if not exists duty_templates_industry on public.duty_templates (industry) where active;
alter table public.industries enable row level security;
alter table public.duty_templates enable row level security;
drop policy if exists "Branchen lesen" on public.industries;
create policy "Branchen lesen" on public.industries for select to anon, authenticated using (active);
drop policy if exists "Pflichtvorlagen lesen" on public.duty_templates;
create policy "Pflichtvorlagen lesen" on public.duty_templates for select to authenticated using (active);
revoke insert, update, delete on public.industries, public.duty_templates from anon, authenticated;
grant select on public.industries to anon, authenticated;
grant select on public.duty_templates to authenticated;
grant select, insert, update, delete on public.industries, public.duty_templates to service_role;

-- Passende Pflichtenliste: allgemeine Pflichten + gewählte Branchen + deren Oberbranchen.
-- p_facts = Angaben des Betriebs (z. B. {"employees":3,"has_vehicle":true}); „applies“ = Bedingungen erfüllt
-- (die App zeigt nicht zutreffende als „trifft evtl. zu“, damit nichts unbemerkt wegfällt). Unbekannte Branchen → nur allgemeine.
create or replace function public.duty_list(p_industries text[], p_facts jsonb default '{}'::jsonb)
returns table (id text, industry text, title jsonb, description jsonb, category text, recur text, every_months int,
  due_rule jsonb, proof text, legal_ref text, source_url text, priority int, version int, applies boolean)
language sql stable security invoker set search_path = public as $$
  with recursive chain(key, depth) as (
    select i.key, 0 from public.industries i where i.key = any(coalesce(p_industries, '{}')) or i.key = 'alle'
    union
    select i.parent, c.depth + 1 from chain c join public.industries i on i.key = c.key where i.parent is not null and c.depth < 10
  )
  select t.id, t.industry, t.title, t.description, t.category, t.recur, t.every_months, t.due_rule, t.proof, t.legal_ref,
    t.source_url, t.priority, t.version,
    (coalesce((t.conditions->>'min_employees')::int, 0) <= coalesce((p_facts->>'employees')::numeric, 0)
      and coalesce(p_facts, '{}'::jsonb) @> coalesce(t.conditions->'facts', '{}'::jsonb)) as applies
  from public.duty_templates t
  where t.active and t.industry in (select key from chain)
  order by t.priority, t.sort, t.id
$$;
revoke all on function public.duty_list(text[], jsonb) from public, anon;
grant execute on function public.duty_list(text[], jsonb) to authenticated;

-- Branche fehlt? Kunde kann sie vorschlagen (nur eigene Vorschläge sichtbar; Betreiber sieht alle im Dashboard)
create table if not exists public.industry_requests (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  note text check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default now()
);
alter table public.industry_requests enable row level security;
drop policy if exists "eigene Vorschläge" on public.industry_requests;
create policy "eigene Vorschläge" on public.industry_requests for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
revoke update on public.industry_requests from anon, authenticated;
grant select, insert, delete on public.industry_requests to authenticated;

-- Grundbestand Branchen (Inhalte der Pflichtenlisten folgen mit Modul B; Namen ergänzbar)
insert into public.industries (key, parent, names, aliases, sort) values
  ('alle', null, '{"de":"Alle Betriebe"}', '{}', 0),
  ('einzelhandel', null, '{"de":"Einzelhandel"}', '{Laden,Geschäft,Shop}', 10),
  ('juwelier', 'einzelhandel', '{"de":"Juwelier"}', '{Goldschmied,Uhren,Schmuck,Edelmetall}', 11),
  ('immobilienmakler', null, '{"de":"Immobilienmakler"}', '{Makler,Immobilien,Hausverwaltung}', 20),
  ('friseur', null, '{"de":"Friseur"}', '{Friseurin,Barbier,Barber,Salon,Kosmetik}', 30),
  ('gastro', null, '{"de":"Gastronomie"}', '{Restaurant,Café,Imbiss,Bar,Kiosk}', 40),
  ('handwerk', null, '{"de":"Handwerk"}', '{Handwerker,Werkstatt,Bau}', 50),
  ('reinigung', null, '{"de":"Reinigung"}', '{Gebäudereinigung,Putzdienst}', 60),
  ('sonstiges', null, '{"de":"Sonstiges"}', '{}', 999)
on conflict (key) do nothing;

-- ===== Betreiber-Konten (20.11.2026): dauerhaft frei, auch wenn das Konto erst später angelegt wird =====
-- E-Mail in public.operators eintragen (macht der Workflow aus der Variable OPERATOR_EMAIL); kein Zugriff für Nutzer.
create table if not exists public.operators (email text primary key check (email = lower(email)));
alter table public.operators enable row level security;
revoke all on public.operators from anon, authenticated;
grant select, insert, update, delete on public.operators to service_role;
-- Google meldet manche Gmail-Konten als @googlemail.com (Deutschland): gilt als dieselbe Adresse wie @gmail.com (27.11.2026)
create or replace function public.appbuero_mailkey(m text) returns text language sql immutable set search_path = public as $$
  select regexp_replace(lower(trim(m)), '@googlemail\.com$', '@gmail.com') $$;
create or replace function public.operator_activate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email is not null and exists (select 1 from public.operators where public.appbuero_mailkey(email) = public.appbuero_mailkey(new.email)) then
    insert into public.subscriptions (owner, status) values (new.id, 'active')
    on conflict (owner) do update set status = 'active', updated_at = now();
  end if;
  return new;
end $$;
revoke all on function public.operator_activate() from public, anon, authenticated;
drop trigger if exists appbuero_operator_activate on auth.users;
-- Phase 2 Umbenennung: Datenbank-Funktionen unter dem früheren Namen entfernen (seit 10.12.2026 ungenutzt)
drop function if exists public.eoffis_account(uuid);
drop function if exists public.eoffis_mailkey(text);
drop function if exists public.eoffis_plan();
drop function if exists public.eoffis_trial_due();
create trigger appbuero_operator_activate after insert or update of email on auth.users
  for each row execute function public.operator_activate();

-- 01.12.2026: Server-Funktion „appbuero-api“ (Service-Rolle) braucht Lesezugriff auf Freigaben, Geräte und Daten.
-- Ohne diese Rechte meldete der Freigabe-Link „Dieser Link wurde gesperrt oder existiert nicht.“ (permission denied for table shares),
-- und die tägliche Morgen-Erinnerung/Probezeit-Push konnten die Geräte nicht lesen.
grant select, update on public.shares to service_role;
-- Ein Abrufversuch: zählt atomar (auch bei vielen gleichzeitigen Versuchen höchstens 5), Ergebnis ok | wrong:<Rest> | locked | revoked
-- Phase 2 Umbenennung: zweiter Prüfwert älterer Links (p_hash_alt, bis 15.12.2026) entfernt.
drop function if exists public.share_attempt(text, text, text);
create or replace function public.share_attempt(p_id text, p_hash text) returns text
language plpgsql security definer set search_path = public as $$
declare r public.shares%rowtype; n int;
begin
  select * into r from public.shares where id = p_id for update;
  if not found or r.revoked_at is not null then return 'revoked'; end if;
  if r.locked_at is not null then return 'locked'; end if;
  if r.code_hash is null then return 'ok'; end if;
  if p_hash is not null and p_hash = r.code_hash then return 'ok'; end if;
  update public.shares set fails = fails + 1, locked_at = case when fails + 1 >= 5 then now() else null end where id = p_id returning fails into n;
  return case when n >= 5 then 'locked' else 'wrong:' || (5 - n) end;
end $$;
revoke all on function public.share_attempt(text, text) from public, anon, authenticated;
grant execute on function public.share_attempt(text, text) to service_role;
grant select, update, delete on public.push_subs to service_role;
grant select on public.kv to service_role;

-- ===== F1 Beleg-Postfach (02.12.2026) =====
-- Jeder Kunde bekommt eine eigene Adresse <key>@belege.appbuero.de. Brevo empfängt die Mails (MX auf belege.appbuero.de)
-- und schickt sie an appbuero-api (?inbound=<INBOUND_SECRET>). Der Server legt Anhänge im privaten Speicher „inbox“ ab;
-- die App übernimmt sie wie „Datei importieren“ und löscht sie danach. Nicht übernommene Mails werden nach 30 Tagen gelöscht.
create table if not exists public.inbox_keys (
  owner uuid primary key references auth.users(id) on delete cascade,
  key text not null unique check (key ~ '^[a-z0-9]{6,16}$'),
  created_at timestamptz not null default now()
);
alter table public.inbox_keys enable row level security;
drop policy if exists "eigene Postfach-Adresse" on public.inbox_keys;
create policy "eigene Postfach-Adresse" on public.inbox_keys for select to authenticated using (owner = (select auth.uid()));
revoke insert, update, delete on public.inbox_keys from anon, authenticated;
grant select on public.inbox_keys to authenticated;
grant select, insert on public.inbox_keys to service_role;

create table if not exists public.inbox (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  received_at timestamptz not null default now(),
  from_addr text, subject text, body text,
  files jsonb not null default '[]'::jsonb
);
create index if not exists inbox_owner_idx on public.inbox (owner, received_at);
alter table public.inbox enable row level security;
drop policy if exists "eigene Post lesen" on public.inbox;
create policy "eigene Post lesen" on public.inbox for select to authenticated using (owner = (select auth.uid()));
drop policy if exists "eigene Post löschen" on public.inbox;
create policy "eigene Post löschen" on public.inbox for delete to authenticated using (owner = (select auth.uid()));
revoke insert, update on public.inbox from anon, authenticated;
grant select, delete on public.inbox to authenticated;
grant select, insert, delete on public.inbox to service_role;

insert into storage.buckets (id, name, public, file_size_limit) values ('inbox', 'inbox', false, 10485760)
  on conflict (id) do nothing;
drop policy if exists "eigene Post-Dateien" on storage.objects;
create policy "eigene Post-Dateien" on storage.objects for select to authenticated
  using (bucket_id = 'inbox' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "eigene Post-Dateien löschen" on storage.objects;
create policy "eigene Post-Dateien löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'inbox' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Adresse holen oder beim ersten Mal anlegen. Seit 03.12.2026: neue Adressen 6 Zeichen aus 31 eindeutigen Zeichen
-- (ohne i, l, o, 0, 1; rund 887 Mio. Möglichkeiten). Bestehende 10-Zeichen-Adressen bleiben unverändert gültig.
-- Kollision (Schlüssel schon vergeben) → neuer Versuch; gleichzeitiger zweiter Aufruf desselben Kunden → vorhandene Adresse.
create or replace function public.inbox_address() returns text language plpgsql security definer set search_path = public as $$
declare k text; u uuid := auth.uid(); i int := 0;
begin
  if u is null then raise exception 'not_granted'; end if;
  if not public.mfa_ok() then raise exception 'appbuero_mfa_required' using errcode = '42501'; end if; -- P7
  select key into k from public.inbox_keys where owner = u;
  if k is not null then return k; end if;
  loop
    k := (select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 6));
    insert into public.inbox_keys (owner, key) values (u, k) on conflict do nothing;
    if found then return k; end if;
    select key into k from public.inbox_keys where owner = u;
    if k is not null then return k; end if;
    i := i + 1; if i >= 50 then raise exception 'inbox_key_exhausted'; end if;
  end loop;
end $$;
revoke all on function public.inbox_address() from public, anon;
grant execute on function public.inbox_address() to authenticated;

-- P1 Sicherheit (11.12.2026, Supabase-Sicherheitsprüfung):
-- Trigger-Funktionen mit erweiterten Rechten darf niemand direkt aufrufen (Trigger laufen trotzdem – das Recht wird nur beim Anlegen geprüft).
revoke all on function public.kv_guard_write() from public, anon, authenticated;
revoke all on function public.kv_account_bytes() from public, anon, authenticated;
revoke all on function public.kv_touch() from public, anon, authenticated;
-- rls_auto_enable legt Supabase selbst an (schaltet RLS bei neuen Tabellen automatisch ein). Nur das direkte Aufrufen sperren, die Funktion bleibt.
do $$ begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'rls_auto_enable' and p.pronargs = 0) then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;

-- P1 Sicherheit (11.12.2026): eigenes Fehlerprotokoll der App. Die App meldet unerwartete Fehler (nur Fehlertext, Datei/Zeile,
-- App-Version, grobe Geräteart) – ohne Konto-Bezug und ohne Kundendaten; E-Mail-Adressen und Ziffernfolgen entfernt die App vorher.
-- Niemand außer dem Server kann lesen; höchstens 300 Meldungen je Stunde insgesamt (Schutz vor Überflutung); Löschung nach 30 Tagen (täglicher Lauf).
create table if not exists public.client_errors (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  kind text not null check (kind in ('error', 'rejection')),
  msg text not null check (length(msg) between 1 and 300),
  src text check (src is null or length(src) <= 120),
  ver text check (ver is null or length(ver) <= 40),
  ua text check (ua is null or length(ua) <= 40)
);
create index if not exists client_errors_at on public.client_errors (at);
alter table public.client_errors enable row level security;
revoke all on public.client_errors from public, anon, authenticated;
grant insert (kind, msg, src, ver, ua) on public.client_errors to anon, authenticated;
grant select, delete on public.client_errors to service_role;
drop policy if exists "Fehler melden" on public.client_errors;
create policy "Fehler melden" on public.client_errors for insert to anon, authenticated with check (true);
create or replace function public.client_errors_limit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.client_errors where at > now() - interval '1 hour') >= 300 then return null; end if;
  new.at := now();
  return new;
end $$;
revoke all on function public.client_errors_limit() from public, anon, authenticated;
drop trigger if exists client_errors_limit on public.client_errors;
create trigger client_errors_limit before insert on public.client_errors for each row execute function public.client_errors_limit();

-- P2 Rechtliches (11.12.2026): Nachweis, welche Fassung welcher Vereinbarung ein Konto wann bestätigt hat
-- (Testvereinbarung, Vertrag zur Auftragsverarbeitung usw. – welche verlangt werden, steht in config.js → legal.require).
-- Nur anfügen: Kunden können eigene Einträge lesen und neue anlegen, aber nichts ändern oder löschen. Zeitpunkt setzt der Server.
-- Mit dem Konto gelöscht (on delete cascade), wie alle Kontodaten.
create table if not exists public.consents (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind ~ '^[a-z0-9_]{2,20}$'),
  version text not null check (length(version) between 1 and 60),
  accepted_at timestamptz not null default now(),
  via text check (via is null or length(via) <= 20),
  unique (owner, kind, version)
);
alter table public.consents enable row level security;
revoke all on public.consents from public, anon, authenticated;
grant select on public.consents to authenticated;
grant insert (kind, version, via) on public.consents to authenticated;
grant select, insert, delete on public.consents to service_role;
drop policy if exists "eigene Zustimmungen lesen" on public.consents;
create policy "eigene Zustimmungen lesen" on public.consents for select to authenticated using (owner = (select auth.uid()));
drop policy if exists "eigene Zustimmung eintragen" on public.consents;
create policy "eigene Zustimmung eintragen" on public.consents for insert to authenticated with check (owner = (select auth.uid()));
create or replace function public.consents_stamp() returns trigger language plpgsql set search_path = '' as $$
begin
  new.owner := coalesce(auth.uid(), new.owner); -- Kunde: immer das eigene Konto; Server (Umzug) darf setzen
  new.accepted_at := now();
  return new;
end $$;
revoke all on function public.consents_stamp() from public, anon, authenticated;
drop trigger if exists consents_stamp on public.consents;
create trigger consents_stamp before insert on public.consents for each row execute function public.consents_stamp();


-- P3 Test nur mit Einladung (11.12.2026, Dogans Freigabe P1–P3): Ein Konto kann erst Daten speichern und die KI nutzen,
-- wenn es einen Einladungscode eingelöst hat. Codes erzeugt nur der Betreiber (E-Mail in public.operators) über die App
-- („Mehr“ → „Einladungscodes“); gespeichert wird nur ein Prüfwert (SHA-256), der Code selbst wird nur einmal angezeigt.
-- EIN Schalter: appbuero_invite_only(). 19.12.2026 (Dogans Ja): AUS (false) – jedes Konto darf testen; Codes und Tabellen bleiben erhalten, Wiedereinschalten = true.
create or replace function public.appbuero_invite_only() returns boolean language sql immutable set search_path = '' as $$ select false $$;
create table if not exists public.invites (
  code_hash text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  label text check (label is null or length(label) <= 80),
  max_uses int not null default 1 check (max_uses between 1 and 500),
  uses int not null default 0 check (uses >= 0),
  expires_at timestamptz,
  created_by text,
  created_at timestamptz not null default now()
);
alter table public.invites enable row level security;
revoke all on public.invites from public, anon, authenticated;
grant select, insert, update, delete on public.invites to service_role;
create table if not exists public.invite_redemptions (
  owner uuid primary key references auth.users(id) on delete cascade,
  code_hash text not null,
  redeemed_at timestamptz not null default now()
);
alter table public.invite_redemptions enable row level security;
revoke all on public.invite_redemptions from public, anon, authenticated;
grant select, insert, delete on public.invite_redemptions to service_role;
create table if not exists public.invite_attempts (
  owner uuid primary key references auth.users(id) on delete cascade,
  fails int not null default 0,
  locked_until timestamptz
);
alter table public.invite_attempts enable row level security;
revoke all on public.invite_attempts from public, anon, authenticated;
grant select, insert, update, delete on public.invite_attempts to service_role;
-- Bestandskonten (vor Einführung angelegt: Betreiber, Testkonten, Wache) gelten als eingeladen – fester Stichtag, damit spätere Läufe nichts freischalten
insert into public.invite_redemptions (owner, code_hash, redeemed_at)
  select id, 'bestand', now() from auth.users where created_at < timestamptz '2026-12-11 18:00:00+00'
  on conflict (owner) do nothing;

create or replace function public.invite_ok(p_owner uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select not public.appbuero_invite_only() or exists (select 1 from public.invite_redemptions r where r.owner = p_owner)
$$;
revoke all on function public.invite_ok(uuid) from public, anon, authenticated;
grant execute on function public.invite_ok(uuid) to service_role;

-- Für die App: braucht dieses Konto noch einen Code?
create or replace function public.invite_status() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); a record;
begin
  if u is null then return jsonb_build_object('required', public.appbuero_invite_only(), 'redeemed', false); end if;
  select fails, locked_until into a from public.invite_attempts where owner = u;
  return jsonb_build_object('required', public.appbuero_invite_only(), 'redeemed', public.invite_ok(u),
    'locked_until', case when a.locked_until > now() then a.locked_until end);
end $$;
revoke all on function public.invite_status() from public, anon;
grant execute on function public.invite_status() to authenticated;

-- Code einlösen: Groß/klein, Leerzeichen und Bindestriche egal. 5 Fehlversuche → 15 Minuten gesperrt (Schutz vor Durchprobieren).
create or replace function public.invite_redeem(p_code text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := auth.uid(); h text; a record; n int;
begin
  if u is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if public.invite_ok(u) then return jsonb_build_object('ok', true); end if;
  select fails, locked_until into a from public.invite_attempts where owner = u for update;
  if a.locked_until > now() then return jsonb_build_object('ok', false, 'reason', 'locked', 'locked_until', a.locked_until); end if;
  h := encode(sha256(convert_to(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex');
  update public.invites set uses = uses + 1
    where code_hash = h and uses < max_uses and (expires_at is null or expires_at > now());
  get diagnostics n = row_count;
  if n = 1 then
    insert into public.invite_redemptions (owner, code_hash) values (u, h) on conflict (owner) do nothing;
    delete from public.invite_attempts where owner = u;
    return jsonb_build_object('ok', true);
  end if;
  insert into public.invite_attempts (owner, fails) values (u, 1)
    on conflict (owner) do update set fails = case when public.invite_attempts.locked_until is not null then 1 else public.invite_attempts.fails + 1 end, locked_until = null
    returning fails into n;
  if n >= 5 then update public.invite_attempts set locked_until = now() + interval '15 minutes', fails = 0 where owner = u; return jsonb_build_object('ok', false, 'reason', 'locked', 'locked_until', now() + interval '15 minutes'); end if;
  return jsonb_build_object('ok', false, 'reason', case when exists (select 1 from public.invites where code_hash = h) then 'used' else 'invalid' end, 'left', 5 - n);
end $$;
revoke all on function public.invite_redeem(text) from public, anon;
grant execute on function public.invite_redeem(text) to authenticated;

-- Nur Betreiber: Codes erzeugen (Klartext nur in dieser Antwort) und Übersicht (ohne Codes)
create or replace function public.invite_is_operator() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u join public.operators o on o.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false))
$$;
revoke all on function public.invite_is_operator() from public, anon;
grant execute on function public.invite_is_operator() to authenticated;
create or replace function public.invite_create(p_count int, p_label text, p_max_uses int, p_days int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; out jsonb := '[]'::jsonb; c text; b bytea; i int; k int;
begin
  if not public.invite_is_operator() then raise exception 'not_operator' using errcode = '42501'; end if;
  if p_count is null or p_count < 1 or p_count > 50 then raise exception 'count_1_50' using errcode = '22023'; end if;
  for i in 1 .. p_count loop
    loop
      b := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid()); c := '';
      for k in 0 .. 9 loop c := c || substr(abc, (get_byte(b, k) % 32) + 1, 1); end loop;
      exit when not exists (select 1 from public.invites where code_hash = encode(sha256(convert_to(c, 'UTF8')), 'hex'));
    end loop;
    insert into public.invites (code_hash, label, max_uses, expires_at, created_by)
      values (encode(sha256(convert_to(c, 'UTF8')), 'hex'), nullif(left(btrim(coalesce(p_label, '')), 80), ''),
              greatest(1, least(coalesce(p_max_uses, 1), 500)), case when coalesce(p_days, 0) > 0 then now() + make_interval(days => least(p_days, 365)) end,
              (select lower(email) from auth.users where id = auth.uid()));
    out := out || to_jsonb(substr(c, 1, 5) || '-' || substr(c, 6, 5));
  end loop;
  return out;
end $$;
revoke all on function public.invite_create(int, text, int, int) from public, anon;
grant execute on function public.invite_create(int, text, int, int) to authenticated;
create or replace function public.invite_list() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.invite_is_operator() then raise exception 'not_operator' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('label', label, 'uses', uses, 'max_uses', max_uses, 'expires_at', expires_at, 'created_at', created_at) order by created_at desc)
    from public.invites), '[]'::jsonb);
end $$;
revoke all on function public.invite_list() from public, anon;
grant execute on function public.invite_list() to authenticated;
create or replace function public.invite_ok_me() returns boolean language sql stable security definer set search_path = '' as $$ select public.invite_ok(auth.uid()) $$;
revoke all on function public.invite_ok_me() from public, anon;
grant execute on function public.invite_ok_me() to authenticated;
-- Zusätzlich (UND-verknüpft) zu den bestehenden Regeln: ohne eingelösten Code keine Geräte für Erinnerungen, keine Freigaben, keine Branchen-Vorschläge
drop policy if exists "nur mit Einladung" on public.push_subs;
create policy "nur mit Einladung" on public.push_subs as restrictive for insert to authenticated with check (public.invite_ok_me());
drop policy if exists "nur mit Einladung" on public.shares;
create policy "nur mit Einladung" on public.shares as restrictive for insert to authenticated with check (public.invite_ok_me());
drop policy if exists "nur mit Einladung" on public.industry_requests;
create policy "nur mit Einladung" on public.industry_requests as restrictive for insert to authenticated with check (public.invite_ok_me());
drop policy if exists "Freigabe-Dateien nur mit Einladung" on storage.objects;
create policy "Freigabe-Dateien nur mit Einladung" on storage.objects as restrictive for insert to authenticated with check (bucket_id <> 'shares' or public.invite_ok_me());

-- ===== P7 Zwei-Faktor-Anmeldung für Kunden (12.12.2026, Dogans Ja zum Bau) =====
-- Freiwillig: Wer einen zweiten Faktor (Authenticator-App) eingerichtet hat, kommt nur mit der höheren Anmeldestufe (aal2) an
-- seine Daten – ein gestohlenes Passwort allein reicht dann nicht. Ohne eingerichteten Faktor ändert sich nichts.
-- Handy verloren: Betreiber prüft die Person und löscht den Faktor (delete from auth.mfa_factors where user_id = …).
create or replace function public.mfa_ok() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
$$;
revoke all on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;
do $$ declare t text; begin
  foreach t in array array['kv', 'kv_lease', 'shares', 'push_subs', 'consents', 'inbox', 'inbox_keys', 'industry_requests'] loop
    execute format('drop policy if exists "nur mit zweitem Faktor" on public.%I', t);
    execute format('create policy "nur mit zweitem Faktor" on public.%I as restrictive for all to authenticated using (public.mfa_ok()) with check (public.mfa_ok())', t);
  end loop;
end $$;
drop policy if exists "Dateien nur mit zweitem Faktor" on storage.objects;
create policy "Dateien nur mit zweitem Faktor" on storage.objects as restrictive for all to authenticated using (public.mfa_ok()) with check (public.mfa_ok());
-- Betreiber-Funktionen (Einladungscodes) und Postfach-Adresse ebenfalls nur mit zweitem Faktor
create or replace function public.invite_is_operator() returns boolean language sql stable security definer set search_path = '' as $$
  select public.mfa_ok() and exists (select 1 from auth.users u join public.operators o on o.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false))
$$;
revoke all on function public.invite_is_operator() from public, anon;
grant execute on function public.invite_is_operator() to authenticated;
