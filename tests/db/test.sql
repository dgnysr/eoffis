-- Angriffs- und Grenzfall-Tests für supabase/schema.sql (läuft mit tests/db_test.sh auf einem lokalen PostgreSQL)
\set ON_ERROR_STOP 1
create table public.t_results (n serial, name text, ok boolean, info text);
create function public.t_ok(p_name text, p_ok boolean, p_info text default '') returns void language sql as $$ insert into public.t_results (name, ok, info) values (p_name, coalesce(p_ok, false), p_info) $$;
grant all on public.t_results to anon, authenticated, service_role; grant usage on sequence public.t_results_n_seq to anon, authenticated, service_role;

-- P3: ältere Prüfungen laufen ohne Einladungspflicht; der P3-Teil am Ende schaltet sie wieder ein
create or replace function public.appbuero_invite_only() returns boolean language sql immutable set search_path = '' as $$ select false $$;

insert into auth.users (id, is_anonymous, email) values
  ('11111111-1111-1111-1111-111111111111', false, 'a@test.de'),
  ('22222222-2222-2222-2222-222222222222', false, 'b@test.de'),
  ('33333333-3333-3333-3333-333333333333', true, null);
\set ON_ERROR_STOP 0

-- ===== Konto A legt Daten an =====
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.kv (path, data) values ('data/users/11111111-1111-1111-1111-111111111111/main', '{"company_name":"Firma A"}');
insert into public.kv (path, data) values ('data/users/11111111-1111-1111-1111-111111111111/main/docs/d1', '{"title":"Steuerbescheid A"}');
insert into public.shares (id, path, expires_at) values ('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111/x.bin', now() + interval '7 days');
insert into storage.objects (bucket_id, name) values ('shares', '11111111-1111-1111-1111-111111111111/x.bin');
reset role;

-- ===== Trennung der Konten =====
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  perform t_ok('Fremde Unterlagen unsichtbar', (select count(*) from kv) = 0);
  perform t_ok('Fremde Freigaben unsichtbar', (select count(*) from shares) = 0);
  perform t_ok('Fremde Freigabe-Dateien unsichtbar', (select count(*) from storage.objects) = 0);
  perform t_ok('Fremder Speicherzähler unsichtbar', (select count(*) from kv_usage) = 0);
  perform t_ok('Fremdes Abo unsichtbar', (select count(*) from subscriptions) = 0);
end $$;
do $$ begin insert into kv (path, data) values ('data/users/11111111-1111-1111-1111-111111111111/main/docs/x', '{}'); perform t_ok('In fremden Bereich schreiben', false, 'kein Fehler');
exception when others then perform t_ok('In fremden Bereich schreiben', sqlerrm ~ 'row-level security', sqlerrm); end $$;
do $$ begin insert into kv (path, owner, data) values ('data/users/22222222-2222-2222-2222-222222222222/main/docs/y', '11111111-1111-1111-1111-111111111111', '{}'); perform t_ok('Fremden Besitzer eintragen', false, 'kein Fehler');
exception when others then perform t_ok('Fremden Besitzer eintragen', true, sqlerrm); end $$;
do $$ declare n int; begin
  update kv set data = '{"hack":1}' where path like 'data/users/1111%'; get diagnostics n = row_count; perform t_ok('Fremde Daten ändern', n = 0, n::text);
  delete from kv where path like 'data/users/1111%'; get diagnostics n = row_count; perform t_ok('Fremde Daten löschen', n = 0, n::text);
  update shares set revoked_at = now(); get diagnostics n = row_count; perform t_ok('Fremde Freigabe sperren', n = 0, n::text);
  delete from storage.objects; get diagnostics n = row_count; perform t_ok('Fremde Freigabe-Datei löschen', n = 0, n::text);
end $$;
do $$ begin
  insert into kv (path, data) values ('data/users/22222222-2222-2222-2222-222222222222/main/docs/z', '{}');
  update kv set path = 'data/users/11111111-1111-1111-1111-111111111111/main/docs/z' where path like 'data/users/2222%/z';
  perform t_ok('Eigenen Datensatz in fremden Bereich verschieben', false, 'kein Fehler');
exception when others then perform t_ok('Eigenen Datensatz in fremden Bereich verschieben', true, sqlerrm); end $$;
do $$ begin perform kv_acquire('data/users/11111111-1111-1111-1111-111111111111/main/counter', 'b'); perform t_ok('Fremde Sperre übernehmen', false, 'kein Fehler');
exception when others then perform t_ok('Fremde Sperre übernehmen', sqlerrm ~ 'not allowed', sqlerrm); end $$;
do $$ begin insert into kv (path, data) values ('data/users/22222222-2222-2222-2222-222222222222/main/big', jsonb_build_object('x', repeat('a', 300000))); perform t_ok('Einzeldokument über 256 KB', false, 'kein Fehler');
exception when others then perform t_ok('Einzeldokument über 256 KB', sqlerrm ~ 'kv_size', sqlerrm); end $$;

-- ===== KI-Zähler: nur der Server =====
do $$ begin perform ai_give_back('22222222-2222-2222-2222-222222222222'); perform t_ok('Nutzer setzt KI-Zähler zurück', false, 'kein Fehler');
exception when others then perform t_ok('Nutzer setzt KI-Zähler zurück', sqlerrm ~ 'permission denied', sqlerrm); end $$;
do $$ begin perform ai_take('22222222-2222-2222-2222-222222222222', 999999, 999999); perform t_ok('Nutzer ruft KI-Zähler mit eigenem Limit', false, 'kein Fehler');
exception when others then perform t_ok('Nutzer ruft KI-Zähler mit eigenem Limit', sqlerrm ~ 'permission denied', sqlerrm); end $$;
do $$ begin update ai_usage set calls = 0; insert into ai_usage (owner, day, calls) values ('22222222-2222-2222-2222-222222222222', current_date + 1, 0); perform t_ok('Nutzer schreibt KI-Zähler direkt', false, 'kein Fehler');
exception when others then perform t_ok('Nutzer schreibt KI-Zähler direkt', true, sqlerrm); end $$;
do $$ begin insert into kv_usage (owner, bytes) values ('22222222-2222-2222-2222-222222222222', 0) on conflict (owner) do update set bytes = 0; perform t_ok('Nutzer setzt Speicherzähler zurück', false, 'kein Fehler');
exception when others then perform t_ok('Nutzer setzt Speicherzähler zurück', true, sqlerrm); end $$;
do $$ begin insert into subscriptions (owner, status) values ('22222222-2222-2222-2222-222222222222', 'active'); perform t_ok('Nutzer schaltet sich selbst Abo frei', false, 'kein Fehler');
exception when others then perform t_ok('Nutzer schaltet sich selbst Abo frei', true, sqlerrm); end $$;
do $$ begin perform count(*) from secrets; perform t_ok('Nutzer liest Schlüssel-Tabelle', false, 'kein Fehler');
exception when others then perform t_ok('Nutzer liest Schlüssel-Tabelle', sqlerrm ~ 'permission denied', sqlerrm); end $$;
do $$ begin perform appbuero_account('11111111-1111-1111-1111-111111111111'); perform t_ok('Nutzer fragt fremdes Konto ab', false, 'kein Fehler');
exception when others then perform t_ok('Nutzer fragt fremdes Konto ab', sqlerrm ~ 'permission denied', sqlerrm); end $$;
do $$ begin perform appbuero_trial_due(); perform t_ok('Nutzer liest Löschliste', false, 'kein Fehler');
exception when others then perform t_ok('Nutzer liest Löschliste', sqlerrm ~ 'permission denied', sqlerrm); end $$;
do $$ declare a jsonb := account_info(); begin perform t_ok('Eigener Kontostatus', a->>'state' = 'trial' and (a->>'anon')::boolean = false and (a->>'quota_bytes')::bigint = 209715200, a::text); end $$;
reset role;

set role service_role; reset request.jwt.claim.sub;
do $$ declare r jsonb; i int; okc int := 0; begin
  for i in 1..7 loop r := ai_take('33333333-3333-3333-3333-333333333333', 150, 5); if (r->>'ok')::boolean then okc := okc + 1; end if; end loop;
  perform t_ok('Ohne E-Mail: genau 5 KI-Auswertungen pro Tag', okc = 5, okc::text);
  perform ai_give_back('33333333-3333-3333-3333-333333333333');
  perform t_ok('Server gibt fehlgeschlagene Auswertung zurück', (ai_take('33333333-3333-3333-3333-333333333333', 150, 5)->>'ok')::boolean, '');
  perform t_ok('Danach wieder gesperrt', not (ai_take('33333333-3333-3333-3333-333333333333', 150, 5)->>'ok')::boolean, '');
  r := ai_take('22222222-2222-2222-2222-222222222222', 150, 5); perform t_ok('Mit E-Mail: Limit 150', (r->>'limit')::int = 150, r::text);
end $$;
reset role;

