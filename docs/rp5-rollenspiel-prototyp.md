# RP5 – Rollenspiel-Prototyp (isoliert, ohne Einbau)

Auftrag Stephan, 27.12.2026. Erprobt Dialogschema, dreiwertige Kontextauswertung und Erzählfortschritt als reine Module
unter `src/game/story/`. **Nicht verdrahtet:** Kein Spielmodul lädt den Prototyp, und er lädt zur Laufzeit kein
Spielmodul (`grenzen.test.ts`). Keine Migration, keine Tabelle, keine Datenbankfunktion, kein Stichtag, keine Grafik.

## 1 Aufbau

| Datei | Inhalt | darf laden |
|---|---|---|
| `known.ts` | bekannt/unbekannt als Union, `allOf`, `anyOf`, `notOf`, `holds` | – |
| `context.ts` | Momentaufnahme des Dorfs, Prüfung der Werte | Logik |
| `memory.ts` | lokale Erinnerung (ein Eintrag: Haltung zum Quacksalber) | Logik |
| `condition.ts` | Bedingungen und ihre Auswertung | Logik |
| `rules.ts`, `regeln/ritter.ts` | Regeldefinition, Übergang; Aufgaben 5 und 23 | nur Regeln |
| `store.ts`, `memory-store.ts` | Speichervertrag; Speicher im Arbeitsspeicher | nur Regeln |
| `service.ts` | Stellvertreter der späteren Serverfunktion (Variante A) | nur Regeln |
| `scene.ts`, `szenen/` | Szenentypen; Müller, Quacksalber, Aufgabe 5, Aufgabe 23 | keine Texte |
| `texte/` | Deutsch, Englisch, Textauswahl mit Rückfall | keine Szenen, keine Regeln |
| `talk.ts` | Gespräch als Zustandsfolge; nur `perform` nimmt einen Sender | Szenen, Bedingungen |
| `validate.ts` | Prüfung von Regeln und Szenen, Durchspielen aller Wege (nur Tests) | Regeln, Szenen |

## 2 Festlegungen

**Dreiwertig.** `all`: ein Falsch ergibt falsch, sonst ein Unbekannt unbekannt, sonst wahr. `any`: ein Wahr ergibt wahr,
sonst ein Unbekannt unbekannt, sonst falsch. `not`: unbekannt bleibt unbekannt. Einstieg, Variante und Antwort öffnen nur
bei bekanntem Wahr. Jeder Knoten hat einen neutralen Text ohne Bedingung (Pflichtfeld im Typ).

**Ritterschlag.** Geladen und nicht vorhanden ist bekannt falsch; noch nicht geladen ist unbekannt.

**Listen eines Ausgangs.** Alle Prüfungen beziehen sich auf den Stand vor der Aktion.

| Liste | Bedeutung | Regelprüfung |
|---|---|---|
| `requires` | Fakt liegt vor und hat genau diesen Wert | Wert muss definiert sein |
| `absent` | Fakt liegt mit keinem Wert vor | – |
| `drop` | entfernt einen Gegenstand | muss in `requires` stehen, nur Gegenstände |
| `set` | schreibt einen Fakt zum ersten Mal | muss in `absent` stehen; nichts wird überschrieben |

**Prüfreihenfolge.** Form der Anfrage → Regelversion des Clients (`reload`) → Aktion und Ausgang bekannt (`denied`) →
Besitz und Ritterschlag (`denied`, immer ohne Zeile) → `action_id` (`already`) → Version der Zeile (`reload`) → Revision und Schritt
(`stale`) → `requires`/`absent` (`denied`) → Kartentag, nur bei Aufgabenbeginn (`wait`) → schreiben (`ok`).

**Berechtigung.** Lesen und Schreiben laufen durch dieselbe Prüfung: Dorf gehört dem Nutzer, und bei `access: "knight"`
hat das Dorf den Ritterschlag. Der Nutzer kommt vom vertrauenswürdigen Aufrufer, die Zugriffsart aus der Regeldefinition;
eine Anfrage, die eines davon nennt, ist ungültig. Fehlt die Berechtigung, ergibt `load` null und `act` ein `row: null`.
Beides verrät nicht, ob es eine Zeile gibt.

