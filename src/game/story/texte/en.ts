/** Rollenspiel: englische Texte, zugleich Rückfall der übrigen Sprachen. Entwurf wie die deutsche Fassung. */
import type { de } from "./de";
import type { TextEntry } from "./text";

export const en: Record<keyof typeof de, TextEntry> = {
  "mueller.start.flut":
    "“The river is over its banks. Many a one steps in here who has nothing to grind.”",
  "mueller.start.schlamm":
    "“The water is gone, the mud has stayed. Folk carry it in on their boots, right up to my millstones.”",
  "mueller.start.winter": "“Cold fingers, stiff sacks. Come in or close the door.”",
  "mueller.start":
    "“God's greeting, Reeve. Whoever comes to the mill wants flour or advice. The flour you must carry yourself.”",
  "mueller.a.mass": "They say millers like to give short measure.",
  "mueller.k_mass":
    "“They have said so for as long as there have been mills. Stand beside me when I level it off.”",
  "mueller.a.flut": "Have you ever seen a flood like this?",
  "mueller.k_flut":
    "“Only the millstone here is older than I am. It has seen more, and says nothing.”",
  "mueller.a.muehle": "How is the mill?",
  "mueller.k_muehle.wind": "“You can hear a windmill. When you can't, you come running.”",
  "mueller.k_muehle.wasser":
    "“The wheel turns for as long as the stream is willing. I am only the second here with a say.”",
  "mueller.k_muehle": "“The stones want dressing. It is the same with mills as with people.”",
  "mueller.a.gruss": "God be with you.",

  "quacksalber.start.fortgeschickt":
    "“You again, Reeve. I am only passing through. The little bottle is for my own use.”",
  "quacksalber.start.geduldet": "“No miracles, sir, I have not forgotten.”",
  "quacksalber.start": "“Theriac! True theriac from Venice! For gout, poison and melancholy!”",
  "quacksalber.a.inhalt": "What is in it?",
  "quacksalber.k_inhalt": "“Sixty-four ingredients.”",
  "quacksalber.a.drei": "Name me three of them.",
  "quacksalber.k_drei": "“Honey.” He thinks it over. “And after that it becomes a secret.”",
  "quacksalber.a.probe": "Take a sip yourself.",
  "quacksalber.k_probe": "“But I am in good health, sir. It would be a waste.”",
  "quacksalber.a.dulden": "Sell it, but promise no miracles.",
  "quacksalber.k_dulden": "“Only relief, sir. I cannot help what people believe.”",
  "quacksalber.a.fort": "Not on my square.",
  "quacksalber.k_fort": "“A healthy village is a lost day for me.”",
};
