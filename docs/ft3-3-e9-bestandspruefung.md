# FT3-3 – Prüfplan Bestandsdörfer vor der Aktivierung (E9 an der realen Bestandsverteilung)

Stand 21.12.2026, PR #203. **Plan, nicht ausgeführt.** Keine Produktionsabfrage ist gelaufen. Jede Abfrage braucht
Stephans Freigabe und läuft über Lovable; die Auswertung geschieht lokal.

## Zweck

Stephan hat am 21.12.2026 entschieden: E9 bleibt (Bemessung A), auch für Bestandsdörfer. Die Simulation hat Bestandsdörfer
nur als ein Jahr alte Dörfer mit rund 1.856 Essern gerechnet (`docs/ft3-3-e9-neugruendungen.md`: höchstens 4 Mangeltage).
Vor der Aktivierung ist zu prüfen, ob das für die **realen** Dörfer gilt: kleine, mittlere und große, junge und alte.

## Was je Dorf festgestellt wird

| Größe | Quelle | heute verfügbar? |
| --- | --- | --- |
| Gründungszeitpunkt | `seeds.created_at` | nur in der Produktion (Stufe 1/2) |
| Aktivierungsstichtag | Entscheidung Stephan | **offen**; bis dahin ein Platzhalter, je Stichtagsmonat gerechnet |
| Dorfalter am Stichtag | aus beiden | folgt aus Stufe 1 |
| Bevölkerung (Näherung) | `tax_receipts.population` der letzten Quittung | nur in der Produktion (Stufe 1) |
| Bevölkerung und Altersverteilung (genau) | `rosterOf` über die Welt der Karte (wie die Steuer) | lokal rechenbar, sobald die Eingaben exportiert sind (Stufe 2) |
| Esser des ersten Versorgungstags | `anfangsbestandFuer` (Bewohner mit Gesinde, Waisen, ohne Gäste) | Stufe 2 |
| E9-Anfangsbestand | `anfangsbestandFuer` | Stufe 2 |
| Tatsächlicher Getreidebestand vor der Aktivierung | – | **gibt es nicht**: Kein Getreidebestand ist gespeichert. Die alte Vorratskammer (`goods.ts`) rechnet einen Tagesfluss ohne Bestand; der FT3-Bestand beginnt mit E9. Verglichen wird daher E9 mit dem Bedarf, nicht mit einem Altbestand. |
| Erwartete Mangeltage und ungedeckter Bedarf | `versorgungskette` ab dem ersten Versorgungstag | Stufe 3 |

**Lokal schon vorhanden:** der gesamte Rechenweg (`rosterOf`, `labourOf`, `anfangsbestandFuer`, `versorgungskette`,
`economy-world.ts`), die Simulationsergebnisse, das vollständige Migrationsschema für Tests. **Nicht vorhanden:**
Produktionsdaten. Die Welt einer Karte lässt sich nur aus deren Zeilen bauen (Nachbarn, Straßen und Gemeindebauten
wirken auf jedes Dorf), deshalb wird je Karte exportiert, nicht je Dorf.

## Stufen

**Stufe 1 – Umfang (Lovable, lesend, nur Kennzahlen)**
`docs/sql/ft3-3-e9-bestand/01_umfang_lesend.sql`: je Karte Zahl der Dörfer nach Altersklasse (unter 30, 30–89, 90–179,
180–364, ab 365 Tage) und Größenklasse (klein unter 50, mittel 50–299, groß 300–999, sehr groß ab 1.000 Einwohnern laut
letzter Steuerquittung), dazu die Zeilenzahlen der Eingaben, die Stufe 2 exportieren würde. Keine Namen, keine Konten,
keine Einzelzeilen. `READ ONLY`, endet mit `ROLLBACK`. Bezugszeitpunkt: Platzhalter `now()`, vor der Ausführung durch den
geplanten Stichtag ersetzen.

