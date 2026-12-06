# Übergabe an eine neue ChatGPT-Instanz: Samenland – Grafikassets und offener Stand

Stand 30.11.2026, 18:00 Uhr Europe/Berlin. Dieses Dokument macht eine neue Instanz ohne Kenntnis des bisherigen
Gesprächsverlaufs arbeitsfähig. Verbindliche Arbeitsgrundlage ist der **Masterplan Version 7.2**
(`docs/masterplan/Samenland_Masterplan_Wirtschaftsumbau_v7.2_2026-11-30.md`); bei Widerspruch gilt er, darüber nur
ausdrückliche Entscheidungen von Stephan Dörner.

- Repository: https://github.com/retrogames23/samenland
- Live: https://samenland.app
- Projektinhaber und einzige Entscheidungsinstanz: Stephan Dörner

---

## 1. Projektziel und Designprinzipien

Samenland ist ein Browser-Aufbauspiel: Aus einem Samen wächst ein Dorf, das der Spieler bis zur Hansestadt entwickelt
(Ränge Weiler, Dorf, Kleinstadt, Handelsstadt, Hansestadt). Welt und Bildsprache: Norddeutschland um 1500.

Der **Wirtschaftsumbau** führt Rohstoffe (Holz, Stein), Kontor, Ankauf, Gemeindebauten (Spital, Waage), Stiftungen und
neue Monumentpreise ein. **Er endet mit dem Erreichen der Hansestadt**; Oper und Hansestadt-Phase gehören nicht dazu.

**Vier verbindliche Designprinzipien** (Masterplan 1.1):
1. Ein Dorf stirbt nicht, es sei denn, der Spieler gibt es auf.
2. Ohne Eingriffe wächst ein Dorf und pendelt sich stabil ein (ein stabiler Rang unterhalb der Dorfgröße reicht, D12).
3. Aktives Spielen ermöglicht den Weg bis zur Hansestadt; Isolation ist die benannte Ausnahme (zwei Handelswege,
   Seewege zählen, D13).
4. Geografie und Charta erzeugen unterschiedliche Spezialisierungen, aber keine Sackgassen.

**Gegenwert-Grundsatz** (`AGENTS.md`): Jede Ausgabe in Mark muss einen konkreten, tatsächlich wirksamen und der Ausgabe
angemessenen spielmechanischen Nutzen haben. Rein erzählerische Entscheidungen müssen kostenlos sein.

**Sechs Ebenen, die nie vermischt werden:**
1. Designentscheidung (nur Stephan)
2. Empfehlung / offene Entscheidung
3. technische Implementierung / Merge
4. Migration / Einspielung
5. Publish / Aktivierung
6. spielerische und visuelle Abnahme

Ein Merge ist keine Abnahme. Eine Veröffentlichung ist keine Aktivierung. Eine Empfehlung ist keine Entscheidung.

---

## 2. Zuständigkeiten

| Wer | Zuständig für | Ausdrücklich nicht |
|---|---|---|
| **Stephan** | alle Designentscheidungen; Freigaben für Merge, Migration, Aktivierung, Publish; visuelle Abnahme der Bilder | – |
| **ChatGPT (neue Instanz)** | Koordination und Auftragsformulierung an Claude und Lovable; Pflege des Masterplans; nach dieser Übergabe vorgesehen: die Bildproduktion der sechs Motive (formal E8, von Stephan noch zu bestätigen) | keine Entscheidungen anstelle von Stephan; keine Freigaben; keine Statusangaben ohne Beleg |
| **Claude (Instanz „Wirtschaftsumbau“)** | Code, technische Analyse, Implementierung, Tests, PRs, Dokumentation; technische Prüfung der Bilddateien; Einbindung nach Freigabe | keine Datenbankabfragen, keine Migrationseinspielung, keine Schalter, kein Publish; keine Bilderzeugung; keine Sichtprüfung im Spiel und keine Behauptung einer solchen; kein Merge ohne Anweisung |
| **Lovable** | ausnahmslos alle Datenbankzugriffe, SQL-Abfragen, Migrationseinspielungen, Live-Prüfungen, Schalteränderungen, Aktivierungen, Publish; alle Screenshots, visuellen Prüfungen und Tests im tatsächlichen Spiel auf Desktop und Mobil | – |