**Prüfklassen.** `strong`, `medium` und `weak` gehen unverändert von `Outcome` über `Transition` in den `StoreCommand`.
Eine unbekannte Klasse meldet `checkRule`, und `resolve` lehnt die Aktion ab.

| Ausgang | Klasse | Grund |
|---|---|---|
| Auftakt 5 und 23 | `weak` | Gespräch; belegt ist nur der offene Schritt |
| Radnagel vorlegen | `strong` | Übergabe: Der Gegenstand steht in der Zeile und wird verbraucht |
| Buße oder Zeuge | `strong` | Entscheidung: Die zulässige Antwort selbst ist der Inhalt |
| Hinrich, Tideke, Abt | `weak` | Besuche; Produktentscheidung, siehe unten |

`strong` heißt beim Radnagel nicht, dass der Ritter bei Ludeke stand, und nicht, dass der Fund davor belegt wäre.

**Die drei Besuche in Aufgabe 23 sind `weak`.** Das ist eine bewusste Produktentscheidung (Stephan, 27.12.2026): Für die
Besuche bei Hinrich, Tideke und dem Abt gilt Architektur Fassung 3.

- Das Spiel bestätigt den Handlungsschritt: Er ist offen, der Baubrief liegt vor, der Besuch ist noch nicht verbucht. Die
  tatsächliche Anwesenheit am Ort kann es nicht belastbar nachweisen.
- Daraus entstehen keine wirtschaftlichen, wettbewerblichen, Rang- oder sonstigen Gameplay-Vorteile.
- Eine spätere belastbare serverseitige Ortsprüfung könnte eine Neubewertung ermöglichen. Sie ist nicht Teil von RP5 und
  nicht beauftragt.

**Baubrief.** `baubrief` entsteht beim Auftakt von Aufgabe 23, noch ungezeichnet. Seine Existenz belegt nicht den fertigen
Brief. Den Übergang zu Aufgabe 24 gibt der Speicher erst frei, wenn `marke_hinrich`, `marke_tideke` und `abt_willigt` in
der Zeile stehen (`complete`). Aufgabe 24 ist nicht modelliert. Wird sie gebaut, darf ihr Abschluss `strong` sein, soweit
er diesen gespeicherten Stand prüft; die drei Besuche bleiben `weak` und werden dadurch nicht aufgewertet.

**Festlegungen für nicht modellierte Aufgaben** (Stephan, 27.12.2026). Sie stehen in „Die strittige Mark“, Fassung 2, und
gelten, sobald die Aufgaben gebaut werden. In RP5 gibt es dafür keine Regeln und keine Tests.

| Aufgabe | Ausgang | Klasse | Grund |
|---|---|---|---|
| 1 | `annahme` | `strong` | Annahme im Gespräch, so in Fassung 3 festgelegt |
| 1 | `audienz` | `strong` | Die Antwort ist die starke Handlung |
| 14 | `lade_offen` mit Schlüssel | `strong` | Der Schlüssel wird geprüft und verbraucht; ein Empfänger ist nicht nötig |
| 14 | `lade_offen` ohne Schlüssel | `weak` | belegt ist nur der offene Schritt |
| 19 | `spruch` | `strong` | Die Antwort ist die starke Handlung |
| 20 | `siegel_abt` | `weak` | Der Spruchbrief wird vorgelegt, nicht übergeben oder verbraucht |

Bei `audienz` und `spruch` bestimmt die Hofstunde nur, ob der Fürst oder der Herold auftritt. Sie ist keine
Abschlussbedingung. Der Vermerk `abt_gesiegelt` hält nur den Fortschritt fest und belegt die Siegelhandlung nicht
unabhängig. Nur eine spätere echte serverseitige Zustandsprüfung des gesiegelten Gegenstands könnte eine Neubewertung
rechtfertigen.

