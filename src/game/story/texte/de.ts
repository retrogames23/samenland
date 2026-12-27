/**
 * RP5: deutsche Texte. Müller und Quacksalber sind Entwürfe, noch nicht abgenommen. `missing` markiert Dialoge, die
 * Fassung 2 von „Die strittige Mark“ nur beschreibt; der Vermerk fasst die Beschreibung zusammen und ist kein Spieltext.
 */
import type { Catalog } from "./text";

const fehlt = (missing: string) => ({ missing });

export const de = {
  "mueller.start.flut":
    "„Der Fluss ist über die Ufer. Da kommt mancher herein, der gar nichts zu mahlen hat.“",
  "mueller.start.schlamm":
    "„Das Wasser ist fort, der Schlamm ist geblieben. Die Leute tragen ihn mir an den Stiefeln bis vor den Mahlgang.“",
  "mueller.start.winter": "„Kalte Finger, harte Säcke. Kommt herein oder macht die Tür zu.“",
  "mueller.start":
    "„Gott zum Gruß, Herr Schulze. Wer in die Mühle kommt, will Mehl oder einen Rat. Das Mehl müsst Ihr selbst tragen.“",
  "mueller.a.mass": "Man sagt, Müller messen gern knapp.",
  "mueller.k_mass":
    "„Das sagt man, seit es Mühlen gibt. Stellt Euch daneben, wenn ich abstreiche.“",
  "mueller.a.flut": "Habt Ihr so eine Flut schon erlebt?",
  "mueller.k_flut":
    "„Älter als ich ist hier nur der Mühlstein. Der hat mehr gesehen und sagt nichts.“",
  "mueller.a.muehle": "Was macht die Mühle?",
  "mueller.k_muehle.wind": "„Eine Windmühle hört man. Hört man sie nicht, kommt man gelaufen.“",
  "mueller.k_muehle.wasser":
    "„Das Rad läuft, solange der Bach will. Ich bin hier nur der Zweite, der etwas zu sagen hat.“",
  "mueller.k_muehle": "„Die Steine wollen geschärft werden. Das ist bei Mühlen wie bei Leuten.“",
  "mueller.a.gruss": "Gott befohlen.",

  "quacksalber.start.fortgeschickt":
    "„Ihr wieder, Herr Schulze. Ich gehe nur durch. Das Fläschchen ist für den Eigenbedarf.“",
  "quacksalber.start.geduldet": "„Keine Wunder, Herr, ich weiß es noch.“",
  "quacksalber.start": "„Theriak! Echter Theriak aus Venedig! Gegen Gicht, Gift und Melancholie!“",
  "quacksalber.a.inhalt": "Was ist darin?",
  "quacksalber.k_inhalt": "„Vierundsechzig Zutaten.“",
  "quacksalber.a.drei": "Nennt mir drei davon.",
  "quacksalber.k_drei": "„Honig.“ Er überlegt. „Und dann wird es ein Geheimnis.“",
  "quacksalber.a.probe": "Nehmt selbst einen Schluck.",
  "quacksalber.k_probe": "„Ich bin ja gesund, Herr. Das wäre Verschwendung.“",
  "quacksalber.a.dulden": "Verkauft, aber versprecht keine Wunder.",
  "quacksalber.k_dulden": "„Nur Linderung, Herr. Was man mir glaubt, dafür kann ich nichts.“",
  "quacksalber.a.fort": "Nicht auf meinem Platz.",
  "quacksalber.k_fort": "„Ein gesundes Dorf ist für mich ein verlorener Tag.“",

  "a5.k_klage": fehlt(
    "Ludeke klagt: zweimal ein Pfennig am Steg, „für den Steg“ und „für den Fürsten“; er fährt deshalb über den Holzweg",
  ),
  "a5.a.anhoeren": fehlt("Antwort: Beschwerde anhören"),
  "a5.k_rad": fehlt("Am linken Rad steckt ein Holzpflock, wo ein Nagel sitzen müsste"),
  "a5.a.vorlegen": fehlt("Antwort: Radnagel auf den Karren legen"),
  "a5.k_urteil": fehlt("Ludeke wird still, dann sehr gesprächig: Es war dunkel, die Einfahrt eng"),
  "a5.a.busse": fehlt("Antwort Buße: Ludeke schnitzt und setzt ein neues Wegzeichen"),
  "a5.a.zeuge": fehlt("Antwort Zeuge: straffrei, dafür sagt er aus, wer am Steg was genommen hat"),
  "a5.k_folge.busse": fehlt("Ludekes Reaktion auf die Buße"),
  "a5.k_folge.zeuge": fehlt("Ludekes Reaktion auf die Zeugenrolle"),
  "a5.k_folge": fehlt("Ludekes Reaktion ohne Bezug auf die Wahl"),
  "a5.a.weiter": fehlt("Antwort: weiter zum Aufbruch"),
  "a5.k_bote":
    "„Vor drei Tagen ritt einer mit der Büchse des Fürsten zum Bruch hinunter. Am Steg habe ich ihn nicht mehr gesehen.“",

  "a23.herold.k_brief": fehlt(
    "Der Herold bringt den Brief über Haus und Graben, noch ohne das große Siegel",
  ),
  "a23.herold.a.annehmen": fehlt("Antwort: Brief entgegennehmen"),
  "a23.herold.k_unterwegs": fehlt("Hinweis: zwei Hausmarken und die Einwilligung des Abtes fehlen"),
  "a23.hinrich.k_bitte": fehlt("Hinrich vor dem Brief; er liest ihn nicht"),
  "a23.hinrich.a.vorlegen": fehlt("Antwort: Brief zum Zeichnen vorlegen"),
  "a23.hinrich.k_danach": fehlt(
    "Hinrich sagt, was er vom Ritter hält; hängt laut Fassung 2 an hilfe, zehnt_eggert und furt",
  ),
  "a23.tideke.k_bitte": fehlt("Tideke liest jedes Wort, zweimal"),
  "a23.tideke.a.vorlegen": fehlt("Antwort: Brief zum Zeichnen vorlegen"),
  "a23.tideke.k_danach": fehlt("Tideke hat seine Marke danebengesetzt"),
  "a23.abt.k_bitte":
    "„Feste Häuser sind einem Kloster selten gute Nachbarn gewesen. Dieses soll es sein.“",
  "a23.abt.a.vorlegen": fehlt("Antwort: um die Einwilligung bitten"),
  "a23.abt.k_danach":
    "„Euer Bote reitet übrigens wieder. Er hat am Steg gegrüßt und seinen Pfennig gegeben.“",
} as const satisfies Catalog;
