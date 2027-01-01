# Heimatwissen in den Karten von Gebäuden und Bewohnern

Auftrag Stephan, 31.12.2026: echtes historisches Wissen, nebenbei und zurückhaltend. **Verbindlich: nichts, das es um 1500 nicht gab.**
Texte: `src/game/lang/local-lore.ts` (acht Sprachen). Reine Anzeige, keine Regel liest sie, nichts wird gespeichert.

- Gemüsegarten: der Apfelbaum des Dorfes, nur bei Gärten, in denen einer gemalt ist (siehe unten).
- Kräuterhütte und Klostergarten: sein Kraut. Kirche und Kapelle: seine Glocke.
  Jedes Dorf hat dauerhaft je einen Eintrag (aus seiner Lage). Ein neuer Eintrag in einer Liste verteilt alle neu.
- Bewohner: Herkunft des Nachnamens, nur bei den belegten Namen.

Geprüft am 31.12.2026 per Websuche, **nur in Suchauszügen**: Die Quellseiten waren aus der Arbeitsumgebung nicht erreichbar.
Fachliteratur wurde nicht eingesehen. Die Übersetzungen hat kein Muttersprachler gelesen.

| Eintrag | Stand | Beleg |
|---|---|---|
| Salbei | Vers bestätigt (Regimen sanitatis Salernitanum), Entstehung 11. bis 13. Jh. | tha.de/~harsch |
| Beifuß | bestätigt, geht wohl auf Plinius zurück | heilpflanzen-welt.de, mittelalter-lexikon.de |
| Gagel | bestätigt, Verdrängung ab dem 14. Jh. | de.wikipedia.org, Grut (Bier) |
| Andorn, Minze | bestätigt (Hortulus, zwischen 827 und etwa 840) | gartenspaziergaenge.de, mittelalter.fandom.com |
| Raute | gegen Gift bestätigt (Hortulus) | polypodyreview.substack.com |
| Königskerze | als Fackel bestätigt, meist populäre Quellen | libellius.de |
| Glocken 1404 und 1413 | bestätigt | Glockenatlas, kirche-oldenburg.de |
| Uttum 1465, „Maria ik hete“ | bestätigt | uttum.reformiert.de |
| Katrina 1478, St. Jürgen (Lilienthal) | bestätigt | wikiwand.com, St.-Jürgens-Kirche |
| Schaffhausen 1486 | Guss 1486 bestätigt; ein Bildtext bei Wikimedia nennt eine andere Zahl | de.wikipedia.org, Wetterläuten |
| Gloriosa 1497 | bestätigt | de.wikipedia.org, Gloriosa |
| Nachnamen | bestätigt; Kruse und Schröder mit zwei Deutungen, beide genannt; Swart nur über das Gegenstück Schwarz; Jansen über Jan | namenforschung.net, de.wikipedia.org, mneuhold.at, poel-ahnen.de |

**Spielfreiheit:** Dass gerade dieses Kraut oder diese Glocke im Dorf zu finden ist, ist erfunden.

**Bewusst weggelassen**, weil nicht oder widersprüchlich belegt: Dreyer, Vos, Lütke, Vogt, Schulze, Kramer.

## Apfelbäume und Erbsen

Stephan, 31.12.2026: Eine Beschreibung erscheint nur dort, wo auch ein Apfelbaum steht. Bild und Karte fragen deshalb dieselbe Funktion
(`src/game/apple-tree.ts`, `appleTreeOn`): am hinteren Zaun mancher Gemüsegärten, nie hinter einem Haus, nie vor einem gekauften Gebäude.
Reine Anzeige, nichts wird gespeichert. Ein Baum verschwindet, sobald vor ihm ein Haus gebaut wird. Bilder: Gemini, Auftrag vom 31.12.2026;
den Winterbaum teilt er sich mit Kirsche und Birne.

| Sorte | Stand | Beleg |
|---|---|---|
| Borsdorfer | Zisterzienser um 1100, 1170 oder 1175, je nach Quelle; darum „sollen“ | de.wikipedia.org, Borsdorfer Apfel |
| Gozmaringa, Geroldinga, Crevedella, Spirauca; süß, sauer, haltbar, bald zu essen | bestätigt (Capitulare de villis, etwa 771 bis 812); Deutung unsicher, Gebrauch um 1500 nicht belegt | zobodat.at VZBG 5, sourcebooks.web.fordham.edu |
| Holzapfel | Wildart bestätigt; klein, hart, sauer: Allgemeinwissen | de.wikipedia.org, Kulturapfel |

Zu jung oder unsicher und weggelassen: Gravensteiner (1669), Finkenwerder Herbstprinz (um 1860), Roter Eiserapfel und Schleswiger Erdbeerapfel
(„um 1500“ nur in Händlerlisten, sonst 16. Jh.). Eine sicher vor 1500 belegte norddeutsche Sorte wurde nicht gefunden.

Die Stangenbohnen in den Gemüsegärten sind durch Erbsen am Reisig ersetzt: Gartenbohnen kamen erst im 16. Jahrhundert aus Amerika und sind für
Deutschland ab 1534 nachgewiesen (bmluk.gv.at, Gartenbohne). Dass Erbsen um 1500 in Norddeutschland wuchsen, ist Allgemeinwissen.

## Der Theriakkrämer am Weg

Stephan, 01.01.2027. Texte: `src/game/lang/wayside-again.ts`. Nichts ist zu kaufen, nichts wirkt auf Kasse, Gesundheit oder Wachstum.

| Aussage | Stand | Beleg |
|---|---|---|
| Theriak aus Venedig galt als der beste | bestätigt | historywalksvenice.com |
| Theriak als geprüfte Ware um 1500 | bestätigt: Nürnberger Apothekerordnung 1529, Verkauf nur mit dem Zeichen der Stadt | journals.ub.uni-heidelberg.de, mittgnm |
| Falscher Theriak wurde verkauft | bestätigt für **1451**: In Hildesheim verkaufte einer ein selbst gemischtes Mittel „vor dryakel“, es war „valsch gud“ | dwds.de, DWB „triakel“ (Hildesheimer Urkundenbuch 7, 2) |
| Händler hießen Theriakkrämer und priesen laut an | bestätigt für das 16. Jh.: „triackerskrämer“ bei Eberlin von Günzburg (Jahr steht dort nicht; er schrieb ab etwa 1521, aus dem Gedächtnis), dann 1574 und 1582. **Ein Beleg des Wortes vor 1500 fehlt** | dwds.de, DWB „triakel“ 4 |
| Genau 64 Zutaten | verbreitete Angabe zum klassischen Rezept; die Zahl schwankte | de.wikipedia.org, Theriak |

„Quacksalber“ ist erst für 1570 bezeugt (wissen.de, Wahrig) und steht deshalb in keinem dieser Texte. Der Ruf und die Antworten des Krämers sind erfunden.
Der Wörterbuchartikel wurde am 01.01.2027 gelesen, das Übrige nur in Suchauszügen, keine Fachliteratur; die Übersetzungen hat kein Muttersprachler gelesen.
