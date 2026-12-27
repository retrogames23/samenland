/** RP5: englische Texte, zugleich Rückfall der übrigen Sprachen. Entwurf wie die deutsche Fassung. */
import type { TextKey } from "./index";
import type { TextEntry } from "./text";

const missing = (note: string) => ({ missing: note });
const A5 = missing("Task 5: original dialogue not written yet");
const A23 = missing("Task 23: original dialogue not written yet");

export const en: Record<TextKey, TextEntry> = {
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

  "a5.k_klage": A5,
  "a5.a.anhoeren": A5,
  "a5.k_rad": A5,
  "a5.a.vorlegen": A5,
  "a5.k_urteil": A5,
  "a5.a.busse": A5,
  "a5.a.zeuge": A5,
  "a5.k_folge.busse": A5,
  "a5.k_folge.zeuge": A5,
  "a5.k_folge": A5,
  "a5.a.weiter": A5,
  "a5.k_bote":
    "“Three days ago a man rode down to the marsh with the Prince's letter case. I did not see him at the footbridge again.”",

  "a23.herold.k_brief": A23,
  "a23.herold.a.annehmen": A23,
  "a23.herold.k_unterwegs": A23,
  "a23.hinrich.k_bitte": A23,
  "a23.hinrich.a.vorlegen": A23,
  "a23.hinrich.k_danach": A23,
  "a23.tideke.k_bitte": A23,
  "a23.tideke.a.vorlegen": A23,
  "a23.tideke.k_danach": A23,
  "a23.abt.k_bitte":
    "“Strong houses have seldom been good neighbours to a monastery. This one shall be.”",
  "a23.abt.a.vorlegen": A23,
  "a23.abt.k_danach":
    "“Your messenger is riding again, by the way. He gave his greeting at the footbridge, and his penny.”",
};
