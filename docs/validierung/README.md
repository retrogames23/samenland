# Validierung V1–V4 – Dokumente

| Datei | Stand |
|---|---|
| `v1-v4-bericht_2026-12-09.md` | **gültig** – Bericht auf `main` `8803fc64` |
| `entscheidungsvorlage_2026-12-09.md` | **gültig** – offene Entscheidungen |
| `v1-v4-laeufe_2026-12-09.csv` | **gültig** – alle 111 Läufe mit Laufkennung und Werkzeug-Commit |
| `v2-krankheit_2026-12-09.csv` | **gültig** – Krankheitsrisiko je Tag vor und nach dem Login-Stopp, vier Läufe, mit dem Wert des Vergleichslaufs ohne Stopp |
| `stiftung-designziel-3_2026-12-24.csv`, `.patch` | **gültig** – 48 Läufe und Prüfschalter zu `docs/stiftung-designziel-3.md`; der Patch gehört nur in eine Wegwerfkopie |
| `zwilling-wohlstand-101.csv`, `zwilling-bauarten.csv`, `zwilling-101.patch` | **gültig** – Wohlstand über 100 und die drei Bauarten zu `docs/zwilling-wohlstand-pruefung.md`; der Patch gehört nur in eine Wegwerfkopie, nach `zwilling-wirkungen.patch` |
| `zwilling-wohlstand-null-grenze.csv` | **gültig** – Zwillingsbau mit der beschlossenen Wirkung gegen das Dorf ohne Bau zu `docs/zwilling-wohlstand-pruefung.md` |
| `wachstumsboni-tagesgrenze.csv`, `wachstumsboni-tagesgrenze-ursache.csv` | **gültig** – alle bezahlten Wachstumsboni gegen das Dorf ohne Kauf zu `docs/wachstumsboni-tagesgrenze.md` |
| `wachstumsboni-ursache.csv` | **gültig** – Ursache des Rückstands bei Erntefest und Stiftung zu `docs/wachstumsboni-tagesgrenze.md` |
| `kaufwirkungsmatrix_2026-12-27.csv` | **gültig** – 74 Käufe, vier Entwicklungsstufen, drei Standorte, drei Spielweisen zu `docs/kaufwirkungsmatrix.md` |
| `gesamtsimulation-geldpaket_2026-12-30.csv`, `kaufwirkung-geldpaket_2026-12-30.csv` | **gültig** – dieselben 30 Läufe und einzelne Käufe mit dem [Geldpaket](../geldpaket.md), noch nicht aktiv |
| `meister-wohlstand_2026-12-30.csv`, `.patch`, `meister-preis-2400_2026-12-30.*` | **gültig** – 58 Einzelfälle und neun ältere Dorfläufe, durch die nächste Zeile ersetzt, zum Meister mit +1 Wohlstand, siehe [Messung](../meister-wohlstand.md); die Patches gehören nur in eine Wegwerfkopie |
| `meister-dorflaeufe_2026-12-30.csv`, `.patch` | **gültig** – 40 ganze Dorfläufe mit und ohne Meister (2.400 Mark, +1 Wohlstand), eine Zeile je Lauf mit Kauf, siehe [Messung](../meister-wohlstand.md) |
| `gesamtsimulation_2026-12-27.csv`, `kaufwirkung*_2026-12-27.*` | **gültig** – 30 Läufe mit allen Regeln samt Nahrungskopplung und Wirkung einzelner Käufe zu `docs/wirtschaftsumbau-abnahmematrix.md`; die Patches gehören nur in eine Wegwerfkopie |
| `v1-v4-bericht_2026-11-28.md`, `entscheidungsvorlage_2026-11-30.md` | überholt, nur zur Nachvollziehbarkeit |
| `v1-v4-laeufe_2026-11-28.csv`, `v1-v4-nachlaeufe_2026-11-28.csv`, `v1-v4-d15-laeufe_2026-11-30.csv` | überholt: Stand vor der öffentlichen Wirtschaft (PR #94), mit dem Simulationsfehler aus PR #15, V2/Annahmen/Profile mit 15 Feldern |

Nachrechnen: `tsx src/game/simulation/validierung.ts <Kennung>` (siehe `src/game/simulation/README.md`).
