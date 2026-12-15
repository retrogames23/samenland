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
| `messlauf.mjs name "" flat` | Kachel-Entscheidungen der Bodenkacheln an festen Haltepunkten bei eingefrorener Uhr; mit `DEVICE=desktop` als Desktop (1440 × 900, Maus) |
| `messlauf.mjs name "" realm` | Kartenwechsel: Zustand davor, unmittelbar danach und nach verspätet zugestellten Bitmaps |
| `vergleich.mjs vorher.json nachher.json` | vergleicht zwei `flat`-Läufe Haltepunkt für Haltepunkt; Rückgabewert 1 bei einer Abweichung |

Emulation: 390 × 710 CSS-Pixel, DPR 2, Touch. `seeds.json` enthält 59 künstliche Dörfer ohne Käufe (`gen.ts` erzeugt
sie neu). Bilder des Vergleichs landen in `$OUT` (Vorgabe: Temp-Ordner).

## Vergleich mit dem Stand vor K2

Der Stand vor K2 ist der Commit „Messung: Zwischenspeicher der Dorfumgebung in der Sonde ausweisen“. Ihm fehlt der
Messpunkt `__flatKeys`; `baseline-flatkeys.patch` ergänzt ihn dort (zwei Zeilen, nur für den Messmodus):

```sh
git worktree add /tmp/vor-k2 2bb0d88 && git -C /tmp/vor-k2 apply "$PWD/scripts/perf/renderer-speicher/baseline-flatkeys.patch"
```

Den Entwicklungsserver dann aus dieser Arbeitskopie starten, `flat` laufen lassen und mit dem Lauf des aktuellen Stands
vergleichen.

## Was man wissen muss

- **Nach jeder Codeänderung den Entwicklungsserver neu starten.** Wo die Dateiüberwachung nicht greift, liefert er
  sonst den alten Stand; ein Lauf misst dann nicht, was auf der Platte steht. Prüfen:
  `curl -s localhost:8080/src/game/render.ts | grep -c OUT_BUDGET`.
- **Eine Fehlermeldung je Seitenaufruf ist erwartet:** Der Server rendert mit der festen Zeit, der Browser beginnt mit
  der echten; React meldet deshalb einmal abweichenden Text und baut den Baum neu. Das kommt vom Messaufbau.
- **Die Zählung ist gerechnet** (Breite × Höhe × 4 je lebender Canvas und Bitmap), kein gemessener Prozess- oder
  Grafikspeicher. Dekodierte Bilder zählt sie nicht.
- **Kein echtes Gerät.** Chrome ohne Grafikkarte; Zeiten sind nicht übertragbar.
- **Bildvergleich:** `performance.now` und `Date.now` werden festgehalten und die Spieluhr auf einen festen Augenblick
  gesetzt; verglichen werden PNG-Abzüge der Zeichenfläche (SHA-256). `A`/`A2`: zweimal dasselbe Bild (Prüfung, dass
  der Abzug überhaupt reproduzierbar ist), `B`: 120 ms nach der Rückkehr, `C`: nach dem Ende aller Backvorgänge.

## Grundkacheln (`chunkCache`)

`grundkacheln.mjs <name> <modus>` misst den Zwischenspeicher der Grundkacheln (Bericht:
`docs/renderer-speicher-grundkacheln.md`). Stub und Entwicklungsserver wie oben.

| Modus | Inhalt |
| --- | --- |
| `ride` | 16 Dörfer in Sprüngen, Rückkehr, 30 s Ruhe |
| `pendel` | eigenes Dorf ↔ acht Nachbarn gleitend, zwei Runden |
| `fast`, `long` | gleitende Fahrt über 16 bzw. alle 59 Dörfer |
| `zoom` | Zoomwechsel an einem Ort |
| `wide` | sichtbare Kacheln je Zoomstufe |
| `wide046` | Zoom 0,46 über `WAIT` Millisekunden: wird die Ansicht fertig? (für `DEVICE=big`) |
| `season` | Jahreszeitenwechsel bei eingefrorener Uhr (Winter, Sommer, nächster Winter) |
| `realm` | Kartenwechsel: Einträge und lebende Canvas-Puffer davor und danach |
| `pix` | Bildvergleich an sieben Haltepunkten |
| `refuse` | Notfallpfad: `REFUSE` Kachel-Canvases werden verweigert (`REFUSE=0` als Kontrolllauf), `SHIFT` Felder Sprung |

`DEVICE=phone` (Vorgabe), `desktop` (1440 × 900, DPR 2) oder `big` (2560 × 1440, DPR 1). `GQ="groundbudget=64"` hängt
Adressparameter an. `QN` ist die Zahl der halben Sekunden ohne Backvorgang, nach der ein Zustand als ruhend gilt
(Vorgabe 4; auf dem Desktop-Profil 14 verwenden, dort dauert ein Bild länger). Ein Stand ohne `__groundState`
(vor dem Bytebudget) liefert nur Einträge, MB und Abzüge.

Der Abzug bei Zoom 0,5 auf dem Desktop-Profil ist nicht wiederholbar, auch nicht zwischen zwei Läufen desselben
Stands; er taugt nicht als Vergleich.
