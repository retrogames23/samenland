-- AP3-15/AP3-16 (D): lesende Prüfung der Wege, auf denen in der Produktion ein Dorf entstehen kann. ENTWURF – NICHT gesendet.
-- Nur mit Stephans gesonderter Freigabe über Lovable ausführen. Nur SELECT, keine Schreibzugriffe, keine Namen,
-- keine Nutzer-Ids, kein Abfragetext mit Werten. Ausführen in EINER Transaktion: BEGIN READ ONLY; … ; ROLLBACK;
-- Jede Abfrage als Tabelle zurückmelden. Bei einem Fehler nur den Fehler melden, nichts reparieren, keine Ersatzabfrage.
-- Fassung 2 (AP3-16): Abfragen 1, 3, 4 und 5 geschärft, 6a/6b neu. Was jede Abfrage belegt und was nicht, steht darüber.

-- 1) Wer darf in public.seeds einfügen? Belegt: Tabellenrecht je Rolle (eigenes, über PUBLIC, über Mitgliedschaft mit
--    INHERIT), Umgehung von RLS, Superuser; dazu, ob RLS auf seeds an und erzwungen ist (Zeile 'seeds').
--    Belegt nicht: ob eine Rolle tatsächlich benutzt wird.
SELECT r.rolname AS rolle, has_table_privilege(r.oid, 'public.seeds', 'INSERT') AS darf_insert,
       r.rolbypassrls AS umgeht_rls, r.rolsuper AS superuser, r.rolcanlogin AS anmeldbar
  FROM pg_roles r WHERE r.rolname NOT LIKE 'pg\_%'
UNION ALL
SELECT 'seeds: rls an=' || c.relrowsecurity || ', erzwungen=' || c.relforcerowsecurity, NULL, NULL, NULL, NULL
  FROM pg_class c WHERE c.oid = 'public.seeds'::regclass
ORDER BY 1;

-- 2) Richtlinien auf public.seeds. Belegt: welche Rolle unter welcher Bedingung einfügen darf (erwartet: nur
--    authenticated, auth.uid() = user_id).
SELECT polname, polcmd, polpermissive, polroles::regrole[]::text AS rollen,
       pg_get_expr(polqual, polrelid) AS using_, pg_get_expr(polwithcheck, polrelid) AS with_check
  FROM pg_policy WHERE polrelid = 'public.seeds'::regclass ORDER BY 1;

-- 3) Trigger auf public.seeds mit Schalter, Funktion und Prüfsumme des Rumpfs. Belegt: ob seed_owner_guard (0133:
--    created_at = now() außer für Admins), realm_full_guard und – nach der Migration – seeds_founding_cert so laufen wie im
--    Repository. Vergleichswerte: md5 der Rümpfe aus dem Repository.
SELECT t.tgname, t.tgenabled, t.tgtype, t.tgfoid::regprocedure::text AS funktion, md5(p.prosrc) AS rumpf_md5, p.prosecdef AS security_definer
  FROM pg_trigger t JOIN pg_proc p ON p.oid = t.tgfoid
 WHERE t.tgrelid = 'public.seeds'::regclass AND NOT t.tgisinternal ORDER BY 1;

-- 4) Funktionen in ALLEN Schemata außer den Systemschemata, deren Rumpf in seeds einfügt oder COPY/dynamisches SQL
--    enthält und seeds nennt. Belegt: Datenbankwege, auf denen ein Dorf entstehen kann, mit Ausführungsrechten.
--    Belegt nicht: dynamisch zusammengesetzte Tabellennamen ohne das Wort seeds (Spalte dynamisch = Rest-Unsicherheit).
SELECT n.nspname AS schema, p.oid::regprocedure::text AS funktion, p.prosecdef AS security_definer, l.lanname AS sprache,
       p.prosrc ~* 'insert\s+into\s+("?public"?\s*\.\s*)?"?seeds"?\M' AS fuegt_ein,
       p.prosrc ~* '\mexecute\M' AS dynamisch,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace JOIN pg_language l ON l.oid = p.prolang
 WHERE n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg\_%'
   AND p.prosrc ~* '\mseeds\M' AND (p.prosrc ~* 'insert\s+into' OR p.prosrc ~* '\mcopy\M' OR p.prosrc ~* '\mexecute\M')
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