Ergebnis: Größe der Exporte und eine erste E9-Näherung je Klasse (Einwohner × 2 Garben × Verbrauchstage des Monats).

**Stufe 2 – Export der Eingaben (Lovable, lesend, je Karte)**
`docs/sql/ft3-3-e9-bestand/02_export_lesend.sql`: ein JSON-Dokument mit genau den Zeilen, aus denen der Server die Welt
der Steuer baut (`seeds` ohne `owner` und `user_id`, `purchases`, `blessings`, `charters`, `encounters`, `first_roads`,
`twin_votes`, `twin_works`, `gifts`, `civic_sites`, `road_archive`, `village_world_rev`) und die Quittungsbevölkerung zum
Abgleich. `READ ONLY`, endet mit `ROLLBACK`. Ausführung nur, wenn Stufe 1 zeigt, dass der Umfang vertretbar ist.

Beide Dateien sind lokal gegen das vollständige Migrationsschema ausgeführt worden (fehlerfrei, ohne Daten).

**Stufe 3 – lokale Auswertung (Claude, ohne Produktionszugriff)**
Ein Messwerkzeug nach dem Muster von `kalibrierung/e9-neugruendung.test.ts`, das den Export liest (eigenes Arbeitspaket,
noch nicht geschrieben):

1. Welt je Zeitpunkt wie `economyWorldAt`; Abgleich der Bevölkerung mit `tax_receipts.population` an mehreren Tagen (die
   Welt muss die gebuchten Quittungen reproduzieren, sonst ist der Export unvollständig – dann anhalten).
2. Je Dorf: Alter, Bevölkerung und Altersverteilung nach `rosterOf` am Stichtag, Esser und E9 nach `anfangsbestandFuer`.
3. Je Dorf und für jeden der zwölf möglichen Stichtagsmonate (solange der Stichtag offen ist):
   - **Prognose** ab dem Stichtag mit festgehaltener Welt (keine späteren Käufe), 365 Tage: Mangeltage, erster Mangel,
     ungedeckter Bedarf, niedrigster Bestand, Bestand nach der ersten Ernte;
   - **Rückschau** an einem vergangenen Stichtag (z. B. 30 und 90 Tage vor dem Export) bis zum Export mit der tatsächlichen
     Geschichte – misst, wie weit die Prognose von späteren Käufen abweicht;
   - Normaljahr sowie Missjahr 0,8 und 0,5; mit und ohne Gäste.
4. Auswertung nach Größenklasse × Altersklasse; die Dörfer mit den meisten Mangeltagen einzeln (ohne Namen).

**Abnahme der Prüfung:** E9 gilt für Bestandsdörfer als bestätigt, wenn kein Dorf im Normaljahr durch die
Startausstattung in Mangel gerät (Mangel vor der ersten Ernte nur, wo das Dorf schneller wächst, als E9 vorsieht – das
wird gesondert ausgewiesen). Was zu tun ist, wenn das nicht zutrifft, entscheidet Stephan; E9 wird durch diese Prüfung
nicht verändert.

## Reihenfolge und Freigaben

1. Stephan legt den Aktivierungsstichtag fest oder gibt Stufe 1 mit dem Platzhalter frei.
2. Stufe 1 über Lovable (eine lesende Abfrage), Ergebnis an Claude.
3. Freigabe Stufe 2 je Karte; Export als Datei an Claude (nicht ins Repository – Produktionsdaten).
4. Stufe 3 lokal, Bericht, Entscheidung Stephan.

## Risiken

- Fehlt eine Eingabe im Export, weicht die Welt ab; Schritt 3.1 deckt das auf.
- Ältere Dörfer mit vielen Käufen: Rechenzeit der Kette je Dorf (lokal bisher bis 9 s für die Prognose eines jungen
  Dorfs); große Karten brauchen eventuell Teilläufe wie `E9_TEIL`.
- Der Export enthält Dorfnamen und Spielhistorie. Er bleibt außerhalb des Repositorys und wird nach der Auswertung
  gelöscht.