Arbeitsregeln für Claude-Aufträge: eigener Branch und PR, nie direkt auf `main`; veröffentlichte Historie nie
umschreiben (kein Rebase, Amend, Force-Push; `main` wird in den Branch gemergt); nicht ausgeführte Tests nie als
bestanden melden; keine Tests abschwächen; genau ein Claude-Auftrag im Wirtschaftsumbau gleichzeitig; keine erneuten
Prüfschleifen abgeschlossener Pakete.

---

## 3. Repository- und Live-Stand

**`main` = `91f1d33`** (30.11.2026). Nächste freie Migrationsnummer: 0180.

### 3.1 Abgeschlossen – nicht erneut öffnen

| Paket | Stand |
|---|---|
| P1–P3b, P5, Gemeinwesen, Finanzintegrität, Hochzeitspaket (technisch) | gemergt, eingespielt; siehe Masterplan 11.1. Hochzeitspaket nicht aktiviert |
| Paket M (Migrationsnachweise) | abgeschlossen (PR #74, #84) |
| **P4 Stiftungen** | gemergt (PR #73), eingespielt (0165–0167), im Lab aktiv (0169). **Laut Stephan abgeschlossen; die formale Browser-Abnahme entfällt. Nicht erneut aufgreifen.** Öffentlich nicht aktiv |
| **D15 Monumentpreise** (Variante F, Raten, Bestandsschutz, Wirkungen) | entschieden; PR #85 (`f903e1d`) und PR #86 (`554a64e`) gemergt; Migrationen 0172–0174 und 0176–0178 eingespielt (0176–0178: Live-IDs 178–180, Vorher 6/6, Nachher 6/6); veröffentlicht. **Aktiv auf allen Karten ab 01.12.2026, 00:00 UTC** |
| **PR #87** (Marktbrunnen 3 = ¼ Versorgungsbau, Anleitung, einmaliger Hinweis in acht Sprachen, Berichte) | gemergt `8400d31f006dab263d0dc3e428bed00f671cb45e`; **keine Migration**; veröffentlicht 30.11.2026, 13:12:13 UTC |

Bereits eingespielte Migrationen werden nie erneut eingespielt oder erneut geprüft.

### 3.2 Offen

| Punkt | Stand | Nächster Schritt |
|---|---|---|
| **Abnahme PR #87 / D15 (H1–H6)** | H1–H3, H6 und die dynamischen Teile von H4/H5 erst ab 01.12.2026, 00:00 UTC prüfbar; echte Anmeldung eines bestehenden Kontos nötig; H5: Deutsch und Englisch visuell geprüft, alle acht Sprachen inhaltlich getestet, sechs Sprachen im Browser offen | vollständige Abnahme durch Lovable nach dem Stichtag; keine erneute Veröffentlichung ohne konkreten Fehler. Prüfschritte: `docs/wirtschaftsumbau-abschluss.md` |
| **Arbeitspaket G: sechs Gebäudegrafiken** | Richtlinie liegt vor (PR #88, offen); kein Bild erzeugt | Abschnitt 4–6 dieses Dokuments – **höchste Priorität** |
| **PR #88** | `claude/designrichtlinien-gebaeudegrafiken`, Head `7a2c5a5`; nur Dokumentation; **offen, nicht gemergt** | Bestätigung durch Stephan, dann Merge-Anweisung |
| **PR #83** (Validierung V1–V4) | Head `a8db673`, enthält `main` bis `8400d31`; **offen, nicht gemergt**; nur Offline-Simulation | Stephans Entscheidungen (Abschnitt 7) |
| **G0-Umsetzung** | Designentscheidung getroffen, Umsetzung nicht freigegeben | Abschnitt 8 |
| **P6** (Gemeindebauten und Stiftungen öffentlich) | **nicht begonnen** | Abschnitt 8 |
| **Sicherheit** | Sicherheitsscan veraltet; Berechtigungsbefund `sandbox_exec` (SELECT/INSERT auf `stift_stages`, BYPASSRLS) nur vermerkt | aktualisieren bzw. untersuchen, auf Auftrag |
| **Begegnungsboni** | Fehlerauftrag erteilt und zurückgestellt | Abschnitt 9 |
| Weitere offene PRs #1, #8, #15, #36, #54 | ältere Arbeiten ohne Bezug zu diesen Aufgaben | nichts |

---

## 4. Die sechs Grafikmotive

Sechs **einzelne** Bilddateien, keine Sammelgrafik:

| Nr. | Motiv | Zugehörigkeit | Datei | Nacht |
|---|---|---|---|---|
| 1 | Krankensaal | Spital, Stufe 1 | `src/assets/sprites/cohesive/spital1.webp` | Maske |
| 2 | Kapelle | Spital, Stufe 2 (Krankensaal + Kapelle) | `…/spital2.webp` | Maske |
| 3 | Wirtschaftshof | Spital, Stufe 3 (Krankensaal + Kapelle + Hof) | `…/spital3.webp` | Maske |
| 4 | Waagehaus | Waage, Stufe 1 | `…/waage1.webp` | Maske |
| 5 | Tretradkran | Waage, Stufe 2 (Waagehaus + Kran) | `…/waage2.webp` | Maske |
| 6 | Steingrube | Ersatz der bisherigen Collage | `…/quarry.webp` | **unbeleuchtet** |

**Maßgebliche Spezifikation:** `docs/designrichtlinien-gebaeudegrafiken.md` – steht im **PR #88**, noch nicht auf `main`:
https://github.com/retrogames23/samenland/blob/claude/designrichtlinien-gebaeudegrafiken/docs/designrichtlinien-gebaeudegrafiken.md

Sie enthält die Referenzprüfung des Renderpfads, alle technischen und visuellen Regeln, historische Leitlinien, die
Einzelbeschreibung jedes Motivs, das Nachtmasken-Konzept und die Abnahmecheckliste. **Stephans ausdrückliche
Bestätigung der Richtlinie steht aus**; bis dahin sind ihre Werte der Vorschlag, nach dem produziert werden soll.

### 4.1 Technische Spezifikation (Auszug der Richtlinie)

| Wert | Spital 1–3 | Waage 1–2 | Steingrube |
|---|---|---|---|
| Bildbreite | 480 px | 480 px | 480 px |
| Bildhöhe | höchstens 480 px, darf je Stufe nach oben wachsen | wie Spital | 397 px |
| Kartenbreite `width` / Anker `base` | 26 / 4 | 24 / 4 | 24 / 4 |
| Maßstab | 18,5 px je Welteinheit | 20 px | 20 px |
| Footprint | 1×1-Kachel | 1×1 | 1×1 |
| Bodenkontakt an der Bildunterkante | höchstens ±148 px um die Bildmitte | ±160 px | ±160 px |
| höchster Bodenkontakt über der Unterkante | 222 px | 240 px | 240 px |
| vorderster Bodenpunkt | an der Unterkante, bei 40–60 % der Breite | wie Spital | wie Spital |

Für alle sechs:
- **Format:** WebP mit Alphakanal, randlos auf die Silhouette beschnitten, Hintergrund voll transparent,
  Halbtransparenz nur als Kantenglättung, Richtwert 55–95 kB.
- **Anker:** Bildmitte = Kachelmitte; Bildunterkante liegt 4 Welteinheiten unter der Kachelmitte (eine Kachel ist eine
  Raute von 32 × 16 Einheiten).
- **Kette = eine Leinwand:** Alle Stufen einer Kette haben dieselbe Bildbreite und denselben Bodenanker; der Kernbau
  steht in jeder Stufe an derselben Pixelposition. Stufe n+1 = Stufe n unverändert plus genau ein neuer Bauteil.
  Deshalb zuerst die Endstufe entwerfen, frühere Stufen durch Wegnehmen ableiten.
- **Ansicht:** 2:1-isometrisch ohne Fluchtpunkte; vordere Gebäudeecke unten, Giebel- und Eingangsseite nach links
  unten, Traufseite nach rechts unten (wie `infirmary.webp`).
- **Licht:** von links oben; linke Wand hell, rechte im Schatten.
- **Verboten:** Wege, Straßen, Pflaster, Bodenplatten, Erdflecken, Rasen; Bäume, Büsche, Blumen, Tiere, Menschen,
  Hintergrundgebäude; Schrift, Zahlen, lesbare Wappen; gemalter Bodenschatten (das Spiel erzeugt den Kontaktschatten
  selbst); Konturlinien.
- **Fenster** (damit die Nachtmaske automatisch ableitbar ist): dunkle Scheiben, umlaufend heller Rahmen oder helle
  Laibung, einzelne Scheibenfläche höchstens 12 × 16 px.
- **Baustellenzustände:** keine eigenen Bilder; das Spiel legt das Tagesbild von unten nach oben frei.
- **Stilvorlagen im Repository:** `src/assets/sprites/cohesive/infirmary.webp`, `granary.webp`, `bigstore.webp`.
  Vorsicht: Mehrere Vorlagen tragen Garten, Zaun oder Grabkreuze – sie gelten für Stil und Maßstab, nicht für Beiwerk.

### 4.2 Historische Leitlinie (Norddeutschland um 1500)

Zulässig: Backstein im Klosterformat, Feldsteinsockel, Fachwerk mit Lehm- oder Backsteinausfachung; Staffelgiebel,
Blendnischen, schlichte Dreiecksgiebel; steile Satteldächer mit roten Tonziegeln, Holzschindeln; kleine Spitzbogen-
oder Rechteckfenster mit Bleiverglasung, Holzläden; Hanfseile, Holzrollen, geschmiedete Beschläge.

Nicht zulässig: Putz- und Stuckfassaden, Schweif- und Volutengiebel, Mansarddächer, Dachrinnen, große Glasflächen,
Sprossenfenster späterer Zeit, Stahlseile, Gusseisen, Zifferblätter, Laternenmasten.

### 4.3 Motivbeschreibungen (Kurzform; vollständig in der Richtlinie, Abschnitt 5)

1. **Krankensaal:** langgestreckter, eingeschossiger Backsteinsaal auf Feldsteinsockel; schlichter Dreiecksgiebel mit
   Spitzbogenportal nach links unten; fünf bis sechs kleine Spitzbogenfenster an der Traufseite. Kein Staffelgiebel,
   kein Dachreiter, kein Garten. Rechts bleibt Platz für die Ausbauten.
2. **Kapelle:** Krankensaal unverändert; am hinteren Ende ein etwas höherer Kapellenteil mit polygonalem Chor, zwei
   hohen Fenstern, kleinem Dachreiter mit Glocke und schlichtem Kreuz.
3. **Wirtschaftshof:** Saal und Kapelle unverändert; rechts vorn ein von niedriger Backsteinmauer gefasster Hof mit
   offenem Holzschuppen, Brennholz und einigen behauenen Steinblöcken. Kein gemalter Hofboden.
4. **Waagehaus:** zweigeschossiges Giebelhaus; Backstein-Erdgeschoss mit breitem Spitzbogentor, darin eine große
   Balkenwaage; Fachwerk-Obergeschoss; Ladeluke im Giebel. Kein Kranbalken, keine Wappentafel.
5. **Tretradkran:** Waagehaus unverändert; daneben ein freistehender hölzerner Kran (verbrettertes Kranhaus mit
   Kegeldach, Ausleger, Hanfseil). Kein Wasser, kein Kai, nicht wie der Kran am Salzkontor (`saltquay.webp`).
6. **Steingrube:** Findlinge aus Granit, einer mit Eisenkeilen gespalten; Stapel grob behauener Blöcke, Schlitten oder
   Handkarren, Hebelstangen. Keine Felswand, kein Kran, kein Gebäude; ein einheitlich gemaltes Bild.

---

## 5. Offene Gestaltungsentscheidungen der Richtlinie (E1–E8)

**Keine davon ist entschieden.** Die rechte Spalte ist die Empfehlung der Richtlinie.

| Nr. | Frage | Empfehlung |
|---|---|---|
| E1 | Eine Leinwand je Kette (Stufe 1 nicht mittig auf der Kachel) oder jede Stufe neu mittig (Bau „springt“) | eine Leinwand |
| E2 | Steingrube als Findlingsplatz ohne Kran statt Abbruchwand | Findlinge |
| E3 | Kranform: verbrettertes Kranhaus oder offenes Tretrad | Kranhaus |
| E4 | Waage von außen sichtbar im offenen Erdgeschoss | ja |
| E5 | Nähe zum Heilerhaus (sieht bereits wie eine kleine Spitalkirche aus) | hinnehmen |
| E6 | `width` 26 und 24 | nach Sichtprüfung im Spiel bestätigen |
| E7 | Baustelle der Ausbaustufen | mit der G0-Umsetzung klären |
| E8 | Wer erzeugt die Bilder, mit welchem Werkzeug | nicht Claude |

---

## 6. Reihenfolge der Grafikproduktion und Abnahme

1. Stephan bestätigt die Richtlinie und E1–E8 (oder ändert sie).
2. **Ein Referenzasset zuerst: der Krankensaal** (`spital1.webp`), vollständig.
3. Technische Prüfung des Referenzassets durch **Claude** (Format, Maße, Transparenz, Bodenanker, Footprint, Fenster).
4. Visuelle Abnahme des Referenzassets durch **Stephan**.
5. Erst danach die übrigen fünf Motive.
6. Technische Serienprüfung durch **Claude**: jede Datei, Kettenkonsistenz, Nachtmasken (Spital und Waage; Steingrube
   unbeleuchtet).
7. Sichtprüfung der Serie durch **Stephan**.
8. **Einbindung nur nach ausdrücklicher Freigabe** (Claude, eigener PR). Keine Platzhalter, keine Umwidmung fremder
   Bilder, keine vorweggenommene G0-Implementierung.
9. Abschließende Prüfung **im Spiel über Lovable** (Tag, Nacht, Baustelle, Stufen, Zoomstufen, Desktop und Mobil).

Abnahmecheckliste: Richtlinie, Abschnitt 7.

---

## 7. Offene Designentscheidungen außerhalb der Grafik

Grundlage: `docs/validierung/entscheidungsvorlage_2026-11-30.md` im Branch von PR #83
(https://github.com/retrogames23/samenland/blob/claude/wu-validierung-v1-v4/docs/validierung/entscheidungsvorlage_2026-11-30.md).
**Die Empfehlungen sind keine Beschlüsse.**

| Punkt | Befund | Empfehlung der Vorlage | Stand |
|---|---|---|---|
| **V3 (iv)** | isoliertes Küstendorf ohne Landnachbarn erreicht die Hansestadt an Tag 870; Binnenland-Vergleich 540–570 | hinnehmen (Verzögerung, keine Blockade) | offen |
| **V4-Grenzwert** | 24 von 24 Kernkombinationen erreichen die Hansestadt, Tag 430–530, Verhältnis 1,23 | Grenzwert 1,35 | offen |
| **Küstenform** | Gateway-Standort ab Radius 16: 84–93 % des Baulands eines Binnendorfs; keine messbare Verzögerung | unverändert lassen | offen |
| **Stiftung-Gegenwert** | rund 650 Mark Mehreinnahme bei 813.860 Mark Zahlungen im Referenzlauf | **keine gültige Empfehlung:** Die frühere Empfehlung „Ehrensache“ ist zurückgezogen, weil sie dem Gegenwert-Grundsatz widerspricht. Neue Bewertung nötig | offen |
| **D10b** | Windmühlenreihe und Hammerwerk (je 700 Mark) haben Arbeiter und einen Aufgabenzähler, keine Rechenwirkung | mit dem Gegenwert-Grundsatz abzugleichen; nicht bewertet | offen |

Bereits **entschieden** (nicht erneut fragen): D15 (Variante F, Stichtag 01.12.2026, 00:00 UTC); D5 (Marktbrunnen 3 =
¼ Versorgungsbau, nur Haushaltskapazität); G0 (Abschnitt 8); D12, D13; D3 gestrichen; P4 abgeschlossen; Steingrube
unbeleuchtet; Phasengrenze Hansestadt.

---

## 8. G0 und P6

**G0 – Designentscheidung getroffen** (Stephan, 27.11.2026): Der Spieler platziert den Gemeindebau auf einer echten
1×1-Kachel; Modell A mit je einem wachsenden Spital- und Waagekomplex an einem Standort je Kette; keine automatische
Platzierung, kein Overlay, keine 2×2-Ausweichlösung.

**Davon getrennt und offen:** die technische Umsetzung (Platzierungszertifikat, Migration, Prüfpaket) und ihre Freigabe.
Die Baustellenzustände der Ausbaustufen sind dabei zu klären (E7).

**P6 – öffentliche Aktivierung von Gemeindebauten und Stiftungen – ist nicht begonnen.** Abhängigkeiten:

1. Grafikassets und Nachtmasken, abgenommen
2. G0-Implementierung und Prüfpaket
3. Sicherheitsbefund `sandbox_exec`
4. Stiftung-Gegenwert
5. öffentliche Schalter-Migration
6. Vorher-/Nachher-Prüfungen
7. Aktivierungsstichtag
8. Publish und Live-Abnahme

**D8:** Bis zu einer ausdrücklichen Entscheidung gilt „P4 ist Voraussetzung für P6“.

---

## 9. Zurückgestellter Fehlerauftrag: Begegnungsboni

Spieler beschweren sich wiederholt, dass Begegnungen keine Boni mehr geben. Stephan hat den Auftrag am 30.11.2026
erteilt und zurückgestellt; Claude hat ihn entgegengenommen.

- **Beginn erst nach Fertigstellung und Abnahme aller sechs Grafikassets.** Nicht parallel zur Grafikarbeit. Bis dahin
  keine Untersuchung und keine Änderung an der Begegnungslogik. Eine Ursache ist nicht bekannt.
- Dann: Root-Cause-Analyse auf dem aktuellen `main` – `src/game/encounters.ts` (`ENCOUNTERS`, `choiceOf()`,
  `boonHours()`), `src/game/world.ts` (`effAgeBaseRaw()`, `effAge()`), Client- und Server-Datenpfad von
  `seed.decisions`, Migration 0140 (`boon_effects`), Ratsbuch-Umstellung, `encounter_guard`, Abgleich TypeScript gegen
  Datenbank, Zeitstempel, Zeitzonen, Cache, Zuordnung von `event` und `choice`.
- Gespeicherte Live-Entscheidungen werden nur lesend durch Lovable abgefragt.
- Zuerst reproduzierbare Diagnose, dann der kleinste Fix mit Regressionstests.
- Nicht jede Begegnung soll einen Wachstumsbonus geben. Keine pauschale Wachstumsänderung, kein Ersatzbonus.

---

## 10. Maßgebliche Dokumente

| Dokument | Ort | Inhalt |
|---|---|---|
| Masterplan Version 7.2 | `docs/masterplan/Samenland_Masterplan_Wirtschaftsumbau_v7.2_2026-11-30.md` (dieser PR) | verbindliche Arbeitsgrundlage |
| Masterplan Version 7.1 | bei Stephan, unverändert archiviert | Vorgänger |
| Designrichtlinien Gebäudegrafiken | `docs/designrichtlinien-gebaeudegrafiken.md` – **Branch `claude/designrichtlinien-gebaeudegrafiken`, PR #88** | Spezifikation der sechs Bilder |
| Asset-Inventar | `docs/assets-inventar.md` (`main`; angepasst in PR #88) | Bestand und Lücken aller Gebäudebilder |
| Entscheidungsvorlage | `docs/validierung/entscheidungsvorlage_2026-11-30.md` – **Branch `claude/wu-validierung-v1-v4`, PR #83** | V3 (iv), V4, Küstenform, Stiftungen, P6, D10b |
| Validierungsbericht V1–V4 | `docs/validierung/v1-v4-bericht_2026-11-28.md` – PR #83 | Läufe und Urteile |
| Abschluss Wirtschaftsumbau | `docs/wirtschaftsumbau-abschluss.md` (`main`) | Anleitung, Hinweis, Prüfschritte H1–H6 |
| D15 Monumentpreise | `docs/d15-monumentpreise.md` (`main`) | Regeln, Migrationen, Live-Nachweise |
| Gebäudewirkungen | `docs/gebaeude-wirkungen.md` (`main`) | was jedes Gebäude rechnerisch bewirkt; D5, D10b |
| Geldschwemme nach D15 | `docs/geldschwemme-d15.md` (`main`) | 730-Tage-Simulation, fünf Spielertypen |
| P4 Stiftungen | `docs/p4-stiftungen.md`, `docs/p4-abnahmeprotokoll.md` (`main`) | Regeln, Nachweise, Abnahme |
| Übergabe für Claude | `docs/uebergabe-claude_2026-11-30.md` (dieser PR) | Rolle, Regeln und nächste Aufgaben der Claude-Instanz |
| Simulationswerkzeug Geldschwemme | Zweig `sim/geldschwemme-d15`, `docs/geldschwemme-werkzeug.md` – **kein PR, nie mergen** | gesichertes Offline-Werkzeug für neue Läufe |
| Projektregeln für Code | `AGENTS.md`, `src/game/AGENTS.md` (`main`) | Gegenwert-Grundsatz, Architekturregeln |
| Renderpfad | `src/game/building-sprites.ts`, `src/game/render.ts`, `src/game/night-masks.lock.json`, `scripts/derive-night-mask.py` | Register, Zeichnen, Nachtmasken |

**Nicht tun:** abgeschlossene Pakete erneut öffnen (insbesondere P4, PR #87, eingespielte Migrationen); Empfehlungen
als Entscheidungen eintragen; Status ohne Beleg behaupten; ohne Stephans ausdrückliche Anweisung mergen, migrieren,
aktivieren oder veröffentlichen.
