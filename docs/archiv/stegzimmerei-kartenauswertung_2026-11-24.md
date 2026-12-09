# Stegzimmerei – Kartenauswertung vom 24.11.2026 (Archiv)

> **Archiv.** Die Stegzimmerei ist gestrichen (Masterplan v7.2, Abschnitt 4.1: „wird nicht wieder als Standardlösung
> vorgeschlagen“). Dieses Blatt hält nur die Erkenntnisse der Auswertung aus PR #54 fest; die Skripte dazu liegen im
> geschlossenen PR (`0d420692`, `scripts/stegzimmerei/`) und sind nicht in `main`.

**Frage:** Wie viele Gründungsplätze bekämen erst mit längeren Brücken (11–18 statt höchstens 10 Wasserfelder) einen
erreichbaren Nachbarplatz?

**Messung:** 2.000 legale Gründungsfelder je Karte, 11 Karten, Nachbarplätze in 45, 60 und 75 Feldern Abstand in 24
Richtungen, mit der Verbindungslogik des Spiels (`roadBridge`, `MAX_BRIDGE = 10`, `roadAllowed`).

| Ergebnis | Anteil der Gründungsfelder |
|---|---|
| heute ein Nachbarplatz erreichbar (Brücke ≤ 10) | 98,4–100 % |
| nur mit Stegzimmerei erreichbar (Brücke 11–18) | 0–0,35 % (19 von 22.000, alle an der Küste) |
| gar nicht erreichbar | 0–1,15 % |

**Weitere Befunde (Stand 24.11.2026, seither nicht neu geprüft):**

- Brücken gab es schon: Straßen führen über Wasser; abgelehnt wurden nur mehr als 6 Tiefwasserfelder.
- Die Brückengrenze von 10 Feldern galt nur im Client; der Datenbankwächter prüfte Entfernung, Reichweite und
  Doppelungen, keine Brücke. Eine Stegzimmerei wäre ebenfalls nur im Client durchgesetzt gewesen.
- Seewege zählen für den Rang wie Straßen (höchstens zwei). Der Nutzen einer Stegzimmerei läge allein beim Handelswachstum.
- Der damals bekannte Fall Eschental (europe-3) hätte 25 Wasserfelder gebraucht; die Stegzimmerei hätte nicht geholfen.

**Grenze der Messung:** geografische Obergrenze mit frei gesetzten Nachbarn, nicht mit echten Dörfern. Eine Auswertung
echter Dörfer (`villages.mts`) wurde nie ausgeführt, weil dafür ein Export aus der Datenbank nötig gewesen wäre.

**Empfehlung damals:** nicht bauen. Daran hat sich nichts geändert.
