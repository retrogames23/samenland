# Messlauf Renderer-Speicher (K1, K2)

Lokale Simulation, kein Teil der CI, kein Zugriff auf Produktion. Ergebnisse und Einordnung:
`docs/renderer-speicher-k1-k2.md`.

## Ablauf

```sh
node scripts/perf/renderer-speicher/stub.mjs &            # Datenersatz auf 127.0.0.1:54321
NODE_OPTIONS="--require $PWD/scripts/perf/renderer-speicher/fakedate.cjs" \
VITE_SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_URL=http://127.0.0.1:54321 \
VITE_SUPABASE_PUBLISHABLE_KEY=stubkey SUPABASE_PUBLISHABLE_KEY=stubkey \
npx vite dev --port 8080 --host 127.0.0.1 &               # Spiel mit fester Serverzeit (Winter, Nacht)
node scripts/perf/renderer-speicher/messlauf.mjs name     # voller Lauf, Ergebnis als JSON auf der Standardausgabe
```

| Aufruf | Inhalt |
| --- | --- |
| `messlauf.mjs name` | Kamerafahrt über 16 Dörfer (Zoom 2,6, je 9 s), Rückkehr zum ersten Dorf, Bildvergleich bei eingefrorener Uhr |
| `messlauf.mjs name 128` | dasselbe mit `?outbudget=128` |
| `messlauf.mjs name "" pix` | nur der Bildvergleich |
| `messlauf.mjs name 4000 vis` | sichtbare Menge bei Zoom 1,65 (Budget so groß, dass nichts verdrängt wird) |
| `messlauf.mjs name 96 diag` | Größe aller erfassten Zwischenspeicher vor und nach der Fahrt |

Emulation: 390 × 710 CSS-Pixel, DPR 2, Touch. `seeds.json` enthält 59 künstliche Dörfer ohne Käufe (`gen.ts` erzeugt
sie neu). Bilder des Vergleichs landen in `$OUT` (Vorgabe: Temp-Ordner).

## Was man wissen muss

- **Nach jeder Codeänderung den Entwicklungsserver neu starten.** Wo die Dateiüberwachung nicht greift, liefert er
  sonst den alten Stand; ein Lauf misst dann nicht, was auf der Platte steht. Prüfen:
  `curl -s localhost:8080/src/game/render.ts | grep -c OUT_BUDGET`.
- **Die Zählung ist gerechnet** (Breite × Höhe × 4 je lebender Canvas und Bitmap), kein gemessener Prozess- oder
  Grafikspeicher. Dekodierte Bilder zählt sie nicht.
- **Kein echtes Gerät.** Chrome ohne Grafikkarte; Zeiten sind nicht übertragbar.
- **Bildvergleich:** `performance.now` und `Date.now` werden festgehalten und die Spieluhr auf einen festen Augenblick
  gesetzt; verglichen werden PNG-Abzüge der Zeichenfläche (SHA-256). `A`/`A2`: zweimal dasselbe Bild (Prüfung, dass
  der Abzug überhaupt reproduzierbar ist), `B`: 120 ms nach der Rückkehr, `C`: nach dem Ende aller Backvorgänge.