**Kartentag.** Gespeichert wird der Beginn des Kartentags, an dem zuletzt eine Aufgabe begann. Uhr und Tagesgrenze kommen
von außen; ein Test benutzt `worldDayStart` des Spiels.

**Texte.** Eigene Sprache, neutraler Text desselben Knotens in der eigenen Sprache, dann Englisch; nie Deutsch in einer
anderen Sprache, nie eine ausgeblendete Szene. Fehlende Originaldialoge erscheinen als `[TEXT FEHLT: …]`.

## 3 Abweichungen von Architektur Fassung 3

1. Bedingungen sind dreiwertig; Fassung 3 kennt nur erfüllt und nicht erfüllt.
2. Eine Szene hat mehrere Einstiege, nach Schritt oder Fakt, statt eines Startknotens.
3. `complete` erlaubt unabhängige Teilschritte (Aufgabe 23); Fassung 3 kennt nur einen Folgeschritt je Aktion.
4. Die Prüfklasse steht am Ausgang, nicht an der Aktion.
5. `stale` meint nur Schritt oder Revision, `reload` nur Regelversionen. Fassung 3 benutzt beide für Versionen.
6. Eine Aufgabe beginnt mit ihrer ersten gespeicherten Aktion, nicht mit der Annahme beim Fürsten (8.3).
7. Gespeichert wird der Kartentag statt eines Zeitpunkts (`task_started_at`).
8. Fremde benutzen nicht die Gastfigur (`guestNow`), weil die Versorgung sie als Esser zählt.
9. Die Größengrenzen je Zeile (64 Ereignisse, 8 kB) sind nicht nachgebildet, nur die acht Kennungen.

Keine Abweichung sind die drei Besuche in Aufgabe 23: Fassung 3 stuft Besuche als schwach ein, und „Die strittige Mark“,
Fassung 2, führt sie seit dem 27.12.2026 ebenso (vorher stark).

Ebenfalls keine Abweichung sind `audienz` und `spruch` (nicht modelliert, siehe Abschnitt 2): Fassung 3 stuft das Gespräch
am Hof seit der Berichtigung vom 27.12.2026 als stark ein (vorher mittel). `medium` gilt dort nur, wenn die Kartenuhr eine
tatsächliche Bedingung für die Erfüllung einer Handlung oder den Abschluss eines Schritts ist.

Gegenüber dem Entwurf RP2/RP4: Bauzustände „im Bau“ und „im Wiederaufbau“ entfallen, weil das Spiel dafür keinen eigenen
Typ hat und keine Szene sie braucht. Die Tageszeit ist die Kartenstunde als Zahl statt eines neuen Tag/Nacht-Typs.

## 4 Geprüft, eingestuft, nicht bewiesen

**Tatsächlich geprüft** (im Arbeitsspeicher, durch Tests): Form der Anfrage, Regelversion, Besitz und Ritterschlag gegen
die im Test vorgegebenen Listen beim Lesen und Schreiben, `action_id`, Revision, offener Schritt, `requires`, `absent`,
Kartentag, ganz oder gar nicht.

**Nur eingestuft:** die Prüfklasse. Der Speicher nimmt sie entgegen und prüft daraufhin nichts zusätzlich. Sie ersetzt
keine Prüfung. Eine Produktionsumsetzung muss für jede Klasse die zugehörige Prüfmethode serverseitig verbindlich
ausführen; für `weak` gibt es über den offenen Schritt hinaus keine, und daran darf nie ein Vorteil hängen. `medium`
kommt im Ausschnitt nicht vor.

**Erst mit Datenbank und Einbau nachweisbar:**

- **Transaktion:** Der Speicher ist nur unteilbar, weil JavaScript zwischen Prüfung und Schreiben nicht unterbricht. Über
  Sperren, Isolationsstufen, Rückabwicklung und parallele Anfragen in PostgreSQL sagt das nichts.
