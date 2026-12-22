# Ergänzung zur Nachprüfung vom 22.12.2026: eigene Abfragen im Wortlaut

Gehört zu `Nachpruefung_0205_FT2-1_FT2-4_2026-12-22.md` (unveränderte Anlage). Dort stehen die Ergebnisse; hier steht der
Wortlaut der dort als „eigene Abfrage“ oder „ergänzt“ bezeichneten Abfragen, damit sie sich wiederholen lassen.
Nur Dokumentation: Eine erneute Ausführung in der Produktion braucht eine eigene Freigabe von Stephan.

Jede Abfrage lief am 22.12.2026 einzeln zwischen `BEGIN TRANSACTION READ ONLY;` und `ROLLBACK;` als Rolle `postgres`.

## Abfragen der Prüfskripte

| Skript | Ausgeführt | Nicht ausgeführt, stattdessen |
| --- | --- | --- |
| `docs/sql/l1-gruendung/0205_zustand.sql` | vollständig | – |
| `docs/sql/l1-gruendung/LESEPRUEFUNG_gruendungswege.sql` | Abfrage 3 | 1, 2, 4, 5, 6: nicht beauftragt, kein Ersatz |
| `docs/sql/0207/zustand.sql` | Abfrage 1, ergänzt um E6 | Stichtag je Karte: E4. Bestehende Zeilen: E7 |
| `docs/sql/0209/zustand.sql` | Abfrage 1, ergänzt um E5; Abfrage 3 als E7 | Je Karte mit Dörfern: E4 |
| `docs/sql/0212/zustand.sql` | Abfrage 1 | Käufe von Speicher 3: E10 |
| `docs/sql/0213/zustand.sql` | vollständig | – |

## Eigene Abfragen

**E1 – Nur-Lese-Rahmen und Journal**

```sql
SELECT current_user::text AS rolle, current_setting('transaction_read_only') AS nur_lesend, clock_timestamp() AS jetzt,
  (SELECT max(id) FROM drizzle.__drizzle_migrations) AS letzte_id, (SELECT count(*) FROM drizzle.__drizzle_migrations) AS eintraege;
```

`postgres`, `on`, 18:26:52 UTC, 218, 217.

**E2 – Gründungen und Käufe seit dem Lauf von 0205**

```sql
SELECT (SELECT count(*) FROM public.seeds WHERE created_at >= timestamptz '2026-12-19 15:15:00+00' AND user_id IS NOT NULL) AS gruendungen_seit_lauf,
  (SELECT max(created_at) FROM public.seeds WHERE created_at <= now() AND user_id IS NOT NULL) AS letzte_gruendung,
  (SELECT count(*) FROM public.purchases WHERE created_at >= timestamptz '2026-12-19 15:15:00+00') AS kaeufe_seit_lauf,
  (SELECT max(created_at) FROM public.purchases WHERE created_at <= now()) AS letzter_kauf,
  (SELECT count(*) FROM public.founding_certs) AS offene_zertifikate,
  (SELECT count(*) FROM public.founding_certs WHERE issued_at < now() - interval '1 hour') AS aelter_als_eine_stunde;
```

7, 17:20:17 UTC, 219, 18:24:38 UTC, 0, 0.

**E3 – Genauigkeit der Gründungszeit**

```sql
SELECT count(*) AS gruendungen, count(*) FILTER (WHERE created_at = date_trunc('milliseconds', created_at)) AS mit_serverzeit_ms,
  count(*) FILTER (WHERE EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = s.user_id AND ur.role = 'admin')) AS von_admins,
  count(DISTINCT realm) AS karten
FROM public.seeds s WHERE s.created_at >= timestamptz '2026-12-19 15:15:00+00' AND s.user_id IS NOT NULL;
```

7, 7, 0, 3.

**E4 – `ft2_1_since` auf allen Karten**

