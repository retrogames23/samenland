# Europa V (Wagrien) – vorbereitet, nicht eingespielt

Stand 16.12.2026. Europa IV (Weserau) hat die ersten Dörfer; Europa V ist die nächste Karte der Europa-Kette.

## Was im Code steht
- Karte `europe-5`, Inselname **Wagrien**, Europa-Uhr, Kette `europe-4 → europe-5` (`src/game/time.ts`).
- Landschaft: Ostholstein an der Ostsee – hügeliges Buchenland, lange schmale Meeresarme (Förden) von Osten und Norden
  (`heightFoerde` in `src/game/world.ts`, Biom `foerde` in `src/game/biome.ts`). Rund 55 % der Karte sind bebaubar
  (Europa I 52 %, II 50 %, III 40 %, IV 49 %).
- Kartenname in allen acht Sprachen („Europa V“).
- Keine Spielwerte geändert. Die Wirtschaftsschalter gelten für jede öffentliche Karte gleich; eine neue Karte braucht
  dort keinen eigenen Eintrag.

## Migrationen (nur vorbereitet)
| Nr. | Inhalt |
| --- | --- |
| 0202 | `seeds_realm_check` erlaubt `europe-5`; 81 Naturwunder von Wagrien in `wonder_sites` (vorhandene Schlüssel werden übersprungen) |
| 0203 | `realm_full_guard`: Europa IV nimmt ab 60 Dörfern keine Neugründung mehr an (Fassung 0136 plus `europe-4`) |

Beide ändern keine Spielerdaten und keine bestehenden Dörfer. Prüfabfragen (nur lesend): `docs/sql/0202/`.

## Reihenfolge
1. 0202 einspielen, 2. 0203 einspielen, 3. veröffentlichen.
   Wird zuerst veröffentlicht, passiert nichts, solange Europa IV unter 60 Dörfern liegt. Ab dem 60. Dorf würde das Spiel
   Neugründer nach Europa V schicken; ohne 0202 lehnt die Datenbank das ab. Deshalb vor dem 60. Dorf einspielen.
4. Sichtprüfung der neuen Karte im Spiel (Lovable/Stephan): Küste, Förden, Farben, eine Probegründung als Admin.

## Offen / bewusst nicht enthalten
- Name und Landschaft sind ein Vorschlag; bis zur Einspielung von 0202 frei änderbar (die Naturwunder-Liste hängt an der
  Landschaft, nicht am Namen).
- Keine kartenbezogene Geschichtsbegegnung (Weserau hat eine).
- Im Spiel selbst wurde die Karte nicht angesehen.