-- ===== KI-Kostenbremse =====
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin perform ai_spend_add(1000); perform t_ok('Nutzer bucht KI-Kosten', false, 'kein Fehler');
exception when others then perform t_ok('Nutzer bucht KI-Kosten (gesperrt)', sqlerrm ~ 'permission denied', sqlerrm); end $$;
do $$ begin perform t_ok('Nutzer liest KI-Kosten nicht', (select count(*) from ai_spend) = 0, ''); exception when others then perform t_ok('Nutzer liest KI-Kosten nicht', sqlerrm ~ 'permission denied', sqlerrm); end $$;
set role service_role; reset request.jwt.claim.sub;
do $$ declare r jsonb; begin
  r := ai_budget(25, 60); perform t_ok('Kostenbremse: anfangs frei', (r->>'ok')::boolean and (r->>'day')::numeric = 0, r::text);
  perform ai_spend_add(10); perform ai_spend_add(14.5);
  r := ai_budget(25, 60); perform t_ok('Kostenbremse: unter Tagesdeckel frei', (r->>'ok')::boolean and (r->>'day')::numeric = 24.5, r::text);
  perform ai_spend_add(1); r := ai_budget(25, 60); perform t_ok('Kostenbremse: Tagesdeckel erreicht → gesperrt', not (r->>'ok')::boolean, r::text);
  insert into ai_spend (day, usd) values (date_trunc('month', current_date)::date - 1, 500) on conflict (day) do update set usd = 500;
  r := ai_budget(100, 60); perform t_ok('Kostenbremse: Vormonat zählt nicht', (r->>'ok')::boolean and (r->>'month')::numeric = 25.5, r::text);
  perform ai_spend_add(-5); r := ai_budget(100, 60); perform t_ok('Kostenbremse: negative Buchung wirkt nicht', (r->>'month')::numeric = 25.5, r::text);
  r := ai_budget(100, 25); perform t_ok('Kostenbremse: Monatsdeckel erreicht → gesperrt', not (r->>'ok')::boolean, r::text);
end $$;
reset role;

-- ===== Speicherlimit (ohne E-Mail 20 MB) =====
set role authenticated; set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
do $$ declare i int; n int := 0; err text; begin
  for i in 1..200 loop
    begin
      insert into kv (path, data) values ('data/users/33333333-3333-3333-3333-333333333333/main/pages/p' || i, jsonb_build_object('dataUrl', repeat('x', 200000)));
      n := i;
    exception when others then err := sqlerrm; exit;
    end;
  end loop;
  perform t_ok('Ohne E-Mail: Speicher stoppt bei 20 MB', err = 'appbuero_quota' and n between 95 and 105, n || ' Seiten, ' || coalesce(err, 'kein Fehler'));
  perform t_ok('Speicherzähler stimmt', (select bytes from kv_usage) = (select sum(octet_length(path) + octet_length(data::text)) from kv), (select bytes from kv_usage)::text);
  perform t_ok('Kontostatus zeigt Belegung', (account_info()->>'used_bytes')::bigint > 19000000, account_info()->>'used_bytes');
end $$;
do $$ declare b0 bigint; i int; begin
  delete from kv where path like '%/pages/p1' or path like '%/pages/p2';
  perform t_ok('Löschen gibt Platz frei', (select bytes from kv_usage) = (select sum(octet_length(path) + octet_length(data::text)) from kv), '');
  insert into kv (path, data) values ('data/users/33333333-3333-3333-3333-333333333333/main/pages/p1', jsonb_build_object('dataUrl', repeat('y', 200000)));
  perform t_ok('Nach Löschen wieder speicherbar', true, '');
  b0 := (select bytes from kv_usage);
  for i in 1..30 loop
    insert into kv (path, data) values ('data/users/33333333-3333-3333-3333-333333333333/main/pages/p1', jsonb_build_object('dataUrl', repeat('z', 200000)))
      on conflict (path) do update set data = excluded.data;
  end loop;
  perform t_ok('Überschreiben zählt nicht doppelt (upsert)', (select bytes from kv_usage) = b0, b0 || ' → ' || (select bytes from kv_usage));
  update kv set data = '{}' where path like '%/pages/p3';
  perform t_ok('Verkleinern ist trotz vollem Speicher erlaubt', (select bytes from kv_usage) < b0, '');
exception when others then perform t_ok('Speicher-Grenzfälle', false, sqlerrm); end $$;
reset role;
-- E-Mail angegeben → 200 MB
update auth.users set is_anonymous = false, email = 'c@test.de' where id = '33333333-3333-3333-3333-333333333333';
set role authenticated; set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
do $$ declare i int; begin
  for i in 200..260 loop insert into kv (path, data) values ('data/users/33333333-3333-3333-3333-333333333333/main/pages/p' || i, jsonb_build_object('dataUrl', repeat('x', 200000))); end loop;
  perform t_ok('Nach E-Mail-Angabe 200 MB verfügbar', (account_info()->>'quota_bytes')::bigint = 209715200, account_info()->>'used_bytes');
exception when others then perform t_ok('Nach E-Mail-Angabe 200 MB verfügbar', false, sqlerrm); end $$;
reset role;

-- ===== Probezeit: voller Umfang → nur lesen → Löschung =====
update auth.users set created_at = now() - interval '29 days' where id = '22222222-2222-2222-2222-222222222222';
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin insert into kv (path, data) values ('data/users/22222222-2222-2222-2222-222222222222/main/docs/t29', '{}');
  perform t_ok('Tag 29: noch voller Umfang', account_info()->>'state' = 'trial', account_info()->>'state');
exception when others then perform t_ok('Tag 29: noch voller Umfang', false, sqlerrm); end $$;
reset role;
update auth.users set created_at = now() - interval '35 days 1 minute' where id = '22222222-2222-2222-2222-222222222222';
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin perform t_ok('Tag 35: nur lesen', account_info()->>'state' = 'readonly', account_info()->>'state'); end $$;
do $$ begin insert into kv (path, data) values ('data/users/22222222-2222-2222-2222-222222222222/main/docs/t36', '{}'); perform t_ok('Nur lesen: Neues speichern gesperrt', false, 'kein Fehler');
exception when others then perform t_ok('Nur lesen: Neues speichern gesperrt', sqlerrm = 'appbuero_read_only', sqlerrm); end $$;
do $$ begin update kv set data = '{"x":1}' where path like '%/t29'; perform t_ok('Nur lesen: Ändern gesperrt', false, 'kein Fehler');
exception when others then perform t_ok('Nur lesen: Ändern gesperrt', sqlerrm = 'appbuero_read_only', sqlerrm); end $$;
do $$ begin perform t_ok('Nur lesen: Lesen erlaubt', (select count(*) from kv) >= 1, ''); end $$;
do $$ declare n int; begin delete from kv where path like '%/docs/t29'; get diagnostics n = row_count; perform t_ok('Nur lesen: Löschen erlaubt', n = 1, n::text); end $$;
do $$ declare a jsonb := abo_request(); begin perform t_ok('Anfrage wird vorgemerkt, sofort voller Umfang (EO-BT-13)', (a->>'abo_requested')::boolean and a->>'state' = 'requested', a::text); end $$;
do $$ begin insert into kv (path, data) values ('data/users/22222222-2222-2222-2222-222222222222/main/docs/req', '{}');
  perform t_ok('Nach Anfrage: Speichern wieder erlaubt (EO-BT-13)', true, '');
exception when others then perform t_ok('Nach Anfrage: Speichern wieder erlaubt (EO-BT-13)', false, sqlerrm); end $$;
reset role;
insert into subscriptions (owner, status) values ('22222222-2222-2222-2222-222222222222', 'active') on conflict (owner) do update set status = 'active';
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin insert into kv (path, data) values ('data/users/22222222-2222-2222-2222-222222222222/main/docs/abo', '{}');
  perform t_ok('Mit Abo wieder voller Umfang', account_info()->>'state' = 'active', '');
exception when others then perform t_ok('Mit Abo wieder voller Umfang', false, sqlerrm); end $$;
reset role;

-- Löschliste für den täglichen Lauf (Regel 05.12.2026, für alle gleich: 35 Tage Test, Hinweis ab Tag 28, 30 Tage lesen, Warnung 7 Tage vor Löschung)
insert into auth.users (id, is_anonymous, email, created_at) values
  ('44444444-4444-4444-4444-444444444444', false, 'd@test.de', now() - interval '28 days 1 hour'),
  ('55555555-5555-5555-5555-555555555555', true, null, now() - interval '36 days'),
  ('66666666-6666-6666-6666-666666666666', false, 'f@test.de', now() - interval '59 days'),
  ('77777777-7777-7777-7777-777777777777', false, 'g@test.de', now() - interval '70 days'),
  ('88888888-8888-8888-8888-888888888888', false, 'h@test.de', now() - interval '500 days'),
  ('99999999-9999-9999-9999-999999999999', false, 'i@test.de', now() - interval '27 days');