```sql
WITH k AS (SELECT DISTINCT m[1] AS karte FROM pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([^'']+)''', 'g') m
    WHERE c.conrelid = 'public.seeds'::regclass AND c.conname = 'seeds_realm_check'
  UNION SELECT DISTINCT realm FROM public.seeds UNION SELECT '' UNION SELECT NULL)
SELECT coalesce(nullif(k.karte, ''), CASE WHEN k.karte IS NULL THEN '(NULL)' ELSE '(leer)' END) AS karte,
  (SELECT count(*) FROM public.seeds s WHERE s.realm = k.karte AND s.user_id IS NOT NULL) AS doerfer,
  public.ft2_1_since(k.karte) AS ft2_1_since, coalesce(now() >= public.ft2_1_since(k.karte), false) AS ft2_1_gilt
FROM k ORDER BY 1;
```

`2026-12-21 00:00:00+00` und `true` für asia, asia-2, europe, europe-2, europe-3, europe-4, europe-5, lab, us-east, us-east-2,
us-west, us-west-2. NULL und `false` für die leere Kennung und für NULL.

**E5 – Rechte an `ft2_1_since`**: zusätzliche Spalten zu Abfrage 1 aus `docs/sql/0209/zustand.sql`

```sql
pg_get_userbyid(p.proowner)::text AS eigentuemer, p.prosecdef AS definer, p.provolatile::text AS vol, array_to_string(p.proconfig, ',') AS konfig,
p.proacl::text AS acl, (SELECT count(*) FROM pg_proc x WHERE x.pronamespace = 'public'::regnamespace AND x.proname = 'ft2_1_since') AS anzahl
```

`postgres`, false, `s`, `search_path=public`, `{postgres=X/postgres,service_role=X/postgres}`, 1. Zeitpunkt 18:27:41 UTC.

**E6 – Wächterfunktionen und ihre Trigger**: zusätzliche Spalten zu Abfrage 1 aus `docs/sql/0207/zustand.sql`

```sql
(SELECT string_agg(p.proname || ' ' || md5(p.prosrc) || ' definer=' || p.prosecdef || ' ' || coalesce(array_to_string(p.proconfig, ','), '-') || ' '
   || pg_get_userbyid(p.proowner) || ' acl=' || coalesce(p.proacl::text, '-'), E'\n' ORDER BY p.proname)
   FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('purchase_guard', 'quest_guard', 'princely_task_met')) AS waechter,
(SELECT string_agg(t.tgrelid::regclass || '.' || t.tgname || ' ' || t.tgenabled::text, ', ' ORDER BY 1) FROM pg_trigger t
  WHERE NOT t.tgisinternal AND t.tgfoid IN ('public.purchase_guard()'::regprocedure, 'public.quest_guard()'::regprocedure)) AS trigger_
```

Prüfsummen im Abschnitt „Rumpfvergleich“. Alle drei SECURITY DEFINER, `search_path=public`, Eigentümer `postgres`. Trigger
`purchases.purchase_guard O`, `quest_claims.quest_guard O`.

**E7 – Titel und Herbergsstufen vor und seit dem Stichtag** (Abfrage 3 aus `docs/sql/0209/zustand.sql`, ergänzt um `herberge` und die Summe)

```sql
SELECT item, count(*) FILTER (WHERE created_at <  timestamptz '2026-12-21 00:00:00+00') AS vor_t,
  count(*) FILTER (WHERE created_at >= timestamptz '2026-12-21 00:00:00+00') AS ab_t,
  count(*) FILTER (WHERE created_at >= timestamptz '2026-12-21 00:00:00+00' AND cost <> 0 AND item LIKE 'title%') AS titel_ab_t_mit_kosten,
  sum(cost) AS kosten
FROM public.purchases WHERE item IN ('title1','title2','title3','herberge','herberge2','herberge3') GROUP BY item ORDER BY item;
```

`herberge` 129 / 3 / 0 / 55.923 Mark, `herberge2` 61 / 0 / 0 / 32.244 Mark. Keine Zeilen für `title1` bis `title3` und `herberge3`.

**E8 – `ft2_4_since` auf allen Karten**: wie E4 mit `public.ft2_4_since`, ohne die Spalte `doerfer`

`2026-12-22 00:00:00+00` und `true` für dieselben zwölf Karten. NULL und `false` für die leere Kennung und für NULL.

**E9 – `ft2_4_since` und `resource_cap`**

