# Europa V (Wagrien) – eingespielt, noch nicht veröffentlicht

Stand 16.12.2026. Europa IV (Weserau) hat die ersten Dörfer; Europa V ist die nächste Karte der Europa-Kette.

## Was im Code steht
- Karte `europe-5`, Inselname **Wagrien**, Europa-Uhr, Kette `europe-4 → europe-5` (`src/game/time.ts`).
- Landschaft: Ostholstein an der Ostsee – hügeliges Buchenland, lange schmale Meeresarme (Förden) von Osten und Norden
  (`heightFoerde` in `src/game/world.ts`, Biom `foerde` in `src/game/biome.ts`). Rund 55 % der Karte sind bebaubar
  (Europa I 52 %, II 50 %, III 40 %, IV 49 %).
- Kartenname in allen acht Sprachen („Europa V“).
- Keine Spielwerte geändert. Die Wirtschaftsschalter gelten für jede öffentliche Karte gleich; eine neue Karte braucht
  dort keinen eigenen Eintrag.

## Stand 16.12.2026
- 0202 und 0203 sind in der Produktion eingespielt (Begleitmigration 0204, Lovable-Commit `7972027`; Journal-IDs 204,
  205, 206; Hashes wie unten). Nachprüfung bestanden, Einzelheiten in `docs/lovable-datenbankmigrationen.md`,
  Abschnitt 5. **Nie erneut einspielen**, Dateien nicht mehr ändern.
- Von den 81 Naturwundern gab es 32 Schlüssel schon (andere Karten), 49 kamen neu hinzu.
- Nicht geprüft: Wirtschaftsschalter für `europe-5` (Punkt 5 von `02_nachher.sql`, fehlendes Recht) und
  `economy_integrity_check()`.
- Noch offen: Veröffentlichung (eigene Freigabe) und Sichtprüfung der Karte im Spiel.

## Migrationen
Verbindlicher Ablauf: `docs/lovable-datenbankmigrationen.md`. Beide Dateien sind je **eine** unteilbare Anweisung mit
eigener Vorher- und Nachprüfung; ein zweiter Lauf ändert nichts.

| Datei | Inhalt | SHA-256 | Journal `when` |
| --- | --- | --- | --- |
| `0202_europa_v_island.sql` | `seeds_realm_check` erlaubt `europe-5`; 81 Naturwunder von Wagrien in `wonder_sites` (vorhandene Schlüssel bleiben) | `664640b9caafb4bf856e1ed0499b68a7bf2cf9330a6454ef736e52b27493dc67` | 1797447600000 |
| `0203_europa_v_realm_guard.sql` | `realm_full_guard`: Europa IV nimmt ab 60 Dörfern keine Neugründung mehr an – genau die Kartenliste der Fassung 0136 wird um `europe-4` ergänzt | `8132398af73957f4b8b2a7f43fc38d3977ae2dea3fbfd8e042653a5a96232730` | 1797447660000 |

Beide ändern keine Spielerdaten und keine bestehenden Dörfer. Sie brechen ohne Änderung ab, wenn der Ausgangszustand
nicht der erwartete ist (andere Kartenliste, anderer Funktionstext als 0136, fehlender Trigger, fehlende Tabelle).
Prüfabfragen (nur lesend): `docs/sql/0202/`.

**Wichtig – der Merge ist hier die Migrationsfreigabe:** Was auf `main` im Journal steht, läuft beim nächsten
Workerlauf von Lovable mit, egal wofür dieser Lauf gedacht ist. Dieser PR wird deshalb erst gemergt, wenn 0202 und 0203
zum nächsten freigegebenen Lauf gehören sollen. Vergibt Lovable vorher eine dieser Nummern, wird dieser Branch
umnummeriert (nächste freie Nummer, späteres `when`).

## Reihenfolge (so durchgeführt bis Schritt 4)
1. Vorher-Prüfung `docs/sql/0202/01_vorher.sql` (Lovable, nur lesend).
2. Freigabe von Stephan für genau diesen Lauf, dann Merge dieses PR.
3. Begleitmigration (`SELECT 1;`) durch Lovable: Der Worker führt 0202, 0203 und die Begleitmigration aus.
4. Nachher-Prüfung `docs/sql/0202/02_nachher.sql` und Journal mit Hash.
5. Veröffentlichen (eigene Freigabe). Der Code darf auch vor der Migration veröffentlicht sein: Solange Europa IV
   unter 60 Dörfern liegt, ändert sich nichts. Ab dem 60. Dorf schickt das Spiel Neugründer nach Europa V; ohne 0202
   lehnt die Datenbank das ab. Deshalb vor dem 60. Dorf einspielen.
6. Sichtprüfung der neuen Karte im Spiel (Lovable/Stephan): Küste, Förden, Farben, eine Probegründung als Admin.

## Offen / bewusst nicht enthalten
- Name und Landschaft sind ein Vorschlag; bis zur Einspielung von 0202 frei änderbar (die Naturwunder-Liste hängt an der
  Landschaft, nicht am Namen).
- Die datierten Geschichtsnachrichten (Werber, Weser, Sund, Ablass) gelten auf jeder Karte, also auch hier; eigene Begegnungen je Karte gibt es auf keiner Karte.
- Im Spiel selbst wurde die Karte nicht angesehen.
