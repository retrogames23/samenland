# Dorffragen: feste Preise und Wirkungen

Stand: 31.12.2026. Die Werte sind von Stephan beschlossen (31.12.2026). **Gemergt, eingespielt und veröffentlicht, noch nicht aktiv.** Wirkung im
Spiel und Abnahme offen.

Bewohner bringen etwa einmal in der Woche eine Frage vor den Schulzen (`commons.ts`, 27 Fragen). Bisher hatten die meisten Antworten
keine Folge. Ab dem Stichtag hat fast jede eine: Wachstum für einige Tage, Holz oder Stein, oder Mark.

## Startdatum

**03.01.2027, 00:00 UTC, auf allen Karten zugleich**, auch auf `lab`. Stephan wollte am 31.12.2026 einen viel früheren Start als die zuerst
vorgeschlagenen 16. und 19.01. und keinen eigenen Probelauf; den Tag hat die Bugfix-Instanz gewählt. Mit der Freigabe des Merges hat Stephan ihn bestätigt.

Der Zeitpunkt steht an vier Stellen, die gemeinsam zu ändern sind: `DORFFRAGEN_SINCE` in `src/game/dorffragen.ts`, `dorffragen_since` und die
Konstante `start` in der Migration 0237, die Frist in `docs/sql/0237/zustand.sql`. Der Test M2 vergleicht Code und Migration.
Nach dem Stichtag wird er nie verschoben. Die Migration muss bis 02.01.2027, 18:00 UTC laufen, sonst bricht sie ab.

## Regeln

- Preis und Wirkung stehen vor der Wahl bei jeder Antwort, danach in der Chronik.
- **Nichts wirkt rückwirkend.** Eine gespeicherte Antwort zählt nur, wenn sie ab dem Stichtag gegeben wurde.
- Eine Antwort, die Mark kostet, bringt immer mehr als jede kostenlose Antwort derselben Frage.
- Jede Frage hat eine Antwort, die nie gesperrt ist: ohne Preis und ohne Wachstum. Wer schon sechs Wachstumsboni hat, bleibt also nicht hängen.
- Holz und Stein kommen nur bis zur Lagergrenze ins Lager. Bei einer kostenlosen Gabe verfällt der Rest. Eine bezahlte Lieferung,
  von der nichts passt, wird abgelehnt und kostet nichts.
- Die 14-tägige Pause der Rohstoffgeschäfte (Händler, Jahrmarkt) gilt hier nicht: Fragen kommen höchstens alle sieben Tage.
- Der Backtag bleibt mit eigenem Backhaus kostenlos und wirkt trotzdem.
- Drei Antworten bleiben ohne Folge und kostenlos.

## Werte