```sql
SELECT p.oid::regprocedure::text AS funktion, md5(p.prosrc) AS rumpf_md5, p.prosecdef AS definer, p.provolatile::text AS vol,
  array_to_string(p.proconfig, ',') AS konfig, pg_get_userbyid(p.proowner)::text AS eigentuemer, p.proacl::text AS acl,
  (SELECT count(*) FROM pg_proc x WHERE x.pronamespace = p.pronamespace AND x.proname = p.proname) AS fassungen, p.prosrc AS rumpf
FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace AND p.proname IN ('ft2_4_since', 'resource_cap') ORDER BY 1;
```

Je eine Fassung, `STABLE`, kein SECURITY DEFINER, `search_path=public`, Eigentümer `postgres`. `ft2_4_since` ausführbar für
`postgres`, `anon`, `authenticated`, `service_role`; `resource_cap` dazu für PUBLIC.

**E10 – Käufe der Speicherstufen**

```sql
SELECT i.item, count(p.id) AS kaeufe, count(DISTINCT p.seed_id) AS doerfer,
  count(p.id) FILTER (WHERE p.created_at >= timestamptz '2026-12-22 00:00:00+00') AS ab_t,
  count(p.id) FILTER (WHERE p.created_at < timestamptz '2026-12-22 00:00:00+00') AS vor_t
FROM (VALUES ('granary'), ('granary2'), ('granary3')) i(item) LEFT JOIN public.purchases p ON p.item = i.item GROUP BY 1 ORDER BY 1;
```

`granary` 142 (1 seit dem Stichtag), `granary2` 68 (2 seit dem Stichtag), `granary3` 0.

**E11 – Speichergrenze je Ausbaustand**

```sql
WITH d AS (SELECT s.id, EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = s.id AND p.item = 'granary') AS g1,
    EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = s.id AND p.item = 'granary2') AS g2,
    EXISTS (SELECT 1 FROM public.purchases p WHERE p.seed_id = s.id AND p.item = 'granary3') AS g3
  FROM public.seeds s WHERE s.user_id IS NOT NULL)
SELECT g1 AS speicher1, g2 AS speicher2, g3 AS speicher3, count(*) AS doerfer,
  min(public.resource_cap(id, 'wood', now())) AS holz_min, max(public.resource_cap(id, 'wood', now())) AS holz_max,
  min(public.resource_cap(id, 'stone', now())) AS stein_min, max(public.resource_cap(id, 'stone', now())) AS stein_max
FROM d GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;
```

| Speicher 1 | Speicher 2 | Speicher 3 | Dörfer | Holz | Stein |
| --- | --- | --- | ---: | --- | --- |
| nein | nein | nein | 129 | 100–300 | 100 |
| ja | nein | nein | 74 | 250–450 | 250 |
| ja | ja | nein | 68 | 600 | 400 |

**E12 – Integrität**

```sql
SELECT count(*) AS pruefungen, sum(fehler) AS fehler, clock_timestamp() AS jetzt FROM public.economy_integrity_check();
```

26, 0, 18:28:19 UTC.

## Rumpfvergleich mit dem Repository

`md5(prosrc)` in der Produktion und in einer lokalen PostgreSQL-17-Datenbank, aufgebaut aus den Migrationen bis 0214. Alle Werte sind gleich.

| Funktion | `md5(prosrc)` |
| --- | --- |
| `founding_world_touch` | `292381c7d2be1e8bddd833cf6b1ff128` |
| `seed_founding_cert` | `1e65d8524ed5bf1c2b66eea0c86da603` |
| `seed_owner_guard` | `24ba0d3b3e24f72a4ba9d67d348410cc` |
| `realm_full_guard` | `7368e8dc23a9d142879aa2d46f45bc27` |
| `purchase_guard` | `b881509d785080a8fe7fac9a8e130171` |
| `quest_guard` | `6fede50e0a8a99586b629c8cec6fa8b3` |
| `princely_task_met` | `44b5f68ceac4d80bcdb2425760b45252` |
| `ft2_4_since` | `c6e954102ba05a3b999f3cd78e84ea79` |
| `resource_cap` | `2aafe8b68dc3928de125375cfa9d2d6b` |

`ft2_1_since` wurde über den Wortlaut des Rumpfs geprüft (Abfrage 1 aus `docs/sql/0209/zustand.sql`). `economy_input_immutable` und
`economy_input_no_truncate` stimmen mit den Rümpfen in der Datei der Migration 0195 überein.