insert into subscriptions (owner, status) values ('88888888-8888-8888-8888-888888888888', 'active');
set role service_role;
do $$ declare got text; begin
  select string_agg(left(owner::text, 1) || ':' || stage, ',' order by owner) into got from appbuero_trial_due() where stage is not null;
  perform t_ok('Täglicher Lauf: Tag 28 Hinweis, Tag 36 Testende (ohne E-Mail als Push), 7 Tage vor Löschung Warnung, ohne Warnung keine Löschung', got = '4:warn,5:anon_end,6:delete_warn,7:delete_warn', got);
  insert into subscriptions (owner, notified_delwarn) values ('77777777-7777-7777-7777-777777777777', now() - interval '3 days') on conflict (owner) do update set notified_delwarn = now() - interval '3 days';
  select string_agg(left(owner::text, 1) || ':' || stage, ',' order by owner) into got from appbuero_trial_due() where stage is not null;
  perform t_ok('Löschung frühestens 7 Tage nach der Warnung', got = '4:warn,5:anon_end,6:delete_warn', got);
  update subscriptions set notified_delwarn = now() - interval '8 days' where owner = '77777777-7777-7777-7777-777777777777';
  select string_agg(left(owner::text, 1) || ':' || stage, ',' order by owner) into got from appbuero_trial_due() where stage is not null;
  perform t_ok('Täglicher Lauf: Löschung nach Warnung', got = '4:warn,5:anon_end,6:delete_warn,7:delete', got);
  insert into subscriptions (owner, notified_warn) values ('44444444-4444-4444-4444-444444444444', now()) on conflict (owner) do update set notified_warn = now();
  insert into subscriptions (owner, notified_end) values ('55555555-5555-5555-5555-555555555555', now()) on conflict (owner) do update set notified_end = now();
  select string_agg(left(owner::text, 1) || ':' || stage, ',' order by owner) into got from appbuero_trial_due() where stage is not null;
  perform t_ok('Jede Nachricht nur einmal', got = '6:delete_warn,7:delete', got);
end $$;
reset role;
-- Testzugang ohne E-Mail: dieselbe Regel (30 Tage lesen), Hinweise nur als Push
insert into auth.users (id, is_anonymous, email, created_at) values
  ('d1111111-1111-1111-1111-111111111111', true, null, now() - interval '10 days'),
  ('d2222222-2222-2222-2222-222222222222', true, null, now() - interval '28 days 1 hour'),
  ('d3333333-3333-3333-3333-333333333333', true, null, now() - interval '34 days 2 hours'),
  ('d4444444-4444-4444-4444-444444444444', true, null, now() - interval '60 days'),
  ('d5555555-5555-5555-5555-555555555555', true, null, now() - interval '70 days');
insert into subscriptions (owner, notified_warn, notified_end, notified_delwarn) values ('d5555555-5555-5555-5555-555555555555', now() - interval '42 days', now() - interval '35 days', now() - interval '8 days');
set role service_role;
do $$ declare a text; b text; c text; d text; e text; acc jsonb; begin
  select stage into a from appbuero_trial_due() where owner = 'd1111111-1111-1111-1111-111111111111';
  select stage into b from appbuero_trial_due() where owner = 'd2222222-2222-2222-2222-222222222222';
  select stage into c from appbuero_trial_due() where owner = 'd3333333-3333-3333-3333-333333333333';
  select stage into d from appbuero_trial_due() where owner = 'd4444444-4444-4444-4444-444444444444';
  select stage into e from appbuero_trial_due() where owner = 'd5555555-5555-5555-5555-555555555555';
  perform t_ok('Testzugang: Tag 28 Hinweis, Tag 60 Löschwarnung, Löschung erst nach Warnung', a is null and b = 'anon_warn' and c = 'anon_warn' and d = 'anon_delwarn' and e = 'delete', concat_ws(',', a, b, c, d, e));
  update subscriptions set notified_warn = now() where owner = 'd5555555-5555-5555-5555-555555555555';
  insert into subscriptions (owner, notified_warn) values ('d2222222-2222-2222-2222-222222222222', now());
  select stage into b from appbuero_trial_due() where owner = 'd2222222-2222-2222-2222-222222222222';
  perform t_ok('Testzugang: jeder Hinweis nur einmal', b is null, coalesce(b, 'null'));
  acc := appbuero_account('d3333333-3333-3333-3333-333333333333');
  perform t_ok('Testzugang: 30 Tage lesen nach dem Test', (acc->>'delete_at')::timestamptz = (acc->>'trial_end')::timestamptz + interval '30 days', acc::text);
  acc := appbuero_account('44444444-4444-4444-4444-444444444444');
  perform t_ok('Konto mit E-Mail: ebenfalls 30 Tage lesen', (acc->>'delete_at')::timestamptz = (acc->>'trial_end')::timestamptz + interval '30 days', acc::text);
