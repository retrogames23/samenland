# Kaltstart-Messung (K3)

Misst, was ein erster Seitenbesuch lädt: jeden Request mit Art, Status und übertragenen Bytes, dazu jedes Bild, das
das Spiel tatsächlich zeichnet. Bericht zum ersten Einsatz: `docs/k3-ungenutzte-assets.md`. Nicht Teil der CI.

## Aufbau

```sh
# 1. Datenersatz (59 künstliche Dörfer, kein Kontakt zur Produktion)
node scripts/perf/renderer-speicher/stub.mjs &

# 2. Production-Build mit Node-Server und der Adresse des Datenersatzes
NITRO_PRESET=node-server VITE_SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_URL=http://127.0.0.1:54321 \
  VITE_SUPABASE_PUBLISHABLE_KEY=stubkey SUPABASE_PUBLISHABLE_KEY=stubkey npm run build

# 3. Ausliefern; FAKE_T legt Jahres- und Tageszeit fest
FAKE_T=2027-07-15T10:30:00Z NODE_OPTIONS="--require $PWD/scripts/perf/kaltstart/fakedate.cjs" \
  PORT=3000 HOST=127.0.0.1 node "$PWD/.output/server/index.mjs" &

# 4. Messen
node scripts/perf/kaltstart/messlauf.mjs kalt                 # Kaltstart, Telefonprofil
PERF=1 node scripts/perf/kaltstart/messlauf.mjs sommer-tag    # mit 16 Dörfern, sieben Zoomstufen, Wildnis, Küste
NET=4g node scripts/perf/kaltstart/messlauf.mjs gedrosselt    # 9 Mbit/s, 170 ms
```

## Was man wissen muss

- **Vor jedem Lauf prüfen, welcher Build antwortet.** Ein alter Serverprozess, der den Port hält, liefert weiter den
  alten Stand oder die alte Zeit; der neue Start scheitert dann still. Den Server über seinen vollen Pfad starten und
  beenden und danach prüfen, etwa mit `curl -s localhost:3000 | grep -o 'routes-[^"]*\.js'`. Am 15.12.2026 sind auf
  diese Weise zwei Messreihen unbrauchbar geworden und mussten wiederholt werden.
- **Fremdadressen sind gesperrt** (Google Fonts, Stripe). Ihre Requests erscheinen als fehlgeschlagen und als
  Konsolenmeldung; das kommt vom Messaufbau. Die Echtzeit-Verbindung zum Datenersatz scheitert ebenfalls.
- **Lokal heißt:** HTTP/1.1, JavaScript und CSS unkomprimiert, keine echte Latenz. Mengen sind übertragbar, Zeiten
  nicht.
- **Gezeichnete Bilder schwanken leicht von Lauf zu Lauf** (Tiere, Felder im Bild). Zum Vergleich zweier Stände
  taugen Anzahl und Vereinigung über mehrere Läufe, nicht die Gleichheit eines einzelnen Laufs.
- `data:`-Adressen (ins JavaScript eingebettete Kleinbilder) stehen im Mitschnitt, sind aber keine Netz-Requests.
