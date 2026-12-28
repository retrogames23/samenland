/** Rollenspiel: Müller und Quacksalber, deutsch. Entwürfe, noch nicht abgenommen und nicht eingebaut. */
import type { Catalog } from "./text";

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
} as const satisfies Catalog;