| Frage | Antwort | Folge |
|---|---|---|
| Der Hutewald | Ja, die Schweine dürfen zur Mast in den Wald | +4 % Wachstum, 3 Tage |
|  | Nein, die Eicheln bleiben dem Wild und dem Jungwald | 4 Holz |
| Das Backhausrecht | Einen festen Backtag einführen (Holz für den Ofen) | kostet 20 Mark, +5 % Wachstum, 5 Tage |
|  | Jeder bäckt weiter daheim | keine Folge |
| Der Steg am Mühlenbach | Gemeinschaftsarbeit – alle packen einen Tag lang mit an | 4 Holz |
|  | Den Zimmermann beauftragen, das geht schneller | kostet 50 Mark, +8 % Wachstum, 7 Tage |
| Der Zaunbruch am Sommerkorn | Nachbarbuße: Zaun binnen dreier Tage flechten, ein Fass Bier für die Nachbarn | +3 % Wachstum, 3 Tage |
|  | Ruten und Pfähle aus der Gemeinde stellen | kostet 15 Mark, +5 % Wachstum, 4 Tage |
|  | Die Kuh als Pfand behalten lassen, bis der Schaden geschätzt ist | +10 Mark |
| Vieh auf den Stoppeln | Flurschau halten: zwei Scheffel Korn Ersatz für den Geschädigten | +10 Mark |
|  | Die Jungen helfen, das Korn vor dem Regen einzufahren | kostet 15 Mark, +5 % Wachstum, 4 Tage |
| Der Plaggenhieb in der Heide | Gemeindebeschluss: zehn Fuder je Hof, der Hang ruht zwei Sommer | +3 % Wachstum, 4 Tage |
|  | Laubstreu aus dem Eichenwald erlauben | +8 Mark |
| Scheltworte am Brunnen | Öffentlicher Widerruf am Sonntag vor der Gemeinde | +3 % Wachstum, 3 Tage |
|  | Der Pfarrer vermittelt, beide stiften Wachs für die Altarkerzen | +10 Mark |
| Der Mühlendamm | Gemeinwerk aufbieten: jeder verpflichtete Hof schickt Leute | 4 Holz |
|  | Zimmerleute aus der Stadt holen, die Bohlen zu legen | kostet 40 Mark, +8 % Wachstum, 5 Tage |
| Pfingsten auf dem Anger | Ein Fass Bier stiften und den besten Schützen bekränzen | kostet 25 Mark, +8 % Wachstum, 4 Tage |
|  | Das Fest sich selbst tragen lassen | +10 Mark |
| Die Spinnstube | Lied und Reigen bis zum Abendläuten erlauben | +5 % Wachstum, 5 Tage |
|  | Nur Spinnen und fromme Lieder | +15 Mark |
| Das Besthaupt | Die Gemeinde steht für den Hof ein – die Kuh bleibt | kostet 30 Mark, +8 % Wachstum, 4 Tage |
|  | Mit dem Pfarrer beim Vogt um Gnade und Aufschub bitten | +3 % Wachstum, 3 Tage |
|  | Das Recht des Herrn achten, die Nachbarn helfen mit Milch aus | 5 Holz |
| Der Bienenschwarm in der Eiche | Teilen: Der Fänger bekommt das Volk, der Eigner das Wachs im Herbst | +3 % Wachstum, 3 Tage |
|  | Wer den Korb zuerst ansetzt, behält das Volk | kostet 10 Mark, +5 % Wachstum, 3 Tage |
|  | Der Pfarrer soll schlichten | +8 Mark |
| Funken auf dem Strohdach | Das Herdfeuer bleibt kalt, bis der Rauchfang neu gesetzt ist | +8 Mark |
|  | Nachbarn helfen, den Rauchfang mit Lehm neu aufzusetzen | +3 % Wachstum, 3 Tage |
|  | Lehm und Ruten aus dem Gemeindevorrat stellen | kostet 20 Mark, +6 % Wachstum, 5 Tage |
| Flachs im Bach | Den Flachs in eine eigene Rottekuhle abseits des Bachs legen | kostet 15 Mark, +5 % Wachstum, 4 Tage |
|  | Nur unterhalb der Tränke rotten lassen | +3 % Wachstum, 3 Tage |
|  | Buße: ein Fass Bier für die Nachbarn bachabwärts | +10 Mark |
| Wolfsspuren im Schnee | Männer zur Treibjagd aufbieten, wie der Amtmann es will | +12 Mark |
|  | Die Herden früher einstallen und nachts Feuer halten | +3 % Wachstum, 3 Tage |
|  | Fanggruben am Waldsaum ausheben lassen | kostet 20 Mark, +6 % Wachstum, 5 Tage |
| Holzfrevel im Eichengehölz | Zur Sühne junge Eichen setzen | kostet 15 Mark, 8 Holz |
|  | Die Pfähle einziehen und für den Gemeindezaun nutzen | 3 Holz |
|  | Bei einer Verwarnung vor den Nachbarn belassen | +3 % Wachstum, 3 Tage |
| Die geplünderte Rübenmiete | Den Schaden auf dem bestohlenen Hof abarbeiten lassen | +3 % Wachstum, 3 Tage |
|  | Die Nachbarn bringen Korn für die hungernde Familie | kostet 20 Mark, +6 % Wachstum, 5 Tage |
|  | Den Lasterstein am Sonntag vor der Kirche tragen lassen | +12 Mark |
| Der zu leichte Laib | Buße an die Stadtkasse, das leichte Brot wird beschlagnahmt | +25 Mark |
|  | Milde: Der Bäcker backt zur Wiedergutmachung Brot für das Spital | kostet 30 Mark, +6 % Wachstum, 5 Tage |
| Der heimliche Handwerker | Der Rat lässt das Werkzeug einziehen und schützt das Amt | 5 Holz, 2 Stein |
|  | Duldung gegen eine Abgabe an die Stadt | +10 Mark, +3 % Wachstum, 4 Tage |
| Der Bierstreit | Auswärtiges Bier mit Akzise belegen, die eigenen Brauer schützen | +30 Mark |
|  | Freien Ausschank erlauben | +4 % Wachstum, 4 Tage |
| Torschluss | Das Tor bleibt bis zum Morgen zu | +3 % Wachstum, 3 Tage |
|  | Einlass gegen ordentlichen Nachzoll | +20 Mark |
| Die Wache auf dem Wall | Jeder Bürger wacht selbst | +3 % Wachstum, 4 Tage |
|  | Ersatzmann gegen Wachtgeld erlauben, das Geld geht an Mauer und Büchsen | +30 Mark |
| Kaperfahrer vor der Küste | Ein bewaffnetes Geleitschiff ausrüsten | kostet 120 Mark, +10 % Wachstum, 5 Tage |
|  | Die Schiffer sollen selbst für ihren Schutz sorgen | keine Folge |
| Gast mit Gast | Die Handelsordnung streng durchsetzen | +25 Mark |
|  | Großzügig auslegen und den Markt offen halten | +4 % Wachstum, 4 Tage |
| Ladung zum Hansetag | Ratssendeboten mit würdigem Gefolge entsenden | kostet 150 Mark, +12 % Wachstum, 5 Tage |
|  | Nur eine schriftliche Vollmacht mitgeben | keine Folge |
| Schiffbruch am Strand | Ladung dem Eigner gegen Bergelohn zurückgeben | kostet 25 Mark, 10 Holz |
|  | Den Fischern einen großen Teil des Strandguts lassen | 3 Holz |
| Die Pest vor den Toren | Kranke Haushalte absondern und von der Stadt versorgen lassen | kostet 100 Mark, +8 % Wachstum, 5 Tage |
|  | Nur die Kranken absondern, Markt und Tore bleiben offen | +30 Mark |

