// Datenersatz für Messläufe: antwortet statt der Datenbank auf 127.0.0.1:54321. Liefert die Dörfer aus seeds.json,
// alle übrigen Tabellen leer. Nur lesend, nur lokal.
import http from "node:http";
import fs from "node:fs";
const seeds = JSON.parse(fs.readFileSync(new URL("./seeds.json", import.meta.url), "utf8"));
const log = [];
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "*",
  "access-control-expose-headers": "*",
};
http
  .createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    let body = 0;
    req.on("data", (c) => (body += c.length));
    req.on("end", () => {
      if (u.pathname === "/__log") {
        res.writeHead(200, cors);
        return res.end(JSON.stringify(log));
      }
      if (u.pathname === "/__reset") {
        log.length = 0;
        res.writeHead(200, cors);
        return res.end("ok");
      }
      if (req.method === "OPTIONS") {
        res.writeHead(204, cors);
        return res.end();
      }
      let out = "[]",
        st = 200;
      if (u.pathname === "/rest/v1/seeds") {
        const q = u.searchParams;
        let rows = seeds;
        if (q.get("or") || q.get("user_id") || (q.get("id") ?? "").startsWith("gt.")) rows = [];
        else if (q.get("realm")?.startsWith("eq."))
          rows = seeds.filter((s) => s.realm === q.get("realm").slice(3));
        const sel = q.get("select");
        if (sel && sel !== "*") {
          const cols = sel.split(",").map((c) => c.trim());
          rows = rows.map((r) => Object.fromEntries(cols.map((c) => [c, r[c]])));
        }
        out = JSON.stringify(rows);
      } else if (u.pathname.startsWith("/rest/v1/rpc/")) out = "null";
      else if (u.pathname.startsWith("/auth/")) {
        st = 400;
        out = "{}";
      }
      log.push({
        t: Date.now(),
        m: req.method,
        p: u.pathname,
        q: u.search.length,
        up: body,
        down: out.length,
      });
      res.writeHead(st, { ...cors, "content-type": "application/json", "content-range": "0-0/*" });
      res.end(out);
    });
  })
  .on("upgrade", (req, sock) => {
    log.push({
      t: Date.now(),
      m: "WS",
      p: new URL(req.url, "http://x").pathname,
      q: 0,
      up: 0,
      down: 0,
    });
    sock.destroy();
  })
  .listen(54321, "127.0.0.1", () => console.log("stub up"));