end $$;
reset role;
-- Alte Regel (12 Monate Archiv): frühere Nachrichten zählen nicht, die neue Regel schickt ihre eigenen
insert into auth.users (id, is_anonymous, email, created_at) values
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', false, 'k@test.de', now() - interval '40 days'),
  ('b2bbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', false, 'k2@test.de', now() - interval '40 days'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc', false, 'l@test.de', now() - interval '62 days');
insert into subscriptions (owner, notified_end) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now() - interval '4 days');
insert into subscriptions (owner, notified_end) values ('b2bbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now() - interval '400 days');
insert into subscriptions (owner, notified_end, notified_delwarn) values ('cccccccc-cccc-cccc-cccc-cccccccccccc', now() - interval '27 days', now() - interval '300 days');
set role service_role;
do $$ declare b text; b2 text; c text; begin
  select stage into b from appbuero_trial_due() where owner = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  select stage into b2 from appbuero_trial_due() where owner = 'b2bbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  select stage into c from appbuero_trial_due() where owner = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  perform t_ok('Testende-Nachricht nur einmal', b is null, coalesce(b, 'null'));
  perform t_ok('Alte Nachricht (frühere Regel) zählt nicht: Testende wird geschickt', b2 = 'end', coalesce(b2, 'null'));
  perform t_ok('Alte Löschwarnung zählt nicht: erst neue Warnung', c = 'delete_warn', coalesce(c, 'null'));
  perform t_ok('Regel: 35 Tage Test, 30 Tage lesen, Warnung 7 Tage vorher', (appbuero_plan()->>'trial_days')::int = 35 and (appbuero_plan()->>'warn_days')::int = 28 and (appbuero_plan()->>'readonly_days')::int = 30 and (appbuero_plan()->>'delete_warn_days')::int = 7, appbuero_plan()::text);
end $$;
reset role;
insert into auth.users (id, is_anonymous, email, created_at) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false, 'j@test.de', now() - interval '90 days');
insert into subscriptions (owner, abo_requested_at, notified_delwarn) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', now() - interval '29 days', now() - interval '20 days');
insert into auth.users (id, is_anonymous, email, created_at) values ('a2aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', true, null, now() - interval '400 days');
insert into subscriptions (owner, abo_requested_at) values ('a2aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', now() - interval '1 day');
set role service_role;
do $$ begin perform t_ok('Angefragt (auch ohne E-Mail, 400 Tage alt): nie gelöscht, keine Nachricht', not exists (select 1 from appbuero_trial_due() where owner = 'a2aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and stage is not null), ''); end $$;
do $$ begin perform t_ok('Angefragt: Zustand requested', appbuero_account('a2aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')->>'state' = 'requested', appbuero_account('a2aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')->>'state'); end $$;
do $$ begin perform t_ok('„AppBüro weiter nutzen“ angefragt: Konto wird nicht gelöscht', not exists (select 1 from appbuero_trial_due() where owner = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and stage is not null), ''); end $$;
reset role;
-- Dogan 18.12.2026: Anfrage ohne Bezahlung gilt 30 Tage, danach Lesemodus 30 Tage ab Anfrage-Ende, dann Löschung wie beim Test
insert into auth.users (id, is_anonymous, email, created_at) values
  ('a3aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false, 'r1@test.de', now() - interval '60 days'),
  ('a4aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', true, null, now() - interval '200 days'),
  ('a5aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false, 'r3@test.de', now() - interval '5 days');
insert into subscriptions (owner, abo_requested_at) values ('a3aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', now() - interval '31 days');
insert into subscriptions (owner, abo_requested_at, notified_delwarn) values ('a4aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', now() - interval '100 days', now() - interval '10 days');
insert into subscriptions (owner, abo_requested_at) values ('a5aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', now() - interval '3 days');
set role service_role;
do $$ declare a jsonb := appbuero_account('a3aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'); st text; begin
  select stage into st from appbuero_trial_due() where owner = 'a3aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  perform t_ok('Anfrage nach 30 Tagen abgelaufen: Lesemodus', a->>'state' = 'readonly' and (a->>'abo_requested')::boolean, a::text);
  perform t_ok('Abgelaufene Anfrage: Lesemodus 30 Tage ab Anfrage-Ende (nicht ab Testende)',
    abs(extract(epoch from ((a->>'delete_at')::timestamptz - (now() + interval '29 days')))) < 60
    and abs(extract(epoch from ((a->>'trial_end')::timestamptz - (now() - interval '1 day')))) < 60, a::text);
  perform t_ok('Abgelaufene Anfrage: Hinweis „Test beendet“ wird verschickt', st = 'end', coalesce(st, 'null'));
  perform t_ok('Laufende Anfrage: Ende in request_until', abs(extract(epoch from ((appbuero_account('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')->>'request_until')::timestamptz - (now() + interval '1 day')))) < 60, '');
  perform t_ok('Regel: Anfrage gilt 30 Tage', (appbuero_plan()->>'request_days')::int = 30, appbuero_plan()::text);
end $$;
do $$ declare a jsonb := appbuero_account('a4aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'); st text; begin
  select stage into st from appbuero_trial_due() where owner = 'a4aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  perform t_ok('Lange abgelaufene Anfrage (ohne E-Mail): Zustand expired', a->>'state' = 'expired', a::text);
  perform t_ok('Lange abgelaufene Anfrage: nach Warnung wird gelöscht', st = 'delete', coalesce(st, 'null'));
end $$;
do $$ declare a jsonb := appbuero_account('a5aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'); begin
  perform t_ok('Frühe Anfrage (Tag 2): 30 Tage voll, Testende bleibt Tag 35', a->>'state' = 'requested'
    and abs(extract(epoch from ((a->>'trial_end')::timestamptz - (now() + interval '30 days')))) < 60, a::text);
end $$;
reset role;
set role authenticated; set request.jwt.claim.sub = 'a3aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
do $$ declare a jsonb := abo_request(); begin
  perform t_ok('Zweite Anfrage verlängert nicht (bleibt Lesemodus)', a->>'state' = 'readonly', a::text);
end $$;
reset role;
do $$ begin perform t_ok('Zweite Anfrage: Anfragedatum unverändert', (select abo_requested_at < now() - interval '30 days' from subscriptions where owner = 'a3aaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), ''); end $$;
-- Löschen eines Kontos räumt alles ab
set role authenticated; set request.jwt.claim.sub = '77777777-7777-7777-7777-777777777777';
reset role;
insert into kv (path, owner, data) values ('data/users/77777777-7777-7777-7777-777777777777/main', '77777777-7777-7777-7777-777777777777', '{}');
delete from auth.users where id = '77777777-7777-7777-7777-777777777777';
do $$ begin perform t_ok('Konto gelöscht: Daten und Zähler weg', not exists (select 1 from kv where owner = '77777777-7777-7777-7777-777777777777') and not exists (select 1 from kv_usage where owner = '77777777-7777-7777-7777-777777777777'), ''); end $$;

-- ===== Ohne Anmeldung =====
set role anon; reset request.jwt.claim.sub;
do $$ begin perform t_ok('Ohne Anmeldung: keine Unterlagen', (select count(*) from kv) = 0); exception when others then perform t_ok('Ohne Anmeldung: keine Unterlagen', true, sqlerrm); end $$;
do $$ begin perform account_info(); perform t_ok('Ohne Anmeldung: Kontostatus', false, 'kein Fehler'); exception when others then perform t_ok('Ohne Anmeldung: Kontostatus', sqlerrm ~ 'permission denied', sqlerrm); end $$;
do $$ begin perform abo_request(); perform t_ok('Ohne Anmeldung: Abo-Anfrage', false, 'kein Fehler'); exception when others then perform t_ok('Ohne Anmeldung: Abo-Anfrage', sqlerrm ~ 'permission denied', sqlerrm); end $$;
reset role;

do $$ begin perform t_ok('Konto A unverändert', (select count(*) from kv where owner = '11111111-1111-1111-1111-111111111111') = 2 and (select data->>'company_name' from kv where path = 'data/users/11111111-1111-1111-1111-111111111111/main') = 'Firma A'); end $$;
\pset tuples_only on

-- ===== Betriebs-Akte: Branchen und Pflichtenlisten =====
reset role;
-- Inhalt aus supabase/duties.sql (Startbranchen)
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  perform t_ok('Pflichtenlisten: jede Vorlage mit Titel, Nachweis/Grundlage und gültiger Regel', not exists (select 1 from duty_templates where coalesce(title->>'de', '') = '' or (proof is null and legal_ref is null)
    or (recur = 'every_n_months' and every_months is null) or (recur = 'yearly' and not (due_rule ? 'month' or due_rule ? 'days' or due_rule ? 'months'))));
  perform t_ok('Juwelier: Geldwäsche (goAML, Risikoanalyse) + Einzelhandel + Allgemein', (select count(*) from duty_list(array['juwelier']) where id in ('juwelier.goaml','juwelier.gwg_risiko','einzelhandel.waage','alle.steuererklaerung')) = 4);
  perform t_ok('EU-Geldwäscheverordnung ab 10.07.2027 bei Juwelier und Makler (Stichtag fest)', (select count(*) from duty_list(array['juwelier','immobilienmakler']) where id in ('juwelier.amlr_2027','immobilienmakler.amlr_2027') and applies and description->>'de' like '%10. Juli 2027%') = 2
    and not exists (select 1 from duty_list(array['friseur']) where id like '%amlr%') and (select due_rule->>'date' from duty_templates where id = 'juwelier.amlr_2027') = '2027-06-01');
  perform t_ok('MaBV: Prüfbericht oder Negativerklärung für jeden Makler, Form bestätigt die IHK', (select applies and description->>'de' like '%Negativerklärung%IHK%' from duty_list(array['immobilienmakler']) where id = 'immobilienmakler.mabv_pruefung'));
  perform t_ok('Makler: § 34c, Weiterbildung, Energieausweis', (select count(*) from duty_list(array['immobilienmakler']) where id in ('immobilienmakler.erlaubnis','immobilienmakler.weiterbildung','immobilienmakler.energieausweis')) = 3);
  perform t_ok('Friseur mit 2 Mitarbeitern: Hautschutz trifft zu, Juwelier-Pflichten nicht dabei', (select applies from duty_list(array['friseur'], '{"employees":2}') where id = 'friseur.hautschutz')
    and not exists (select 1 from duty_list(array['friseur']) where id like 'juwelier.%'));
  perform t_ok('Ohne Mitarbeiter: Arbeitsschutz „trifft evtl. zu“', not (select applies from duty_list(array['friseur'], '{"employees":0}') where id = 'alle.gbu'));
  perform t_ok('Merkmal Kasse: Meldung trifft zu', (select applies from duty_list(array['juwelier'], '{"has_cash_register":true}') where id = 'alle.kasse_meldung'));
  perform t_ok('Branchen für die App lesbar', (select count(*) from industry_list() where key in ('juwelier','immobilienmakler','friseur')) = 3);
  perform industry_suggest('Bestattungsinstitut', 'Test');
  perform t_ok('Branche über App vorschlagen', (select count(*) from industry_requests where name = 'Bestattungsinstitut') = 1);
end $$;
reset role;
do $$ declare v int; begin
  update duty_templates set description = '{"de":"geändert"}' where id = 'alle.gbu';
  select version into v from duty_templates where id = 'alle.gbu';
  perform t_ok('Vorlage geändert → nächstes Einspielen erhöht Version', v = 1);
end $$;
\i :duties
do $$ begin perform t_ok('Version nach Änderung erhöht', (select version from duty_templates where id = 'alle.gbu') = 2 and (select version from duty_templates where id = 'alle.unterweisung') = 1); end $$;
delete from industry_requests;
delete from duty_templates;
insert into public.duty_templates (id, industry, title, conditions) values
  ('t.alle', 'alle', '{"de":"Allgemein"}', '{}'),
  ('t.ehandel', 'einzelhandel', '{"de":"Handel"}', '{}'),
  ('t.juwel', 'juwelier', '{"de":"Juwelier"}', '{"min_employees":1}'),
  ('t.friseur', 'friseur', '{"de":"Friseur"}', '{"facts":{"has_vehicle":true}}'),
  ('t.aus', 'alle', '{"de":"Inaktiv"}', '{}');
update public.duty_templates set active = false where id = 't.aus';
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin
  perform t_ok('Branchenliste lesbar', (select count(*) from industries) >= 9);
  perform t_ok('Juwelier erbt Einzelhandel + Allgemein', (select array_agg(id order by id) from duty_list(array['juwelier'])) = array['t.alle','t.ehandel','t.juwel']);
  perform t_ok('Unbekannte Branche → nur Allgemein', (select array_agg(id) from duty_list(array['raumfahrt_x'])) = array['t.alle']);
  perform t_ok('Leere Auswahl → nur Allgemein', (select array_agg(id) from duty_list(null)) = array['t.alle']);
  perform t_ok('Mehrere Branchen gleichzeitig', (select count(*) from duty_list(array['juwelier','friseur','juwelier'])) = 4);
  perform t_ok('Bedingung Mitarbeiter nicht erfüllt', not (select applies from duty_list(array['juwelier']) where id = 't.juwel'));
  perform t_ok('Bedingung Mitarbeiter erfüllt', (select applies from duty_list(array['juwelier'], '{"employees":2}') where id = 't.juwel'));
  perform t_ok('Bedingung Merkmal', (select applies from duty_list(array['friseur'], '{"has_vehicle":true}') where id = 't.friseur')
    and not (select applies from duty_list(array['friseur'], '{"has_vehicle":false}') where id = 't.friseur'));
  perform t_ok('Inaktive Vorlage unsichtbar', not exists (select 1 from duty_templates where id = 't.aus'));
end $$;
do $$ begin insert into duty_templates (id, industry, title) values ('t.hack', 'alle', '{"de":"x"}'); perform t_ok('Nutzer schreibt Pflichtvorlage', false, 'kein Fehler');
exception when others then perform t_ok('Nutzer schreibt Pflichtvorlage', sqlerrm ~ 'permission denied', sqlerrm); end $$;
do $$ declare n int; begin update industries set names = '{}'; get diagnostics n = row_count; perform t_ok('Nutzer ändert Branche', n = 0, n::text);
exception when others then perform t_ok('Nutzer ändert Branche', true, sqlerrm); end $$;
do $$ begin
  insert into industry_requests (name) values ('Tätowierstudio');
  perform t_ok('Branche vorschlagen', (select count(*) from industry_requests) = 1);
end $$;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin perform t_ok('Fremde Vorschläge unsichtbar', (select count(*) from industry_requests) = 0);
  insert into kv (path, data) values ('data/users/11111111-1111-1111-1111-111111111111/main/assets/a1', '{"name":"Kasse","template_id":null}');
  insert into kv (path, data) values ('data/users/11111111-1111-1111-1111-111111111111/main/duties/d1', '{"template_id":"t.alle","template_version":1}');
  insert into kv (path, data) values ('data/users/11111111-1111-1111-1111-111111111111/main/offers/o1', '{"title":"Strom"}');
  perform t_ok('Inventar/Pflichten/Angebote in kv', (select count(*) from kv where parent like '%/main/assets' or parent like '%/main/duties' or parent like '%/main/offers') = 3);
end $$;
set role anon; set request.jwt.claim.sub = '';
do $$ begin perform duty_list(array['alle']); perform t_ok('Ohne Anmeldung keine Pflichtenliste', false, 'kein Fehler');
exception when others then perform t_ok('Ohne Anmeldung keine Pflichtenliste', sqlerrm ~ 'permission denied', sqlerrm); end $$;
reset role;
-- Konto löschen (täglicher Lauf / Selbsttest): Unterlagen werden mitgelöscht, kein Fremdschlüssel-Fehler im Speicherzähler
reset role;
do $$ begin delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
  perform t_ok('Konto mit Unterlagen löschen', not exists (select 1 from kv where owner = '11111111-1111-1111-1111-111111111111') and not exists (select 1 from kv_usage where owner = '11111111-1111-1111-1111-111111111111'));
exception when others then perform t_ok('Konto mit Unterlagen löschen', false, sqlerrm); end $$;
-- Betreiber-Konto: wird freigeschaltet, sobald es angelegt wird oder die E-Mail bestätigt
reset role;
insert into public.operators values ('chef@test.de');
insert into auth.users (id, email, created_at) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Chef@Test.de', now() - interval '400 days');
insert into auth.users (id, is_anonymous, created_at) values ('aaaaaaaa-0000-0000-0000-000000000002', true, now() - interval '400 days');
update auth.users set email = 'chef@test.de', is_anonymous = false where id = 'aaaaaaaa-0000-0000-0000-000000000002';
insert into public.operators values ('boss@gmail.com');
insert into auth.users (id, email, created_at) values ('aaaaaaaa-0000-0000-0000-000000000003', 'Boss@GoogleMail.com', now() - interval '400 days');
do $$ begin perform t_ok('Betreiber neu angelegt → dauerhaft frei', public.appbuero_account('aaaaaaaa-0000-0000-0000-000000000001')->>'state' = 'active');
  perform t_ok('Betreiber sichert Testkonto mit E-Mail → dauerhaft frei', public.appbuero_account('aaaaaaaa-0000-0000-0000-000000000002')->>'state' = 'active');
  perform t_ok('Betreiber über Google mit @googlemail.com → dauerhaft frei', public.appbuero_account('aaaaaaaa-0000-0000-0000-000000000003')->>'state' = 'active');
  perform t_ok('Andere Konten bleiben in der Probezeit-Regel', public.appbuero_account('33333333-3333-3333-3333-333333333333')->>'state' <> 'active'); end $$;
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
do $$ begin perform count(*) from operators; perform t_ok('Betreiberliste für Nutzer unsichtbar', false, 'lesbar');
exception when others then perform t_ok('Betreiberliste für Nutzer unsichtbar', sqlerrm ~ 'permission denied', sqlerrm); end $$;
reset role;
-- Herztest EO-CL-29: Freigabe-Code mit Fehlversuch-Sperre (nur Server darf prüfen)
insert into public.shares (id, path, expires_at, code_hash) values ('cccccccccccccccccccccccccccccccc', '11111111-1111-1111-1111-111111111111/c.bin', now() + interval '7 days', repeat('f', 64));
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
do $$ begin perform share_attempt('cccccccccccccccccccccccccccccccc', repeat('f', 64)); perform t_ok('Nutzer ruft Code-Prüfung selbst auf', false, 'kein Fehler');
exception when others then perform t_ok('Nutzer ruft Code-Prüfung selbst auf', sqlerrm ~ 'permission denied', sqlerrm); end $$;
reset role;
do $$ declare r text; n int; begin
  perform t_ok('Code richtig → ok', share_attempt('cccccccccccccccccccccccccccccccc', repeat('f', 64)) = 'ok');
  perform t_ok('Phase 2: keine Variante mit zweitem Prüfwert mehr', (select count(*) from pg_proc where proname = 'share_attempt' and pronargs = 3) = 0);
  perform t_ok('Phase 2: Funktionen unter früherem Namen entfernt', (select count(*) from pg_proc where proname like 'eoffis%') = 0);
  select fails into n from public.shares where id = 'cccccccccccccccccccccccccccccccc'; perform t_ok('Übergang: zweiter Prüfwert zählt keinen Fehlversuch', n = 0, n::text);
  r := share_attempt('cccccccccccccccccccccccccccccccc', repeat('0', 64)); perform t_ok('1. falscher Code → noch 4', r = 'wrong:4', r);
  r := share_attempt('cccccccccccccccccccccccccccccccc', null); perform t_ok('ohne Code → zählt als Fehlversuch', r = 'wrong:3', r);
  perform share_attempt('cccccccccccccccccccccccccccccccc', repeat('0', 64)); perform share_attempt('cccccccccccccccccccccccccccccccc', repeat('0', 64));
  r := share_attempt('cccccccccccccccccccccccccccccccc', repeat('0', 64)); perform t_ok('5. falscher Code → gesperrt', r = 'locked', r);
  r := share_attempt('cccccccccccccccccccccccccccccccc', repeat('f', 64)); perform t_ok('gesperrt bleibt gesperrt (auch richtiger Code)', r = 'locked', r);
  perform t_ok('Sperrzeit vermerkt', (select locked_at is not null and fails = 5 from shares where id = 'cccccccccccccccccccccccccccccccc'));
  perform t_ok('Alte Freigabe ohne Code-Prüfwert → ok (wie bisher)', share_attempt('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', null) in ('ok', 'revoked'));
  perform t_ok('Unbekannte Freigabe → revoked', share_attempt('dddddddddddddddddddddddddddddddd', null) = 'revoked');
end $$;
reset role;
do $$ begin
  -- P1 (11.12.2026): Befunde der Supabase-Sicherheitsprüfung
  perform t_ok('P1: Trigger-Funktionen mit erweiterten Rechten sind für Kunden nicht aufrufbar',
    not has_function_privilege('anon', 'public.kv_guard_write()', 'execute') and not has_function_privilege('authenticated', 'public.kv_guard_write()', 'execute')
    and not has_function_privilege('anon', 'public.kv_account_bytes()', 'execute') and not has_function_privilege('authenticated', 'public.kv_account_bytes()', 'execute')
    and not has_function_privilege('anon', 'public.kv_touch()', 'execute'));
  perform t_ok('P1: feste Suchpfade (search_path) für kv_mine, kv_touch, appbuero_plan',
    (select bool_and(p.proconfig is not null and exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname in ('kv_mine', 'kv_touch', 'appbuero_plan')));
end $$;
-- P1: Fehlerprotokoll
reset role;
set role anon;
insert into public.client_errors (kind, msg, src, ver, ua) values ('error', 'TypeError: x', 'appbuero-app.js:1:2', '2026-12-11', 'Android Chrome');
reset role;
do $$ declare ok_read boolean := true; ok_long boolean := false; ok_at boolean := false; n int; begin
  perform t_ok('P1 Fehlerprotokoll: ohne Anmeldung kann die App einen Fehler melden', (select count(*) from public.client_errors) = 1);
  begin set local role anon; perform 1 from public.client_errors; ok_read := false; exception when insufficient_privilege then null; end;
  reset role;
  perform t_ok('P1 Fehlerprotokoll: Kunden/Fremde können nichts lesen', ok_read);
  begin set local role authenticated; insert into public.client_errors (kind, msg) values ('error', repeat('x', 301)); exception when check_violation then ok_long := true; end;
  reset role;
  perform t_ok('P1 Fehlerprotokoll: überlange Meldung abgelehnt', ok_long);
  begin set local role anon; insert into public.client_errors (kind, msg, at) values ('error', 'x', now() - interval '40 days'); exception when insufficient_privilege then ok_at := true; end;
  reset role;
  perform t_ok('P1 Fehlerprotokoll: Zeitpunkt nicht fälschbar', ok_at);
  insert into public.client_errors (kind, msg) select 'error', 'flut ' || g from generate_series(1, 400) g;
  select count(*) into n from public.client_errors where at > now() - interval '1 hour';
  perform t_ok('P1 Fehlerprotokoll: höchstens 300 Meldungen je Stunde (Schutz vor Überflutung)', n = 300, n::text);
  delete from public.client_errors;
end $$;
-- P2 (11.12.2026): Zustimmungen (Testvereinbarung, AVV) – nur anfügen, Zeitpunkt und Konto vom Server
reset role;
insert into auth.users (id, is_anonymous, email) values ('c1c1c1c1-0000-0000-0000-000000000001', true, null), ('c1c1c1c1-0000-0000-0000-000000000002', false, 'z@test.de');
set role authenticated; set request.jwt.claim.sub = 'c1c1c1c1-0000-0000-0000-000000000001';
insert into public.consents (kind, version, via) values ('avv', 'ENTWURF-1', 'start');
reset role;
do $$ declare ok_fake boolean := false; ok_other boolean := false; ok_upd boolean := false; ok_del boolean := false; ok_dup boolean := false; n int; begin
  perform t_ok('P2 Zustimmung: Kunde kann eigene Zustimmung eintragen (Konto und Zeit vom Server)',
    (select count(*) from public.consents where owner = 'c1c1c1c1-0000-0000-0000-000000000001' and kind = 'avv' and accepted_at > now() - interval '1 minute') = 1);
  begin set local role authenticated; perform set_config('request.jwt.claim.sub', 'c1c1c1c1-0000-0000-0000-000000000001', true);
    insert into public.consents (kind, version, accepted_at) values ('test', 'X', now() - interval '1 year'); exception when insufficient_privilege then ok_fake := true; end;
  reset role;
  perform t_ok('P2 Zustimmung: Datum nicht fälschbar', ok_fake);
  begin set local role authenticated; perform set_config('request.jwt.claim.sub', 'c1c1c1c1-0000-0000-0000-000000000001', true);
    insert into public.consents (owner, kind, version) values ('c1c1c1c1-0000-0000-0000-000000000002', 'test', 'X'); exception when insufficient_privilege then ok_other := true; end;
  reset role;
  perform t_ok('P2 Zustimmung: nicht für fremdes Konto eintragbar', ok_other);
  begin set local role authenticated; perform set_config('request.jwt.claim.sub', 'c1c1c1c1-0000-0000-0000-000000000001', true);
    update public.consents set version = 'Y'; exception when insufficient_privilege then ok_upd := true; end;
  reset role;
  begin set local role authenticated; perform set_config('request.jwt.claim.sub', 'c1c1c1c1-0000-0000-0000-000000000001', true);
    delete from public.consents; exception when insufficient_privilege then ok_del := true; end;
  reset role;
  perform t_ok('P2 Zustimmung: Kunde kann nichts ändern oder löschen', ok_upd and ok_del);
  begin set local role authenticated; perform set_config('request.jwt.claim.sub', 'c1c1c1c1-0000-0000-0000-000000000001', true);
    insert into public.consents (kind, version) values ('avv', 'ENTWURF-1'); exception when unique_violation then ok_dup := true; end;
  reset role;
  perform t_ok('P2 Zustimmung: dieselbe Fassung nur einmal', ok_dup);
  set local role authenticated; perform set_config('request.jwt.claim.sub', 'c1c1c1c1-0000-0000-0000-000000000002', true);
  select count(*) into n from public.consents;
  reset role;
  perform t_ok('P2 Zustimmung: fremde Zustimmungen unsichtbar', n = 0, n::text);
  begin set local role anon; perform 1 from public.consents; n := -1; exception when insufficient_privilege then n := 0; end;
  reset role;
  perform t_ok('P2 Zustimmung: ohne Anmeldung kein Zugriff', n = 0);
end $$;
-- P3 (11.12.2026): Test nur mit Einladungscode
reset role;
create or replace function public.appbuero_invite_only() returns boolean language sql immutable set search_path = '' as $$ select true $$;
insert into auth.users (id, is_anonymous, email, email_confirmed_at) values
  ('e1e1e1e1-0000-0000-0000-000000000001', true, null, null),
  ('e1e1e1e1-0000-0000-0000-000000000002', false, 'chef@betreiber.test', now()),
  ('e1e1e1e1-0000-0000-0000-000000000003', true, null, null),
  ('e1e1e1e1-0000-0000-0000-000000000004', true, null, null),
  ('e1e1e1e1-0000-0000-0000-000000000005', false, 'fremd@test.de', now());
insert into public.operators (email) values ('chef@betreiber.test') on conflict do nothing;
do $$ declare ok_kv boolean := false; ok_anon boolean := false; ok_fremd boolean := false; ok_tab boolean := false; r jsonb; codes jsonb; c1 text; c2 text; i int; n int; begin
  -- ohne Code: nichts speichern
  set local role authenticated; perform set_config('request.jwt.claim.sub', 'e1e1e1e1-0000-0000-0000-000000000001', true);
  begin insert into public.kv (path, data) values ('data/users/e1e1e1e1-0000-0000-0000-000000000001/main/docs/x', '{}'); exception when others then ok_kv := sqlerrm = 'appbuero_invite_required'; end;
  r := public.invite_status();
  reset role;
  perform t_ok('P3: ohne Einladungscode wird nichts gespeichert', ok_kv);
  perform t_ok('P3: Status meldet „Code nötig“', (r->>'required')::boolean and not (r->>'redeemed')::boolean, r::text);
  -- Kunden dürfen keine Codes erzeugen / sehen
  set local role authenticated; perform set_config('request.jwt.claim.sub', 'e1e1e1e1-0000-0000-0000-000000000005', true);
  begin perform public.invite_create(1, 'x', 1, 0); exception when insufficient_privilege then ok_fremd := true; end;
  begin perform 1 from public.invites; exception when insufficient_privilege then ok_tab := true; end;
  reset role;
  perform t_ok('P3: nur der Betreiber erzeugt Codes; Code-Tabelle für Kunden gesperrt', ok_fremd and ok_tab);
  begin set local role anon; perform public.invite_redeem('X'); exception when insufficient_privilege then ok_anon := true; end;
  reset role;
  perform t_ok('P3: ohne Anmeldung kein Einlösen', ok_anon);
  -- Betreiber erzeugt 2 Codes (je 1 Nutzung)
  set local role authenticated; perform set_config('request.jwt.claim.sub', 'e1e1e1e1-0000-0000-0000-000000000002', true);
  codes := public.invite_create(2, 'Friseur Test', 1, 30);
  reset role;
  c1 := codes->>0; c2 := codes->>1;
  perform t_ok('P3: Codes im Format XXXXX-XXXXX, ohne verwechselbare Zeichen, nur Prüfwert gespeichert',
    c1 ~ '^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$' and c1 <> c2 and (select count(*) from public.invites where label = 'Friseur Test' and expires_at > now() + interval '29 days') = 2
    and not exists (select 1 from public.invites where code_hash like '%' || replace(c1, '-', '') || '%'), c1);
  -- falscher Code zählt, richtiger (klein, mit Leerzeichen) löst ein
  set local role authenticated; perform set_config('request.jwt.claim.sub', 'e1e1e1e1-0000-0000-0000-000000000001', true);
  r := public.invite_redeem('FALSCH-1234');
  perform t_ok('P3: falscher Code abgelehnt, Versuche gezählt', r->>'reason' = 'invalid' and (r->>'left')::int = 4, r::text);
  r := public.invite_redeem(' ' || lower(c1) || ' ');
  perform t_ok('P3: richtiger Code (auch klein/mit Leerzeichen) eingelöst', (r->>'ok')::boolean, r::text);
  insert into public.kv (path, data) values ('data/users/e1e1e1e1-0000-0000-0000-000000000001/main/docs/x', '{}');
  reset role;
  perform t_ok('P3: nach Einlösen wird gespeichert', exists (select 1 from public.kv where owner = 'e1e1e1e1-0000-0000-0000-000000000001'));
  -- derselbe Code ein zweites Mal: verbraucht
  set local role authenticated; perform set_config('request.jwt.claim.sub', 'e1e1e1e1-0000-0000-0000-000000000003', true);
  r := public.invite_redeem(c1);
  reset role;
  perform t_ok('P3: Code mit 1 Nutzung kein zweites Mal', not (r->>'ok')::boolean and r->>'reason' = 'used', r::text);
  -- 5 Fehlversuche → gesperrt, auch der richtige Code
  set local role authenticated; perform set_config('request.jwt.claim.sub', 'e1e1e1e1-0000-0000-0000-000000000004', true);
  for i in 1 .. 5 loop r := public.invite_redeem('AAAAA-AAAA' || i); end loop;
  r := public.invite_redeem(c2);
  reset role;
  perform t_ok('P3: nach 5 Fehlversuchen 15 Minuten gesperrt (auch richtiger Code)', r->>'reason' = 'locked' and not public.invite_ok('e1e1e1e1-0000-0000-0000-000000000004'), r::text);
  -- abgelaufener Code
  update public.invites set expires_at = now() - interval '1 minute' where code_hash = encode(sha256(convert_to(replace(c2, '-', ''), 'UTF8')), 'hex');
  update public.invite_attempts set locked_until = null, fails = 0;
  set local role authenticated; perform set_config('request.jwt.claim.sub', 'e1e1e1e1-0000-0000-0000-000000000004', true);
  r := public.invite_redeem(c2);
  reset role;
  perform t_ok('P3: abgelaufener Code abgelehnt', not (r->>'ok')::boolean, r::text);
  -- Übersicht für den Betreiber ohne Codes
  set local role authenticated; perform set_config('request.jwt.claim.sub', 'e1e1e1e1-0000-0000-0000-000000000002', true);
  r := public.invite_list();
  reset role;
  perform t_ok('P3: Betreiber-Übersicht zeigt Nutzung, aber keine Codes', jsonb_array_length(r) = 2 and r::text not like '%' || replace(c1, '-', '') || '%' and r::text not like '%code%', r::text);
  -- auch Freigaben/Geräte/Vorschläge erst mit Code
  ok_kv := false;
  set local role authenticated; perform set_config('request.jwt.claim.sub', 'e1e1e1e1-0000-0000-0000-000000000003', true);
  begin insert into public.industry_requests (name) values ('Test'); exception when insufficient_privilege then ok_kv := true; when others then ok_kv := sqlerrm like '%row-level security%'; end;
  reset role;
  perform t_ok('P3: ohne Code auch keine Branchen-Vorschläge/Freigaben (zusätzliche Regel)', ok_kv);
  -- Schalter aus → alle dürfen
  create or replace function public.appbuero_invite_only() returns boolean language sql immutable set search_path = '' as $fn$ select false $fn$;
  perform t_ok('P3: Schalter appbuero_invite_only() = false → kein Code nötig', public.invite_ok('e1e1e1e1-0000-0000-0000-000000000003'));
  create or replace function public.appbuero_invite_only() returns boolean language sql immutable set search_path = '' as $fn$ select true $fn$;
end $$;

-- ===== Pflichtpunkt 12 (Dogan 11.12.2026): zahlende Kunden nach Vertragsende 90 Tage lesen, 5 Hinweise, dann Löschung =====
create or replace function public.appbuero_invite_only() returns boolean language sql immutable set search_path = '' as $$ select false $$;
insert into auth.users (id, is_anonymous, email, created_at) values
  ('f1000000-0000-0000-0000-000000000001', false, 'p1@test.de', now() - interval '400 days'),
  ('f1000000-0000-0000-0000-000000000002', false, 'p2@test.de', now() - interval '400 days'),
  ('f1000000-0000-0000-0000-000000000003', false, 'p3@test.de', now() - interval '400 days'),
  ('f1000000-0000-0000-0000-000000000004', false, 'p4@test.de', now() - interval '400 days'),
  ('f1000000-0000-0000-0000-000000000005', false, 'p5@test.de', now() - interval '400 days'),
  ('f1000000-0000-0000-0000-000000000006', false, 'p6@test.de', now() - interval '400 days'),
  ('f1000000-0000-0000-0000-000000000007', false, 'p7@test.de', now() - interval '400 days'),
  ('f1000000-0000-0000-0000-000000000008', false, 'p8@test.de', now() - interval '400 days'),
  ('f1000000-0000-0000-0000-000000000009', false, 'p9@test.de', now() - interval '400 days');
insert into subscriptions (owner, status, paid_until, abo_requested_at, contract_notified) values
  ('f1000000-0000-0000-0000-000000000001', 'active', now() + interval '10 days', null, '{}'),
  ('f1000000-0000-0000-0000-000000000002', 'active', now() - interval '1 hour', now() - interval '300 days', jsonb_build_object('cend', now() - interval '200 days')),
  ('f1000000-0000-0000-0000-000000000003', 'active', now() - interval '31 days', null, jsonb_build_object('cend', now() - interval '30 days')),
  ('f1000000-0000-0000-0000-000000000004', 'active', now() - interval '77 days', null, '{}'),
  ('f1000000-0000-0000-0000-000000000005', 'active', now() - interval '84 days', null, '{}'),
  ('f1000000-0000-0000-0000-000000000006', 'active', now() - interval '91 days', null, jsonb_build_object('c2', now() - interval '1 day')),
  ('f1000000-0000-0000-0000-000000000007', 'active', now() - interval '93 days', null, jsonb_build_object('c2', now() - interval '3 days')),
  ('f1000000-0000-0000-0000-000000000008', 'active', now() - interval '95 days', now() - interval '5 days', jsonb_build_object('c2', now() - interval '6 days')),
  ('f1000000-0000-0000-0000-000000000009', 'active', null, null, '{}');
set role service_role;
do $$ declare got text; a jsonb; begin
  select string_agg(right(owner::text, 1) || ':' || stage, ',' order by owner) into got from appbuero_contract_due() where stage is not null;
  perform t_ok('P12: fällige Hinweise (Ende, +30, 14 Tage, 7 Tage vorher; Löschung 2 Tage nach letztem Hinweis; nie nach Anfrage, nie vor Vertragsende)', got = '2:cend,3:c30,4:c14,5:c7,7:c_delete', got);
  a := appbuero_account('f1000000-0000-0000-0000-000000000001');
  perform t_ok('P12: Vertrag läuft → freigeschaltet', a->>'state' = 'active', a::text);
  a := appbuero_account('f1000000-0000-0000-0000-000000000002');
  perform t_ok('P12: nach Vertragsende Lesemodus, Löschung nach 90 Tagen, alte Anfrage (vor Vertragsende) zählt nicht',
    a->>'state' = 'readonly' and (a->>'contract')::boolean and not (a->>'abo_requested')::boolean
    and (a->>'delete_at')::timestamptz = (a->>'paid_until')::timestamptz + interval '90 days', a::text);
  a := appbuero_account('f1000000-0000-0000-0000-000000000007');
  perform t_ok('P12: nach 90 Tagen abgelaufen', a->>'state' = 'expired', a::text);
  a := appbuero_account('f1000000-0000-0000-0000-000000000008');
  perform t_ok('P12: „Ich möchte AppBüro weiter nutzen“ nach Vertragsende → alles nutzbar, keine Löschung', a->>'state' = 'requested' and (a->>'abo_requested')::boolean, a::text);
  a := appbuero_account('f1000000-0000-0000-0000-000000000009');
  perform t_ok('P12: ohne Enddatum (heutige Freischaltung) bleibt alles wie bisher', a->>'state' = 'active' and not (a->>'contract')::boolean, a::text);
  perform t_ok('P12: Probezeit-Lauf fasst zahlende Kunden nicht an', not exists (select 1 from appbuero_trial_due() where owner::text like 'f1000000%' and stage is not null));
  perform t_ok('P12: Regel 90 Tage an einer Stelle', (appbuero_plan()->>'contract_readonly_days')::int = 90);
  -- Verlängert → alles wieder normal, alte Hinweise zählen beim nächsten Vertragsende nicht
  update subscriptions set paid_until = now() + interval '30 days' where owner = 'f1000000-0000-0000-0000-000000000007';
  a := appbuero_account('f1000000-0000-0000-0000-000000000007');
  perform t_ok('P12: nach Verlängerung freigeschaltet, keine Löschung', a->>'state' = 'active' and not exists (select 1 from appbuero_contract_due() where owner = 'f1000000-0000-0000-0000-000000000007' and stage is not null), a::text);
end $$;
reset role;
-- Lesemodus: Speichern gesperrt, nach Anfrage wieder möglich
set role authenticated; set request.jwt.claim.sub = 'f1000000-0000-0000-0000-000000000002';
do $$ declare blocked boolean := false; begin
  begin insert into public.kv (path, data) values ('data/users/f1000000-0000-0000-0000-000000000002/main/docs/x', '{}'); exception when others then blocked := sqlerrm like '%appbuero_read_only%'; end;
  perform t_ok('P12: im Lesemodus nach Vertragsende wird nichts gespeichert', blocked);
end $$;
reset role;
set role authenticated; set request.jwt.claim.sub = 'f1000000-0000-0000-0000-000000000008';
do $$ declare ok boolean := true; begin
  begin insert into public.kv (path, data) values ('data/users/f1000000-0000-0000-0000-000000000008/main/docs/x', '{}'); exception when others then ok := false; end;
  perform t_ok('P12: nach Anfrage wird wieder gespeichert', ok);
end $$;
reset role;
-- Zeitreise: 96 Tage ab Vertragsende, jeden Tag ein Lauf (Uhr vorgestellt = alle Zeitpunkte um einen Tag zurück)
insert into auth.users (id, is_anonymous, email, created_at) values ('f1000000-0000-0000-0000-00000000000a', false, 'pa@test.de', now() - interval '400 days');
insert into subscriptions (owner, status, paid_until) values ('f1000000-0000-0000-0000-00000000000a', 'active', now() + interval '2 hours');
set role service_role;
do $$ declare st text; seq text := ''; day int; a jsonb; ro text := ''; begin
  for day in 0 .. 96 loop
    update subscriptions set paid_until = paid_until - interval '1 day',
      contract_notified = coalesce((select jsonb_object_agg(k, ((v #>> '{}')::timestamptz - interval '1 day')) from jsonb_each(contract_notified) e(k, v)), '{}')
      where owner = 'f1000000-0000-0000-0000-00000000000a';
    a := appbuero_account('f1000000-0000-0000-0000-00000000000a');
    if day in (0, 1, 89, 90, 91) then ro := ro || day || ':' || (a->>'state') || ','; end if;
    select stage into st from appbuero_contract_due() where owner = 'f1000000-0000-0000-0000-00000000000a';
    if st is null then continue; end if;
    seq := seq || day || ':' || st || ',';
    if st = 'c_delete' then exit; end if;
    update subscriptions set contract_notified = contract_notified || jsonb_build_object(st, now()) where owner = 'f1000000-0000-0000-0000-00000000000a';
  end loop;
  perform t_ok('P12 Zeitreise: Hinweise genau an Tag 0, 30, 76, 83, 88 (je einmal), Löschung an Tag 90', seq = '0:cend,30:c30,76:c14,83:c7,88:c2,90:c_delete,', seq);
  perform t_ok('P12 Zeitreise: Tag 0–89 Lesemodus, ab Tag 90 abgelaufen', ro = '0:readonly,1:readonly,89:readonly,90:expired,', ro);
end $$;
reset role;
-- Zeitreise mit Ausfall: täglicher Lauf 10 Tage weg (Tag 80–89) → nur der jüngste Hinweis, Löschung frühestens 2 Tage danach
update subscriptions set paid_until = now() - interval '90 days 1 hour', contract_notified = jsonb_build_object('cend', now() - interval '90 days', 'c30', now() - interval '60 days', 'c14', now() - interval '14 days')
  where owner = 'f1000000-0000-0000-0000-00000000000a';
set role service_role;
do $$ declare st text; begin
  select stage into st from appbuero_contract_due() where owner = 'f1000000-0000-0000-0000-00000000000a';
  perform t_ok('P12: nach Ausfall des Laufs keine sofortige Löschung, erst letzter Hinweis', st = 'c2', coalesce(st, 'null'));
end $$;
reset role;
create or replace function public.appbuero_invite_only() returns boolean language sql immutable set search_path = '' as $$ select true $$;

-- ===== P7 Zwei-Faktor-Anmeldung (12.12.2026) =====
create or replace function public.appbuero_invite_only() returns boolean language sql immutable set search_path = '' as $$ select false $$;
insert into auth.users (id, is_anonymous, email, created_at, email_confirmed_at) values
  ('a7000000-0000-0000-0000-000000000001', false, 'mfa1@test.de', now() - interval '3 days', now()),
  ('a7000000-0000-0000-0000-000000000002', false, 'mfa2@test.de', now() - interval '3 days', now());
insert into public.kv (owner, path, data) values ('a7000000-0000-0000-0000-000000000001', 'data/users/a7000000-0000-0000-0000-000000000001/main', '{"company_name":"MFA"}'),
  ('a7000000-0000-0000-0000-000000000002', 'data/users/a7000000-0000-0000-0000-000000000002/main', '{"company_name":"Ohne"}');
insert into auth.mfa_factors (user_id, status) values ('a7000000-0000-0000-0000-000000000001', 'verified'), ('a7000000-0000-0000-0000-000000000002', 'unverified');
set role authenticated; set request.jwt.claim.sub = 'a7000000-0000-0000-0000-000000000001'; set request.jwt.claims = '{"aal":"aal1"}';
do $$ declare n int; blocked boolean := false; addr_blocked boolean := false; begin
  select count(*) into n from public.kv;
  begin insert into public.kv (path, data) values ('data/users/a7000000-0000-0000-0000-000000000001/main/docs/x', '{}'); exception when others then blocked := true; end;
  begin perform public.inbox_address(); exception when others then addr_blocked := sqlerrm like '%appbuero_mfa_required%'; end;
  perform t_ok('P7: mit zweitem Faktor, aber nur Passwort (aal1) → keine Daten lesen, nichts speichern, keine Postfach-Adresse', n = 0 and blocked and addr_blocked, n::text);
end $$;
set request.jwt.claims = '{"aal":"aal2"}';
do $$ declare n int; ok boolean := true; begin
  select count(*) into n from public.kv;
  begin insert into public.kv (path, data) values ('data/users/a7000000-0000-0000-0000-000000000001/main/docs/y', '{}'); exception when others then ok := false; end;
  perform t_ok('P7: nach dem Code (aal2) alles wie gewohnt', n = 1 and ok, n::text);
end $$;
reset role;
set role authenticated; set request.jwt.claim.sub = 'a7000000-0000-0000-0000-000000000002'; set request.jwt.claims = '{"aal":"aal1"}';
do $$ declare n int; begin
  select count(*) into n from public.kv;
  perform t_ok('P7: ohne eingerichteten Faktor (oder nur angefangen) ändert sich nichts', n = 1, n::text);
end $$;
reset role; reset request.jwt.claims;
-- ===== KI-Monatsgrenzen je Paket (16.12.2026): Start 120 + 3 $, Komplett/Testphase 300 + 5 $, ohne E-Mail 5 am Tag =====
reset role;
insert into auth.users (id, is_anonymous, email) values
  ('a4444444-4444-4444-4444-444444444444', false, 'km@test.de'),
  ('a5555555-5555-5555-5555-555555555555', false, 'st@test.de'),
  ('a6666666-6666-6666-6666-666666666666', true, null),
  ('a7777777-7777-7777-7777-777777777777', false, 'kost@test.de');
insert into public.subscriptions (owner, status, plan) values ('a5555555-5555-5555-5555-555555555555', 'active', 'start');
set role authenticated; set request.jwt.claim.sub = 'a4444444-4444-4444-4444-444444444444';
do $$ begin perform ai_take_month('a4444444-4444-4444-4444-444444444444', 999, 999999, 999999, 999, 999); perform t_ok('Monatsgrenze: Nutzer ruft Zähler selbst', false, 'kein Fehler');
exception when others then perform t_ok('Monatsgrenze: Nutzer ruft Zähler selbst (gesperrt)', sqlerrm ~ 'permission denied', sqlerrm); end $$;
do $$ begin perform ai_user_spend_add('a4444444-4444-4444-4444-444444444444', -100); perform t_ok('Monatsgrenze: Nutzer bucht eigene Kosten', false, 'kein Fehler');
exception when others then perform t_ok('Monatsgrenze: Nutzer bucht eigene Kosten (gesperrt)', sqlerrm ~ 'permission denied', sqlerrm); end $$;
reset role; set role service_role; reset request.jwt.claim.sub;
do $$ declare r jsonb; i int; okc int := 0; begin
  for i in 1..302 loop r := ai_take_month('a4444444-4444-4444-4444-444444444444', 5, 120, 300, 3, 5); if (r->>'ok')::boolean then okc := okc + 1; end if; end loop;
  perform t_ok('Monatsgrenze: Testphase genau 300 Auswertungen', okc = 300 and r->>'reason' = 'count' and r->>'plan' = 'komplett', okc::text || ' ' || r::text);
  perform ai_give_back('a4444444-4444-4444-4444-444444444444');
  r := ai_take_month('a4444444-4444-4444-4444-444444444444', 5, 120, 300, 3, 5);
  perform t_ok('Monatsgrenze: fehlgeschlagene Auswertung zählt nicht', (r->>'ok')::boolean and (r->>'used')::int = 300, r::text);
  okc := 0;
  for i in 1..125 loop r := ai_take_month('a5555555-5555-5555-5555-555555555555', 5, 120, 300, 3, 5); if (r->>'ok')::boolean then okc := okc + 1; end if; end loop;
  perform t_ok('Monatsgrenze: Paket Start genau 120', okc = 120 and r->>'plan' = 'start' and (r->>'limit')::int = 120, okc::text || ' ' || r::text);
  okc := 0;
  for i in 1..8 loop r := ai_take_month('a6666666-6666-6666-6666-666666666666', 5, 120, 300, 3, 5); if (r->>'ok')::boolean then okc := okc + 1; end if; end loop;
  perform t_ok('Monatsgrenze: ohne E-Mail weiter 5 am Tag', okc = 5 and r->>'reason' = 'day' and (r->>'anon')::boolean, okc::text || ' ' || r::text);
  -- Kostenbremse je Konto
  r := ai_take_month('a7777777-7777-7777-7777-777777777777', 5, 120, 300, 3, 5);
  perform ai_user_spend_add('a7777777-7777-7777-7777-777777777777', 4.99);
  perform ai_user_spend_add('a7777777-7777-7777-7777-777777777777', -50);
  r := ai_take_month('a7777777-7777-7777-7777-777777777777', 5, 120, 300, 3, 5);
  perform t_ok('Kostenbremse je Konto: unter 5 $ frei, negative Buchung wirkt nicht', (r->>'ok')::boolean, r::text);
  perform ai_user_spend_add('a7777777-7777-7777-7777-777777777777', 0.01);
  r := ai_take_month('a7777777-7777-7777-7777-777777777777', 5, 120, 300, 3, 5);
  perform t_ok('Kostenbremse je Konto: 5 $ erreicht → gesperrt', not (r->>'ok')::boolean and r->>'reason' = 'cost', r::text);
  r := ai_take_month('a7777777-7777-7777-7777-777777777777', 5, 120, 300, 3, 10);
  perform t_ok('Kostenbremse je Konto: Grenze kommt vom Server', (r->>'ok')::boolean, r::text);
  -- Vormonat zählt nicht
  update ai_usage set day = date_trunc('month', current_date)::date - 1 where owner = 'a4444444-4444-4444-4444-444444444444';
  r := ai_take_month('a4444444-4444-4444-4444-444444444444', 5, 120, 300, 3, 5);
  perform t_ok('Monatsgrenze: Vormonat zählt nicht', (r->>'ok')::boolean and (r->>'used')::int = 1, r::text);
end $$;
reset role;
do $$ begin update subscriptions set plan = 'gold' where owner = 'a5555555-5555-5555-5555-555555555555'; perform t_ok('Monatsgrenze: unbekanntes Paket abgelehnt', false, 'kein Fehler');
exception when others then perform t_ok('Monatsgrenze: unbekanntes Paket abgelehnt', true, sqlerrm); end $$;
do $$ declare r jsonb; begin
  update subscriptions set status = 'active', plan = null where owner = 'a5555555-5555-5555-5555-555555555555';
  r := ai_take_month('a5555555-5555-5555-5555-555555555555', 5, 120, 300, 3, 5);
  perform t_ok('Monatsgrenze: freigeschaltet ohne Paket = Komplett', (r->>'ok')::boolean and r->>'plan' = 'komplett', r::text);
end $$;
create or replace function public.appbuero_invite_only() returns boolean language sql immutable set search_path = '' as $$ select true $$;
select (case when ok then 'PASS ' else 'FAIL ' end) || name || case when ok then '' else ' – ' || coalesce(info, '') end from public.t_results order by n;