- **Rechte:** Besitz und Ritterschlag sind Listen im Test. RLS, Ausführungsrechte und Anmeldung sind ungeprüft. Die
  spätere Leserichtlinie muss bei Rittergeschichten auch den Ritterschlag verlangen, nicht nur den Besitz.
- **Alte Tabs:** Ob ein Tab aus einem älteren Build eine neuere Serverfunktion erreicht, ist offen.
- **Datenquellen:** Der Prototyp prüft übergebene Werte, liest sie aber nicht aus dem Spiel. Aktualität der Karte
  (`MapRefresher.owed`), Abgleich der Uhr und Schwellen (Wetterstärke, dargestellter Schlamm) gehören zum Einbau.
- **Bedienung:** Figuren, Antippen, Pergament, Handy, Vorlesen, Anrede (`addressMayor`) sind nicht enthalten.
- **Inhalt:** Texte von Müller und Quacksalber sind nicht abgenommen; Aufgabe 5 und 23 bestehen überwiegend aus
  Platzhaltern. Sechs Sprachen fehlen und zeigen Englisch.
- **Zusammenhang:** Nur zwei von 24 Aufgaben. Dass Aufgabe 4 den Radnagel liefert, ist Testvorgabe, nicht durchgespielt.

## 5 Versionswechsel: Anforderung an die spätere Lösung

Nicht umgesetzt. Trifft der Dienst auf eine Zeile anderer Version, antwortet er `reload` und schreibt nichts. Für einen
Client mit richtiger Version wäre das eine Sackgasse (Neuladen hilft nicht); vor der ersten Regeländerung an einer
veröffentlichten Geschichte muss deshalb eine Lösung stehen.

Überführung und Aktion gehören in **eine** Transaktion; zwei getrennte Schreibvorgänge sind ausgeschlossen. Vorschlag:

1. Der Dienst liest die Zeile (Version *a*, Revision *r*) und berechnet daraus rein in TypeScript den überführten Stand.
2. Er übergibt in einem einzigen Aufruf: erwartete Version *a*, erwartete Revision *r*, überführten Stand, Übergang der
   Aktion und `action_id`.
3. Die Datenbank sperrt das Dorf, prüft Besitz, Ritterschlag und `action_id` und vergleicht Version und Revision mit der
   Zeile. Passt beides, prüft sie `requires`, `absent` und Kartentag gegen den überführten Stand und schreibt das
   Endergebnis einmal. Sonst schreibt sie nichts.
4. Hat sich die Zeile inzwischen geändert, beginnt der Dienst einmal von vorn; danach antwortet er `stale`.

Es gibt so keinen sichtbaren Zwischenstand „überführt, aber nicht gespielt“. Zu belegen mit Datenbanktests: zwei Geräte
zugleich auf einer alten Zeile, Abbruch zwischen Prüfung und Schreiben, Wiederholung derselben `action_id`.

## 6 Tests

`npx vitest run src/game/story` – vier Dateien: `logic.test.ts` (Logik, Kontext, Erinnerung), `progress.test.ts` (Regeln,
sechs Ergebnisse, Kartentag, Aufgabe 23, Berechtigung, Prüfklassen), `scenes.test.ts` (Szenen, Texte, Gesprächsablauf),
`grenzen.test.ts` (Schichten, Isolation). Der Netztest betrachtet nur die Dialoglogik, nicht die Spielseite.

Stand 27.12.2026, Nachbesserung auf Grundlage von c7e5411 (`main` f6a7f72): Prototyp 154 von 154 bestanden. Gesamtsuite
4.495 von 4.495 bestanden, nichts übersprungen, Datenbanktests gegen ein lokales Wegwerf-PostgreSQL 16; sie prüfen das
bestehende Spiel, nicht den Prototyp. Typprüfung und Build ohne Befund, im Build kommt der Prototyp nicht vor. ESLint und
Prettier ohne Befund für `src/game/story`; über das ganze Repository meldet ESLint 38.053 Fehler im Bestand, keinen davon
hier. Gegenprobe: 37 gezielt eingebaute Fehler, alle von den Tests gefunden.
