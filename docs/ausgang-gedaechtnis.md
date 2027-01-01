# Gedächtnis des Ausgangs am Konto

**Stand 01.01.2027:** gemergt (PR #329), Migration 0239 mit Begleitmigration 0240 eingespielt und durch Lovable nachgeprüft, Code veröffentlicht (`c4246432`). Auftrag und Freigabe Stephan 01.01.2027. Offen: Abgleich zwischen zwei Geräten im Spiel prüfen. 0239 nie erneut einspielen, die Datei nie ändern. Lauf: `docs/lovable-datenbankmigrationen.md`, Abschnitt 5.

Was jemand beim Ausgang geantwortet, getroffen und verschenkt hat, stand bisher nur im Browser. Jetzt teilen es alle Geräte eines Kontos: Begegnungen am Weg und Hütten (`wayside.ts`), Gespräche in fremden Dörfern (`village-talk.ts`) und die Umhängetasche (`satchel.ts`).

## Regeln

- Das Spiel liest weiter die Kopie im Browser. Ohne Anmeldung, ohne Netz oder ohne die Tabelle bleibt alles wie vorher.
- Gelesen wird beim Aufbruch, geschrieben kurz nach einem Ereignis und beim Heimkommen (`useStrollMemory.ts`). Ohne Ausgang keine Anfrage.
- Zwei Stände werden zusammengeführt (`stroll-memory.ts`): Bei jeder Begegnung und jedem Gespräch zählt das spätere. In der Tasche stehen nur Zeitpunkte, die nie zurückgehen. Ein verschenktes Ding taucht deshalb nicht wieder auf.
- Was vor der Umstellung im Browser stand, wird beim ersten Ausgang übernommen.
- Hat ein anderes Gerät inzwischen geschrieben, lehnt `stroll_memory_keep` ab. Der Browser liest neu und führt noch einmal zusammen.

**Grenze:** Der Inhalt kommt ungeprüft vom Client. Nie darf Mark, Rang, Wachstum oder ein Gut daran hängen. Dinge mit echtem Nutzen brauchen eine Prüfung auf dem Server und eine eigene Freigabe.

## Datenbank

Tabelle `stroll_memory`: eine Zeile je Konto, höchstens 256 KB. Lesen darf jeder nur die eigene Zeile, schreiben nur die Funktion. Die Zeile verschwindet mit dem Konto. Bestehende Tabellen, Funktionen und Rechte bleiben unverändert.

## Ablauf (erledigt am 01.01.2027)

1. Freigabe von Stephan für genau 0239. Erst dann den PR mergen.
2. `docs/sql/0239/zustand.sql` lesend: alle fünf Zeilen `vorhanden = false`. Keine andere Migration steht aus.
3. Begleitmigration `SELECT 1;` über Lovable, danach Journal und `zustand.sql` prüfen: überall `vorhanden` und `passt`.
4. Veröffentlichen. Die Reihenfolge ist unkritisch: Der Code verträgt die fehlende Tabelle, die Tabelle stört den alten Code nicht.

Rücknahme: `docs/sql/0239/ruecknahme.sql`, nur mit eigener Freigabe.
