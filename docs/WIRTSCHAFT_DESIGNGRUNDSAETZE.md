# Samenland – Verbindliche Designgrundsätze des Wirtschaftssystems

**Status:** verbindliche Produktgrundlage, keine unverbindliche Ideensammlung. Festgelegt von Stephan, Stand 23.12.2026; Klarstellung zu Ziel 3 vom 24.12.2026, Klarstellungen zu den Zielen 1, 7, 9 und 10 vom 29.12.2026, Klarstellung zu Ziel 2 (Wohlstand über 100) vom 31.12.2026.

> Samenland soll eine gemütliche, dauerhaft lebendige Siedlungssimulation bleiben, in der eine echte und nachvollziehbare Wirtschaft entsteht. Der Spieler kann sein Dorf durch sinnvolle Entscheidungen zu einer Stadt entwickeln. Nahrung, Gesundheit, Wohlstand, Ressourcen, Arbeit und Geld müssen tatsächlich etwas bewirken. Jede Investition muss sich lohnen können. Kein Siedlungscharakter darf als Typ grundsätzlich benachteiligt werden. Aktivität darf belohnt werden, Abwesenheit darf nicht bestraft werden.

## Verbindlichkeit und Rangordnung

- Dieses Dokument beschreibt die übergeordneten Produkt- und Designziele des Wirtschaftssystems. Sie stehen über
  einzelnen Mechaniken, Gebäuden, Parametern und technischen Implementierungsentscheidungen.
- FT2 bis FT5 und alle späteren Wirtschaftsarbeiten müssen sich daran messen lassen.
- Technische Architektur, bestehende Implementierungen, Einzelentscheidungen und bereits gemergte PRs setzen diese
  Grundsätze nicht außer Kraft. Keine technische Umsetzung und kein bereits beschlossener Einzelmechanismus darf sie
  ersetzen oder verwässern.
- Bei Konflikten haben diese Grundsätze Vorrang vor technischen Einzelentscheidungen.
- Eine Änderung der Grundsätze selbst erfordert eine ausdrückliche Produktentscheidung von Stephan.
- Dieses Dokument ersetzt nicht den technischen Masterplan und erfindet keine zusätzlichen Produktregeln.

## Die zehn Designziele

### 1. Das Grundversprechen: Das Dorf stirbt nie

Samenland bleibt eine gemütliche, dauerhaft lebendige Dorf- und Stadtsimulation.

- Kein Dorf stirbt.
- Kein Dorf kollabiert, weil ein Spieler längere Zeit nicht eingeloggt ist.
- Kein täglicher Login-Zwang.
- Aktivität darf belohnt werden, Abwesenheit darf nicht bestraft werden.
- Keine erzwungenen Ausgaben.
- Die Wirtschaft darf keinen Verfallsdruck erzeugen, der das Grundversprechen unterläuft.

Das Leitmotiv lautet:

> **Das Dorf gedeiht ohne den Spieler. Mit dem Spieler wird es eine Stadt.**

Ohne Investitionen kann ein Dorf stagnieren. Mit Investitionen entwickelt es sich qualitativ und quantitativ weiter. Die Mitwirkung des Spielers soll einen Unterschied machen, aber keine tägliche Pflicht sein.

**Klarstellung von Stephan, 29.12.2026 (verbindlich, gilt auch für die Ziele 9 und 10 und für Abnahmekriterium 7): Aktivität darf belohnt werden, Abwesenheit darf nicht bestraft werden.**

- Regelmäßige aktive Mitwirkung und sinnvolle Investitionen dürfen einen deutlichen Entwicklungsvorteil bringen. Gelegenheitsspieler dürfen langsamer wachsen und Entwicklungsmöglichkeiten später erreichen.
- Längere Abwesenheit darf jedoch nicht zu automatischem Verfall, Rückschritt, Kollaps oder Verlust des Dorfes führen. Das Spiel darf keine tägliche Aktivität verlangen.

**Klarstellung von Stephan, 29.12.2026 (verbindlich):** Eine freiwillige Aufgabe des Dorfes durch den Spieler ist jederzeit möglich und widerspricht dem Grundsatz „Das Dorf stirbt nie“ nicht. Der Grundsatz schützt vor automatischem Verfall und Kollaps durch die Spielmechanik, nicht vor einer bewussten Entscheidung des Spielers, sein Dorf aufzugeben.

### 2. Nahrung, Gesundheit und Wohlstand müssen echte Spielwerte sein

Das ist eine ausdrückliche, verbindliche Priorität.

