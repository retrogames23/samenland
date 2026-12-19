-- AP3-15/AP3-16 (D), Release L1 (Migration 0205): lesende Prüfung der Wege, auf denen in der Produktion ein Dorf entstehen
-- oder seine Lage ändern kann. NICHT gesendet. Schritt 1 der Ausführungsanleitung in docs/l1-gruendungsschutz.md: vor der
-- Migration (Voraussetzungen) und – Abfrage 3 – noch einmal danach.
-- Nur mit Stephans gesonderter Freigabe über Lovable ausführen. Nur SELECT, keine Schreibzugriffe, keine Namen,
-- keine Nutzer-Ids, kein Abfragetext mit Werten. Ausführen in EINER Transaktion: BEGIN READ ONLY; … ; ROLLBACK;
-- Jede Abfrage als Tabelle zurückmelden. Bei einem Fehler nur den Fehler melden, nichts reparieren, keine Ersatzabfrage.
-- Fassung 2 (AP3-16): Abfragen 1, 3, 4 und 5 geschärft, 6a/6b neu. Fassung 3 (18.12.2026): 1 zusätzlich mit dem Recht,
-- die Lage eines Dorfs zu ändern; 3 zusätzlich mit Regeln (RULE) auf seeds; 4 zusätzlich mit Funktionen, die seeds ändern.
-- Was jede Abfrage belegt und was nicht, steht darüber. Erwartet vor 0205 (Stand Repository bis 0204):
--   1  INSERT nur authenticated (und Rollen mit RLS-Umgehung/Superuser: service_role, postgres, …); 'seeds: rls an=true'.
--      darf_lage_aendern kann für anon/authenticated true sein (Standardrecht von Supabase auf Tabellen aus 0000); dann
--      müssen 2 (keine UPDATE-Richtlinie, also verweigert RLS jedes Update eines Clients) und 3 (economy_input_immutable
--      an: realm/x/y/created_at/user_id für jede Rolle unveränderlich, 0195) beide zutreffen
--   2  genau eine INSERT-Richtlinie für authenticated mit (auth.uid() = user_id), dazu die SELECT-Richtlinie; keine
--      UPDATE- oder ALL-Richtlinie
--   3  economy_input_immutable, economy_input_no_truncate, seed_owner_guard, seeds_realm_full; keine Regel
--   4  keine Zeile mit fuegt_ein = true; aendert_seeds bei Funktionen, die ein Client ausführen kann, nur mit Spalten außerhalb von realm/x/y/created_at/user_id
--      (etwa rename_seed: Name; die Lage schützt zusätzlich der Wächter economy_input_immutable aus 0195); dynamisch = true einzeln ansehen
-- Nach 0205 zusätzlich in 3: founding_world_touch (BEFORE DELETE) und seeds_founding_cert.

-- 1) Wer darf in public.seeds einfügen oder die Lage eines Dorfs ändern? Belegt: Tabellenrecht je Rolle (eigenes, über
--    PUBLIC, über Mitgliedschaft mit INHERIT), Spaltenrecht UPDATE auf realm/x/y/created_at/user_id, Umgehung von RLS,
--    Superuser; dazu, ob RLS auf seeds an und erzwungen ist (Zeile 'seeds'). Belegt nicht: ob eine Rolle benutzt wird.
SELECT r.rolname AS rolle, has_table_privilege(r.oid, 'public.seeds', 'INSERT') AS darf_insert,
       (has_column_privilege(r.oid, 'public.seeds', 'realm', 'UPDATE') OR has_column_privilege(r.oid, 'public.seeds', 'x', 'UPDATE')
        OR has_column_privilege(r.oid, 'public.seeds', 'y', 'UPDATE') OR has_column_privilege(r.oid, 'public.seeds', 'created_at', 'UPDATE')
        OR has_column_privilege(r.oid, 'public.seeds', 'user_id', 'UPDATE')) AS darf_lage_aendern,
       r.rolbypassrls AS umgeht_rls, r.rolsuper AS superuser, r.rolcanlogin AS anmeldbar
  FROM pg_roles r WHERE r.rolname NOT LIKE 'pg\_%'
UNION ALL
SELECT 'seeds: rls an=' || c.relrowsecurity || ', erzwungen=' || c.relforcerowsecurity, NULL, NULL, NULL, NULL, NULL
  FROM pg_class c WHERE c.oid = 'public.seeds'::regclass
ORDER BY 1;

-- 2) Richtlinien auf public.seeds. Belegt: welche Rolle unter welcher Bedingung einfügen darf (erwartet: nur
--    authenticated, auth.uid() = user_id).
SELECT polname, polcmd, polpermissive, polroles::regrole[]::text AS rollen,
       pg_get_expr(polqual, polrelid) AS using_, pg_get_expr(polwithcheck, polrelid) AS with_check
  FROM pg_policy WHERE polrelid = 'public.seeds'::regclass ORDER BY 1;

