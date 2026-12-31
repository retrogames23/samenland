# FT4 E1 – Texte zu Zuzug und Nahrung

Stand 27.12.2026. Auftrag Stephan, 27.12.2026. Nur Anzeige: keine Regel, kein Wert, keine Migration. Gemergt mit PR #259 und veröffentlicht am 27.12.2026 (`f6a7f72c`). Baut auf dem PR der öffentlichen Karten (#257) auf.

## Anleitung, neuer Absatz nach „Wohnraum, Zuzug & Wegzug“

> **Zuzug und Nahrung:** Neue Familien ziehen nur ein, wenn die Nahrung deines Dorfes auch für sie reicht, über den Winter bis nach der nächsten Ernte. Reicht sie nicht, kommen vorerst keine weiteren dazu. Wer schon im Dorf wohnt, bleibt, auch wenn die Nahrung einmal knapp ist. Reicht sie wieder, geht der Zuzug im gewohnten Tempo weiter. Neben den Feldern liefern Fischerhütte, Jägerhütte und Käserei Nahrung. Neue Dörfer sind mindestens die ersten 30 Tage davon ausgenommen. Der Balken „Nahrung“ zeigt Bauten, nicht diesen Vorrat.

## Einmaliger Hinweis

> **Neue Familien brauchen Nahrung**
>
> Seit dem 9. Januar ziehen neue Familien nur ein, wenn die Nahrung deines Dorfes auch für sie reicht. Ist sie knapp, wächst dein Dorf eine Zeit lang nicht weiter. Reicht sie wieder, kommen neue Familien im gewohnten Tempo.
>
> Alle Familien, die schon bei dir wohnen, bleiben, auch wenn die Nahrung einmal knapp ist. An deinen Bauten und deiner Kasse ändert die Umstellung nichts.
>
> Mehr dazu steht in der Anleitung (Buch-Symbol) unter „Zuzug und Nahrung“.

## Wann sie erscheinen

- Absatz und Hinweis erst, wenn auf der Karte die ersten gekoppelten Tage gebucht sind, also im Lauf des 09.01.2027. Wird der Stichtag nicht aktiviert oder zurückgenommen, erscheint nichts.
- Der Hinweis nur für Dörfer, die es vor dem Stichtag gab, einmal je Konto, mit derselben Quittung wie die bisherigen Wirtschaftshinweise. Ist ein älterer Hinweis noch offen, kommt dieser zuerst.
- Nicht auf `lab`. Dort steht nur der Absatz in der Anleitung.
- Bei einem anderen Stichtag ist der Tag im Hinweis mitzuändern; ein Test schlägt sonst an.

## Prüfung der acht Sprachen

`src/game/zuzug-hinweis.test.ts`: vollständig, keine Kopie, keine Kurzfassung, gleiche Zahlen, Bauten und Balken mit ihren Namen aus dem Spiel, „wer da ist, bleibt“ in Absatz und Hinweis, keine Wörter für Wegzug, Hunger oder Tod. Keine Prüfung durch Muttersprachler (Entscheidung Stephan, 26.12.2026).

## Berichtigt: „Die Grenzen des Dorfes“

Auftrag Stephan, 27.12.2026, 12:46 Uhr. Der ältere Absatz sagte, bei nachlassender Fürsorge „wandern höchstens einige Familien ab“. Das widerspricht der Regel, dass ansässige Familien bleiben. Neuer Schluss, in allen acht Sprachen:

> Was du einmal erreicht hast, bleibt: Lässt deine Fürsorge nach, muss keine Familie weichen. Dein Ort wächst dann nur nicht weiter, bis Ort und Versorgung wieder zusammenpassen.

Die Regel selbst ist unverändert. Der Satz gilt schon heute und erscheint deshalb mit der Veröffentlichung, nicht erst am Stichtag.