- Nahrung muss als tatsächliche Ressource produziert, verbraucht und vorgehalten werden.
- Gesundheit muss einen realen Einfluss auf das Dorf und seine Entwicklung haben.
- Wohlstand muss eine tatsächliche wirtschaftliche Größe sein und sich in den Möglichkeiten des Dorfes niederschlagen.

Diese Werte dürfen keine bloßen Anzeigen, Beschreibungen oder Pseudomechaniken sein.

Sie müssen sich gegenseitig und die Entwicklung des Dorfes tatsächlich beeinflussen. Die Mechaniken müssen nachvollziehbar sein: Spieler sollen erkennen können, warum sich ihr Dorf entwickelt oder warum eine Entwicklung ausbleibt.

**Klarstellung von Stephan, 31.12.2026 (verbindlich):** Der Wohlstand endet für alle Wirkungen zusammen bei 100. Darüber hinaus zählen ausschließlich zwei ausdrücklich beschlossene Wirkungen, damit diese Käufe auch im Spätspiel einen Gegenwert haben:

- der Punkt des Meisters (P2-B10) und
- je ein Punkt für jeden neuen, fertigen Zwillingsbau, für beide Partnerdörfer.

Beides wird addiert, ohne gemeinsame Obergrenze. Zwillingsbauten, die schon vor dem Stichtag fertig waren, bekommen keinen nachträglichen Punkt; ihre bisherige Wirkung bleibt. Jede weitere Ausnahme braucht einen eigenen Beschluss.

### 3. Jede Ausgabe muss einen positiven Spieleffekt haben

Das ist eine besonders wichtige Leitplanke.

- Jede Ausgabe muss einen konkreten, erlebbaren spielmechanischen Nutzen haben.
- Insbesondere darf eine Ausgabe das Wachstum nicht durch ihre eigene Wirkung negativ beeinflussen.
- Investitionen müssen einen nachvollziehbaren Gegenwert liefern.
- Es darf keine künstlichen Geldsenken geben, die nur Geld aus dem System entfernen.
- Keine Pflichtkäufe, keine Ausgaben ohne erkennbaren Nutzen.

Eine Investition darf unterschiedlich attraktiv sein. Sie darf aber nicht dadurch sinnvoll erscheinen, dass man andernfalls bestraft wird.

**Klarstellung von Stephan, 24.12.2026 (verbindlich, gilt auch für Abnahmekriterium 3):** Jede Ausgabe muss

- a) eine echte positive spielmechanische Wirkung haben, zum Beispiel auf Wachstum, Wohlstand oder Nahrung, und
- b) darf insbesondere das Wachstum durch ihre **eigene Wirkung** nicht negativ beeinflussen.

Das bedeutet ausdrücklich nicht, dass die Entscheidung für diese Ausgabe anstelle einer anderen das Wachstum insgesamt nicht bremsen darf. Bindet eine Ausgabe Geld, das sonst in eine andere Investition geflossen wäre, sind das **Opportunitätskosten**: eine zulässige strategische Abwägung und für sich genommen kein Verstoß. Ob der Nutzen diese Kosten aufwiegt, ist eine eigene Bewertungsfrage und nicht die Frage, ob Ziel 3 erfüllt ist.

### 4. Wachstum muss sinnvoll, nachvollziehbar und langfristig erreichbar sein

- Eine Hansestadt erfordert zwei geeignete Handelswege.
- Jeder der drei Siedlungscharaktere Ebene, Hügelland und Küste muss bei ausreichender Pflege und zwei geeigneten Handelswegen Hansestadt werden können. Keiner darf als Typ grundsätzlich benachteiligt sein; ihre wirtschaftlichen Entwicklungsmöglichkeiten sollen grundsätzlich gleichwertig sein.
- Das gilt für die Typen, nicht für jedes einzelne Dorf: Ein Dorf, das aufgrund seiner geografischen Lage keine geeignete Handelsverbindung herstellen kann, darf dauerhaft Kleinstadt bleiben.
- Unterschiedliche Standorte dürfen unterschiedliche Wege und Schwerpunkte haben.
- Wachstum soll sich im Laufe der Entwicklung verlangsamen und zunehmend anspruchsvoller werden.
- Die Entwicklung darf nicht zufällig oder für Spieler unerklärlich wirken.

Als ursprüngliche langfristige Orientierung wurde ein realistischer Weg zur Hansestadt in ungefähr zwei Jahren formuliert.

Die Hansestadt ist dabei ein echtes Entwicklungsziel, kein Ergebnis eines bloßen Zeitablaufs.

### 5. Standortgerechtigkeit statt Einheitsstrategie