-- 3) Trigger und Regeln auf public.seeds mit Schalter, Funktion und Prüfsumme des Rumpfs. Belegt: ob seed_owner_guard
--    (0133: created_at = now() außer für Admins), realm_full_guard und – nach der Migration – seeds_founding_cert so laufen
--    wie im Repository, und dass keine Regel (RULE) einen Insert umleitet. Vergleichswerte: md5 der Rümpfe aus dem
--    Repository (seed_founding_cert: 1e65d8524ed5bf1c2b66eea0c86da603, founding_world_touch: 292381c7d2be1e8bddd833cf6b1ff128).
SELECT t.tgname::text AS tgname, t.tgenabled::text AS tgenabled, t.tgtype, t.tgfoid::regprocedure::text AS funktion, md5(p.prosrc) AS rumpf_md5, p.prosecdef AS security_definer
  FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
 WHERE t.tgrelid = 'public.seeds'::regclass AND NOT t.tgisinternal
UNION ALL
SELECT 'regel: ' || r.rulename, r.ev_enabled::text, NULL, NULL, md5(pg_get_ruledef(r.oid)), NULL
  FROM pg_rewrite r WHERE r.ev_class = 'public.seeds'::regclass AND r.rulename <> '_RETURN'
 ORDER BY 1;

-- 4) Funktionen in ALLEN Schemata außer den Systemschemata, deren Rumpf in seeds einfügt, seeds ändert oder COPY/
--    dynamisches SQL enthält und seeds nennt (aendert_seeds: eine Spalte von seeds; welche, zeigt der Rumpf im Repository). Belegt: Datenbankwege, auf denen ein Dorf entstehen kann, mit Ausführungsrechten.
--    Belegt nicht: dynamisch zusammengesetzte Tabellennamen ohne das Wort seeds (Spalte dynamisch = Rest-Unsicherheit).
SELECT n.nspname AS schema, p.oid::regprocedure::text AS funktion, p.prosecdef AS security_definer, l.lanname AS sprache,
       p.prosrc ~* 'insert\s+into\s+("?public"?\s*\.\s*)?"?seeds"?\M' AS fuegt_ein,
       p.prosrc ~* 'update\s+("?public"?\s*\.\s*)?"?seeds"?\M' AS aendert_seeds,
       p.prosrc ~* '\mexecute\M' AS dynamisch,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace JOIN pg_language l ON l.oid = p.prolang
 WHERE n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg\_%'
   AND p.prosrc ~* '\mseeds\M' AND (p.prosrc ~* 'insert\s+into' OR p.prosrc ~* '\mcopy\M' OR p.prosrc ~* '\mexecute\M' OR p.prosrc ~* '\mupdate\M')
 ORDER BY 1, 2;

-- 5) Dörfer je Karte nach Art (ohne Namen und Ids). Belegt: Musterdörfer ohne Besitzer, Dörfer von Admins, und Dörfer,
--    deren Gründungszeit VOR der Registrierung ihres Besitzers liegt – das ist über die Spieloberfläche seit 0133 nur
--    für Admins möglich und sonst ein Hinweis auf einen Wartungs- oder Dienstweg. Belegt nicht, auf welchem Weg ein
--    einzelnes Dorf entstand (es gibt kein Protokoll). Liest auth.users nur für den Zeitvergleich.
SELECT s.realm,
       count(*) FILTER (WHERE s.user_id IS NULL) AS ohne_besitzer,
       count(*) FILTER (WHERE s.user_id IS NOT NULL) AS mit_besitzer,
       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = s.user_id AND ur.role = 'admin')) AS besitzer_admin,
       count(*) FILTER (WHERE s.created_at < u.created_at) AS gegruendet_vor_registrierung
  FROM public.seeds s LEFT JOIN auth.users u ON u.id = s.user_id
 GROUP BY 1 ORDER BY 1;

-- 6a) Ist pg_stat_statements eingerichtet? Nur wenn hier eine Zeile kommt, 6b ausführen.
SELECT e.extname, e.extversion, n.nspname AS schema FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace
 WHERE e.extname = 'pg_stat_statements';

-- 6b) Welche Rollen haben seit dem letzten Zurücksetzen der Statistik in seeds eingefügt, wie oft? Ohne Abfragetext.
--     Belegt: die tatsächlich benutzten Wege (authenticated = Spieloberfläche, service_role = Dienstschlüssel, postgres =
--     Migration/SQL-Editor). Belegt nicht: Einfügungen vor dem Zurücksetzen und solche, die aus Funktionen heraus laufen
--     (die zählt die Statistik dort unter der aufrufenden Abfrage, siehe 4).
SELECT r.rolname AS rolle, sum(s.calls) AS aufrufe, sum(s.rows) AS zeilen,
       (SELECT min(stats_reset) FROM extensions.pg_stat_statements_info) AS statistik_seit
  FROM extensions.pg_stat_statements s JOIN pg_roles r ON r.oid = s.userid
 WHERE s.query ~* 'insert\s+into\s+("?public"?\s*\.\s*)?"?seeds"?\M'
 GROUP BY 1 ORDER BY 1;
