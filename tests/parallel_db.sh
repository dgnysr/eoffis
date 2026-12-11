#!/bin/bash
# Gleichzeitige Nutzung auf echtem PostgreSQL mit supabase/schema.sql (30.11.2026):
# viele Kunden rufen gleichzeitig die KI (Tageskontingent) und schreiben gleichzeitig Unterlagen – Kontingent exakt, Daten getrennt.
set -u
here=$(cd "$(dirname "$0")" && pwd)
B=$(ls -d /usr/lib/postgresql/*/bin | tail -1)
D=$(mktemp -d /var/tmp/appbuero-par.XXXX); chmod 755 "$D"
RUN="bash -c"; if [ "$(id -u)" = 0 ]; then chown nobody "$D"; RUN="su -s /bin/bash nobody -c"; fi
$RUN "$B/initdb -D $D/data -U postgres -A trust >/dev/null && $B/pg_ctl -D $D/data -o '-k $D -p 54332 -c listen_addresses= -c max_connections=200' -l $D/log -w start >/dev/null"
P="psql -X -q -t -A -h $D -p 54332 -U postgres -d postgres"
cleanup() { $RUN "$B/pg_ctl -D $D/data -m immediate stop >/dev/null" 2>/dev/null; rm -rf "$D"; }
trap cleanup EXIT
$P -v ON_ERROR_STOP=1 -f "$here/db/stub.sql" >/dev/null && $P -v ON_ERROR_STOP=1 -f "$here/../supabase/schema.sql" >/dev/null 2>&1 || { echo "FAIL Einrichtung"; exit 1; }
U=(); for i in $(seq 10 39); do U+=("aaaaaaaa-0000-4000-8000-0000000000$i"); done
for u in "${U[@]}"; do echo "insert into auth.users (id, email) values ('$u', 'k$u@x.de'); insert into public.invite_redemptions (owner, code_hash) values ('$u', 'test');"; done | $P >/dev/null
fail=0; ok() { if [ "${1:-}" = "1" ]; then echo "PASS $2"; else echo "FAIL $2 (${3:-})"; fail=1; fi; }

# 1) Ein Kunde, 60 gleichzeitige KI-Anfragen, Limit 10 → genau 10 erlaubt
u=${U[0]}
for i in $(seq 1 60); do ( $P -c "select (ai_take('$u', 10, 5)->>'ok')" >> "$D/r1" ) & done; wait
n=$(grep -c true "$D/r1"); ok $([ "$n" = 10 ] && echo 1 || echo 0) "60 gleichzeitige KI-Anfragen eines Kunden, Limit 10 → genau 10 erlaubt" "$n"
# 2) 30 Kunden gleichzeitig je 8 Anfragen bei Limit 5 → jeder genau 5, keiner beeinflusst den anderen
for u in "${U[@]}"; do for i in $(seq 1 8); do ( $P -c "select '$u ' || (ai_take('$u', 5, 5)->>'ok')" >> "$D/r2" ) & done; done; wait
bad=0; for u in "${U[@]:1}"; do c=$(grep -c "^$u true" "$D/r2"); [ "$c" = 5 ] || bad=$((bad+1)); done
ok $([ "$bad" = 0 ] && echo 1 || echo 0) "29 weitere Kunden gleichzeitig (je 8 Anfragen, Limit 5) → jeder genau 5" "$bad abweichend"
# 3) Rückgabe bei KI-Fehler gleichzeitig: 20 × ai_give_back → nie unter 0
for i in $(seq 1 20); do ( $P -c "select ai_give_back('${U[0]}')" >/dev/null ) & done; wait
c=$($P -c "select calls from ai_usage where owner='${U[0]}' and day=current_date"); ok $([ "$c" = 0 ] && echo 1 || echo 0) "20 gleichzeitige Rückgaben → Zähler 0, nie negativ" "$c"
# 4) 30 Kunden schreiben gleichzeitig je 20 Unterlagen (als angemeldeter Nutzer mit RLS) und versuchen je 1× in fremden Bereich
for k in $(seq 0 29); do u=${U[$k]}; v=${U[$(( (k+1) % 30 ))]}; (
  for j in $(seq 1 20); do echo "begin; set local role authenticated; select set_config('request.jwt.claim.sub', '$u', true); insert into kv (path, data) values ('data/users/$u/main/docs/d$j', '{\"title\":\"K$k Beleg $j\",\"emergency\":true}'); commit;"; done
  echo "begin; set local role authenticated; select set_config('request.jwt.claim.sub', '$u', true); insert into kv (path, data) values ('data/users/$v/main/docs/fremd$k', '{}'); commit;"
) | $P >/dev/null 2>>"$D/err4" & done; wait
tot=$($P -c "select count(*) from kv where path like 'data/users/%/main/docs/d%'"); ok $([ "$tot" = 600 ] && echo 1 || echo 0) "30 Kunden × 20 Unterlagen gleichzeitig gespeichert" "$tot"
fr=$($P -c "select count(*) from kv where path like '%/fremd%'"); ok $([ "$fr" = 0 ] && echo 1 || echo 0) "Kein einziger Schreibversuch in fremde Bereiche gelungen" "$fr"
mis=$($P -c "select count(*) from kv where path like 'data/users/%/main/docs/d%' and split_part(path,'/',3)::uuid <> owner"); ok $([ "$mis" = 0 ] && echo 1 || echo 0) "Jede Unterlage gehört dem Kunden, in dessen Bereich sie liegt" "$mis"
# 5) Jeder Kunde liest gleichzeitig: sieht genau seine 20
for k in $(seq 0 29); do u=${U[$k]}; ( echo "begin; set local role authenticated; select set_config('request.jwt.claim.sub', '$u', true); select '$u ' || count(*) || ' ' || count(*) filter (where path not like 'data/users/$u/%') from kv; commit;" | $P 2>/dev/null | grep -E "^$u [0-9]+ [0-9]+$" >> "$D/r5" ) & done; wait
bad=$(awk '$2 != 20 || $3 != 0' "$D/r5" | wc -l); lines=$(wc -l < "$D/r5")
ok $([ "$bad" = 0 ] && [ "$lines" = 30 ] && echo 1 || echo 0) "30 Kunden lesen gleichzeitig → jeder sieht genau seine 20, nichts Fremdes" "$bad/$lines"
# 6) Beleg-Postfach (03.12.2026): neue Adressen 6 Zeichen, alte 10-Zeichen-Adressen bleiben, Kollisionen und Doppelaufrufe sicher
AS() { echo "begin; set local role authenticated; select set_config('request.jwt.claim.sub', '$1', true); $2; commit;"; }
$P -c "insert into inbox_keys (owner, key) values ('${U[1]}', 'abcdefgh23')" >/dev/null
k=$(AS "${U[1]}" "select inbox_address()" | $P 2>/dev/null | grep -E '^[a-z0-9]+$')
ok $([ "$k" = abcdefgh23 ] && echo 1 || echo 0) "Bestehende 10-Zeichen-Adresse bleibt unverändert gültig" "$k"
for k in $(seq 2 29); do u=${U[$k]}; for j in 1 2 3 4 5; do ( AS "$u" "select '$u ' || inbox_address()" | $P 2>>"$D/err6" | grep -E "^$u " >> "$D/r6" ) & done; done; wait
n=$($P -c "select count(*) from inbox_keys where owner <> '${U[1]}'"); bad=$(awk '{print $1}' "$D/r6" | sort | uniq | while read u; do [ "$(grep "^$u " "$D/r6" | awk '{print $2}' | sort -u | wc -l)" = 1 ] || echo x; done | wc -l)
lines=$(wc -l < "$D/r6")
ok $([ "$n" = 28 ] && [ "$bad" = 0 ] && [ "$lines" = 140 ] && echo 1 || echo 0) "28 Kunden × 5 gleichzeitige Abrufe → je genau eine Adresse, jeder Abruf liefert sie" "$n/$bad/$lines"
w=$($P -c "select count(*) from inbox_keys where owner <> '${U[1]}' and key !~ '^[abcdefghjkmnpqrstuvwxyz23456789]{6}\$'")
ok $([ "$w" = 0 ] && echo 1 || echo 0) "Neue Adressen: genau 6 Zeichen, ohne verwechselbare Zeichen (i, l, o, 0, 1)" "$w"
# Kollision erzwingen: gleicher Zufalls-Startwert → erster Versuch trifft eine vergebene Adresse
$P -c "delete from inbox_keys where owner = '${U[0]}'" >/dev/null
first=$($P -c "select setseed(0.42); select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 6)" | tail -1)
pre=$(echo "begin; set local role authenticated; select set_config('request.jwt.claim.sub', '${U[0]}', true); select setseed(0.42); select inbox_address(); rollback;" | $P 2>&1 | grep -E '^[a-z0-9]{6}$' | tail -1)
ok $([ "$pre" = "$first" ] && echo 1 || echo 0) "Kollisionstest gültig (gleicher Startwert ergäbe dieselbe Adresse)" "$pre/$first"
$P -c "update inbox_keys set key = '$first' where owner = '${U[2]}'" >/dev/null
k=$(echo "begin; set local role authenticated; select set_config('request.jwt.claim.sub', '${U[0]}', true); select setseed(0.42); select inbox_address(); commit;" | $P 2>&1 | grep -E '^[a-z0-9]{6}$' | tail -1)
ok $([ -n "$k" ] && [ "$k" != "$first" ] && echo 1 || echo 0) "Kollision mit vergebener Adresse → automatisch neue Adresse" "$first/$k"
o=$($P -c "select owner from inbox_keys where key = '$first'"); ok $([ "$o" = "${U[2]}" ] && echo 1 || echo 0) "Vergebene Adresse bleibt beim bisherigen Kunden" "$o"
e=$(AS "" "select inbox_address()" | $P 2>&1 | grep -c not_granted); ok $([ "$e" -ge 1 ] && echo 1 || echo 0) "Ohne Anmeldung keine Adresse" "$e"
[ "$fail" = 1 ] && grep -v "row-level security" "$D/err4" | head -5
exit $fail