Die geografischen Siedlungstypen sollen unterschiedliche wirtschaftliche Wege eröffnen, ohne einen Typ in seinem langfristigen Potenzial zu benachteiligen. Die Regel der zwei Handelswege und die Ausnahme für einzelne Dörfer ohne geeignete Verbindung (Ziel 4) bleiben davon unberührt.

Die bisher festgehaltene Grundidee:

- Ebene: Entwicklung über Fläche.
- Hügelland: Entwicklung über Dichte.
- Küste: Entwicklung über Handel und Hafen.

Es soll keine einzige optimale Strategie geben, die alle Standorte zwingend verfolgen müssen.

Unterschiedliche Wege müssen wirtschaftlich tragfähig sein und zum gleichen langfristigen Entwicklungsziel führen können.

### 6. Eine echte, geschlossene Ressourcenwirtschaft

Die Wirtschaft soll ein zusammenhängendes, tatsächlich funktionierendes System bilden.

Dazu gehören:

- Produktion und Ressourcenbestände.
- Arbeitskapazität und Gesellen.
- Verbrauch von Materialien.
- Nahrungserzeugung und Nahrungsverbrauch.
- Lagerhaltung und Verderb.
- Handel und Kontor.
- Geldflüsse und langfristige Investitionen.

Die Ressourcen müssen reale Bestände sein. Für jede Ressource soll es genau einen verbindlichen Bestand als Single Source of Truth geben.

Dekorative oder pseudomechanische Gebäudebestände müssen synchronisiert oder entfernt werden. Anzeigen, Belohnungen und Entscheidungen dürfen nicht von Pseudowerten abhängen.

Das Ziel ist keine Sammlung einzelner Gebäude-Boni, sondern ein konsistenter Wirtschaftskreislauf.

### 7. Geldschwemme beseitigen – nicht einfach Geld vernichten

Ein zentrales Problem des alten Systems war, dass sehr große Teile der Einnahmen wegen der Truhengrenzen verfielen, während es zu wenige sinnvolle Investitionsmöglichkeiten gab.

Daraus folgt:

- Einnahmen und Preise müssen grundlegend neu austariert werden.
- Steuern dürfen die wirtschaftliche Bedeutung aller anderen Einnahmequellen nicht verdrängen.
- Es müssen sinnvolle Investitionsmöglichkeiten entstehen.
- Early Game und Late Game benötigen unterschiedliche Ausgaben- und Investitionsstrukturen.
- Geld soll einen spielerischen Zweck haben.
- Geldverfall darf nicht als Ersatz für eine funktionierende Wirtschaft dienen.

Das eigentliche Problem ist nicht zu viel Geld allein, sondern das Fehlen sinnvoller Verwendungsmöglichkeiten.

**Klarstellung von Stephan zu den Steuern, 29.12.2026 (verbindlich):**

- Steuern dürfen eine wichtige und verlässliche Einnahmequelle bleiben. Die Wirtschaft muss aber mehrere tatsächlich relevante Einnahme- und Entwicklungsmöglichkeiten bieten.
- Andere Einnahmequellen, wirtschaftliche Aktivitäten und Investitionen müssen einen erkennbaren Beitrag zur wirtschaftlichen Entwicklung leisten können. Sie dürfen nicht bloß dekorative oder wirtschaftlich bedeutungslose Ergänzungen sein.
- Die Wirtschaft darf nicht so konstruiert sein, dass nahezu alle Einnahmen aus Steuern stammen und der Spieler deshalb wirtschaftlich kaum andere Möglichkeiten hat.
- Eine feste Prozentgrenze für den Steueranteil ist nicht beschlossen.

### 8. Regelmäßige sinnvolle Entscheidungen schaffen

Der Spieler soll regelmäßig Entscheidungen treffen können, die einen echten Unterschied machen.

Das bedeutet:

- Investitionen müssen gegeneinander abwägbar sein.
- Unterschiedliche Investitionen dürfen unterschiedliche Nutzenprofile haben.
- Entscheidungen sollen sich aus der tatsächlichen Situation des Dorfes ergeben.
- Die Wirtschaft darf nicht auf bloßes Ansammeln von Geld und automatisches Wachstum reduziert sein.

Gleichzeitig darf daraus kein Login-Zwang entstehen.

### 9. Cozy Simulation statt Bestrafungs- und Optimierungszwang

Die Wirtschaft soll Tiefe haben, ohne den Charakter des Spiels zu zerstören.

