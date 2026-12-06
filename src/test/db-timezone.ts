// Database tests run in UTC — whatever the time zone of the database server or of the developer's machine is.
// Production runs in UTC as well. Some SQL of the game is calendar arithmetic in the SESSION time zone
// (timestamptz + interval 'N days'), so a test database in another zone gives other results around a clock change
// (docs/zeitzone-datenbanktests.md). Two places apply it, both central:
//   - src/test/setup.ts gives the address in BUILD_MAIL_TEST_PG the session parameter TimeZone=UTC before any test
//     file reads it; every connection a test derives from that address (other database name, same query) inherits it.
//   - buildFullSchema (src/lib/full-schema.testkit.ts) stores the zone in each database it creates, for connections made
//     without that address.
// A test that needs another zone says so explicitly: withSessionTimeZone(url, "Europe/Berlin").

/** The address with the session time zone `zone`; an address that already names one keeps it unless `force`. */
export function withSessionTimeZone(url: string, zone: string, force = true): string {
  const u = new globalThis.URL(url);
  const inOptions = /(^|\s)-c\s*TimeZone\s*=/i.test(u.searchParams.get("options") ?? "");
  if ((u.searchParams.has("TimeZone") || inOptions) && !force) return url;
  if (inOptions) u.searchParams.delete("options");
  u.searchParams.set("TimeZone", zone);
  return u.toString();
}

/** The address every database test uses: UTC sessions, unless the caller has chosen a zone itself (e.g. to run the whole
 *  suite in another zone on purpose). */
export function withUtcSession(url: string | undefined): string | undefined {
  if (!url) return url;
  try {
    return withSessionTimeZone(url, "UTC", false);
  } catch {
    return url;
  }
}