Drei Wirkungen gab es schon vorher und sie bleiben gleich: Lichtstube (Lied und Reigen), Störer (Duldung), Gast (großzügig auslegen).

## Simulation

Zwei Reihen (31.12.2026), die zweite mit 24 Läufen zu den Fragen der Stadt:

- Der Tag, an dem ein Dorf Hansestadt wird, verschiebt sich um 0 bis 5 Tage.
- Preise, die an der Tagessteuer hängen, sind verworfen: Eine Antwort für 400 bis 2.300 Mark lohnte sich erst nach zwei Monaten bis zwei Jahren.
  Mit festen Preisen sind es ein bis vier Wochen.
- **Nicht belegt:** Kaper, Strandgut und Hansetag kamen in keinem Lauf vor. Die Läufe sagen nichts über echte Spieler.

## Technik

- `src/game/dorffragen.ts` ist die eine Quelle im Spiel, die Migration 0237 ihr Spiegel. `dorffragen.pg.test.ts` vergleicht jede Antwort.
- `boon_effects.frage` kennzeichnet die 30 neuen Wachstumsantworten. `active_boons` zählt sie nur ab dem Stichtag.
- Die Migration ist eine Anweisung mit strenger Zustandsprüfung. Sie bricht ab, wenn der Stichtag weniger als sechs Stunden voraus ist und
  es Dörfer mit Besitzer gibt.
- Alte Tabs lädt Tor 7 am Stichtag neu. Es liegt zeitlich vor den Toren 4 bis 6; Tabs mit älterem Stand laden
  also schon am 03.01.2027 neu. Tor 8 bekommt der Meister ([P2-B10](meister.md)), FT2-5 damit Tor 9.

## Ablauf

1. **Erledigt 31.12.2026:** PR #302 gemergt (`df27cf09`), CI grün, Freigabe Stephan.
2. **Erledigt 31.12.2026, 16:46 UTC:** Migration 0237 mit Begleitmigration 0238 eingespielt, Vorher und Nachher geprüft
   ([Protokoll](lovable-datenbankmigrationen.md)).
3. **Erledigt 31.12.2026:** Code veröffentlicht (`fcb7998e`), durch Stephan.
4. **Offen, ab 03.01.2027, 00:00 UTC:** eine Frage im Spiel beantworten und Preis, Wirkung und Chronik ansehen. Danach Abnahme durch Stephan.

Rücknahme nur vor dem Stichtag: `docs/sql/0237/ruecknahme.sql` zusammen mit dem früheren Code.
PR #290 nutzt auf seinem Zweig ebenfalls die Nummern 0237 und 0238 und muss vor dem Merge neu nummerieren.