- Kein Dorf stirbt.
- Aktivität darf belohnt werden, Abwesenheit darf nicht bestraft werden, auch längere nicht (Klarstellung in Ziel 1). Ein deutlicher Entwicklungsvorteil durch regelmäßige aktive Mitwirkung ist erlaubt und keine Bestrafung.
- Keine erzwungenen Ausgaben.
- Keine künstlichen Engpässe, die nur Druck erzeugen.
- Keine Pseudomechaniken, die Komplexität vortäuschen.
- Keine unnötige technische oder spielmechanische Komplexität.

Das System soll anspruchsvolle Entscheidungen ermöglichen, aber nicht in ein Stress- oder Pflichtspiel verwandelt werden.

### 10. Die Wirtschaft muss unter realistischen Spielweisen funktionieren

Die Mechaniken dürfen nicht nur für einen idealisierten Vielspieler funktionieren.

Die Simulation muss mindestens diese Spielweisen berücksichtigen:

- Gelegenheitsspieler.
- Regelmäßige Spieler.
- Vielspieler.

Die Wirtschaft muss für alle drei funktionieren, aber nicht zwingend gleich schnell. Aktivität darf belohnt werden, Abwesenheit darf nicht bestraft werden (Klarstellung in Ziel 1). Dabei gilt:

- **Erlaubt:** Wer regelmäßig aktiv mitwirkt und sinnvoll investiert, darf dadurch einen deutlichen Entwicklungsvorteil haben. Gelegenheitsspieler dürfen langsamer wachsen und Entwicklungsmöglichkeiten später erreichen. Es besteht kein Anspruch auf identische Wachstumsgeschwindigkeit unabhängig von der Spielaktivität.
- **Unzulässig:** automatischer Verfall, Rückschritt, Kollaps oder Verlust des Dorfes durch längere Abwesenheit sowie der Zwang zu täglicher Aktivität.

Simulationen und Live-Daten sollen zeigen, ob die Regeln tatsächlich funktionieren. Annahmen allein reichen nicht.

## Prioritäten

| Priorität | Ziel |
| --- | --- |
| **Prio 0** | Übergeordnete Designziele nicht verletzen |
| **Prio 1** | Early-Game-Geldschwemme beheben |
| **Prio 2** | Regelmäßig sinnvolle frühe Entscheidungen schaffen |
| **Prio 3** | Late-Game-Geldschwemme beheben |
| **Prio 4** | Standortgerechtigkeit bis zur Hansestadt sicherstellen |
| **Prio 5** | Neues Hansestadt-Late-Game schaffen |

Prio 0 ist eine übergeordnete Leitplanke für sämtliche anderen Ziele und keine gewöhnliche Arbeitspriorität.

## Was das für FT2 bis FT5 bedeutet

Die Arbeitspakete sind kein Selbstzweck. Sie müssen gemeinsam diese Designziele erfüllen:

- **FT2:** Wirtschaftliche Entscheidungen, Investitionen und Ausgaben sinnvoll gestalten.
- **FT3:** Eine reale Ressourcen-, Nahrungs- und Versorgungswirtschaft schaffen.
- **FT4:** Mangel und Versorgung spielmechanisch wirksam machen, ohne das Grundversprechen zu verletzen.
- **FT5:** Alte, widersprüchliche oder pseudomechanische Bestands- und Wirtschaftslogiken konsequent durch das neue System ersetzen.

## Abnahmekriterien

**Der Wirtschaftsumbau gilt nicht allein durch abgeschlossene PRs, Migrationen oder Veröffentlichungen als fertig.
Entscheidend ist die nachgewiesene Funktion des Gesamtsystems im laufenden Spiel.**

Er ist erst abgeschlossen, wenn im laufenden Spiel gilt:

1. Nahrung, Gesundheit und Wohlstand sind reale und wirksame Werte.
2. Produktion, Bestand, Verbrauch und Handel bilden einen funktionierenden Kreislauf.
3. Jede Ausgabe hat einen positiven spielmechanischen Nutzen und beeinflusst das Wachstum nicht durch ihre eigene Wirkung negativ.
4. Es gibt sinnvolle Investitionsentscheidungen in Early und Late Game.
5. Die Geldschwemme ist strukturell gelöst und nicht nur durch Verfall kaschiert.
6. Alle drei Siedlungscharaktere können bei ausreichender Pflege und zwei geeigneten Handelswegen Hansestadt werden. Einzelne Dörfer, deren Lage keine geeignete Handelsverbindung zulässt, dürfen dauerhaft Kleinstadt bleiben.
7. Abwesenheit wird nicht bestraft, und kein Dorf stirbt durch die Spielmechanik (Klarstellungen in Ziel 1).
8. Die Ergebnisse sind durch Simulationen und reale Spieldaten belegt.
