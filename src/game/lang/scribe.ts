/**
 * The village scribe's greeting after a long absence: fixed texts, chosen by what the chronicle window holds.
 * No language model, no request. The line only says what the event itself proves; names and numbers stand in the list below it.
 * Mayor words are the ones addressMayor (address.ts) rewrites, so every greeting follows gender and settlement rank.
 */
import type { Lang } from "../i18n";
import type { ChronEvent } from "../chronicle";

export type ScribeOccasion = "stage" | "road" | "building" | "fire" | "growth" | "quiet";
type Line = string | ((other: string) => string);

export const SCRIBE: Record<Lang, Record<ScribeOccasion, [Line, Line]>> = {
  de: {
    stage: ["Willkommen daheim, Schulze! Unser Ort ist im Rang gestiegen, und die Leute tragen den Kopf ein wenig höher.", "Seid gegrüßt, Schulze! Ich durfte einen neuen Rang in die Chronik schreiben, in meiner schönsten Schrift."],
    road: [(n) => `Willkommen daheim, Schulze! Die Straße nach ${n} ist fertig, und die ersten Karren haben sie schon eingefahren.`, (n) => `Seid gegrüßt, Schulze! Nach ${n} führt nun eine Straße, und seither gibt es am Brunnen viel zu erzählen.`],
    building: ["Willkommen daheim, Schulze! Die Bauleute waren fleißig: Geht einmal durch den Ort und seht, was fertig geworden ist.", "Seid gegrüßt, Schulze! Es wurde gehämmert und gesägt, bis das Werk stand. Nun wartet es auf Euren Blick."],
    fire: ["Gut, dass Ihr wieder da seid, Schulze. Es hat bei uns gebrannt, und die Nachbarn stehen einander bei.", "Seid gegrüßt, Schulze. Ich musste ein Feuer in die Chronik schreiben. Eure Leute werden froh sein, Euch zu sehen."],
    growth: ["Willkommen daheim, Schulze! Neue Nachbarn sind eingezogen und freuen sich darauf, Euch kennenzulernen.", "Seid gegrüßt, Schulze! In meiner Bürgerrolle stehen neue Namen, und aus neuen Fenstern scheint abends Licht."],
    quiet: ["Willkommen daheim, Schulze! Es war eine ruhige Zeit, und meine Feder hatte wenig zu tun.", "Seid gegrüßt, Schulze! Große Neuigkeiten gibt es nicht, nur gute alte Gewohnheit."],
  },
  en: {
    stage: ["Welcome home, reeve! Our settlement has risen in rank, and folk hold their heads a little higher.", "Greetings, reeve! I was able to enter a new rank in the chronicle, in my very finest hand."],
    road: [(n) => `Welcome home, reeve! The road to ${n} is finished, and the first carts have already worn it in.`, (n) => `Greetings, reeve! A road now leads to ${n}, and there has been much to talk about at the well ever since.`],
    building: ["Welcome home, reeve! The builders have been busy: take a walk and see what has been finished.", "Greetings, reeve! There was hammering and sawing until the work stood. Now it awaits your eye."],
    fire: ["It is good to have you back, reeve. We have had a fire, and the neighbours are standing by one another.", "Greetings, reeve. I had to enter a fire in the chronicle. Your people will be glad to see you."],
    growth: ["Welcome home, reeve! New neighbours have moved in and look forward to meeting you.", "Greetings, reeve! There are new names in my roll, and new windows glow in the evening."],
    quiet: ["Welcome home, reeve! It was a peaceful time, and my quill had little to do.", "Greetings, reeve! There is no great news, only good old habit."],
  },
  fr: {
    stage: ["Heureux retour, maire ! Notre bourgade s'est élevée en rang, et chacun marche la tête un peu plus haute.", "Salutations, maire ! J'ai pu inscrire un nouveau rang dans la chronique, de ma plus belle écriture."],
    road: [(n) => `Heureux retour, maire ! La route vers ${n} est achevée, et les premières charrettes y ont déjà tracé leurs ornières.`, (n) => `Salutations, maire ! Une route mène désormais à ${n}, et depuis, on a beaucoup à se raconter au puits.`],
    building: ["Heureux retour, maire ! Les bâtisseurs n'ont pas chômé : faites un tour et voyez ce qui est achevé.", "Salutations, maire ! On a scié et martelé jusqu'à ce que l'ouvrage soit debout. Il n'attend plus que votre regard."],
    fire: ["Il est bon de vous revoir, maire. Un feu a pris chez nous, et les voisins se soutiennent les uns les autres.", "Salutations, maire. J'ai dû inscrire un incendie dans la chronique. Vos gens seront soulagés de vous voir."],
    growth: ["Heureux retour, maire ! De nouveaux voisins se sont installés et se réjouissent de vous rencontrer.", "Salutations, maire ! Mon registre compte de nouveaux noms, et de nouvelles fenêtres s'éclairent le soir."],
    quiet: ["Heureux retour, maire ! Ce fut un temps paisible, et ma plume a eu peu à faire.", "Salutations, maire ! Point de grande nouvelle, rien que nos bonnes vieilles habitudes."],
  },
  es: {
    stage: ["¡Qué alegría su regreso, alcalde! Nuestro lugar ha subido de rango y la gente anda con la cabeza un poco más alta.", "¡Salud, alcalde! He podido anotar un nuevo rango en la crónica, con mi mejor letra."],
    road: [(n) => `¡Qué alegría su regreso, alcalde! El camino a ${n} está terminado y los primeros carros ya han dejado sus rodadas.`, (n) => `¡Salud, alcalde! Un camino lleva ahora a ${n}, y desde entonces hay mucho que contar junto al pozo.`],
    building: ["¡Qué alegría su regreso, alcalde! Los constructores no han parado: dé un paseo y vea lo que han terminado.", "¡Salud, alcalde! Se martilló y se serró hasta que la obra quedó en pie. Ahora espera su mirada."],
    fire: ["Es bueno verle de vuelta, alcalde. Hemos sufrido un incendio y los vecinos se apoyan unos a otros.", "Salud, alcalde. Tuve que anotar un incendio en la crónica. Su gente se alegrará de verle."],
    growth: ["¡Qué alegría su regreso, alcalde! Han llegado nuevos vecinos y tienen ganas de conocerle.", "¡Salud, alcalde! Hay nombres nuevos en mi registro y nuevas ventanas se iluminan al anochecer."],
    quiet: ["¡Qué alegría su regreso, alcalde! Fue un tiempo tranquilo y mi pluma tuvo poco que hacer.", "¡Salud, alcalde! No hay grandes noticias, solo las buenas costumbres de siempre."],
  },
  ar: {
    stage: ["أهلاً بعودتك يا عمدة! ارتفعت مرتبة بلدتنا، وصار الناس يمشون برؤوس أعلى قليلاً.", "تحية لك يا عمدة! دوّنتُ في السجل مرتبة جديدة بأجمل خطّي."],
    road: [(n) => `أهلاً بعودتك يا عمدة! اكتمل الطريق إلى ${n}، وقد سلكته أولى العربات.`, (n) => `تحية لك يا عمدة! صار هناك طريق يصل إلى ${n}، ومنذ ذلك الحين كثرت الأحاديث عند البئر.`],
    building: ["أهلاً بعودتك يا عمدة! لم يهدأ البنّاؤون: تجوّل في المكان وانظر ما اكتمل.", "تحية لك يا عمدة! ظل الطرق والنشر حتى قام البناء، وهو الآن في انتظار نظرتك."],
    fire: ["حمداً لله على عودتك يا عمدة. شبّ حريق عندنا، والجيران يساند بعضهم بعضاً.", "تحية لك يا عمدة. اضطررت إلى تدوين حريق في السجل. سيفرح أهلك برؤيتك."],
    growth: ["أهلاً بعودتك يا عمدة! سكن بيننا جيران جدد وهم يتطلعون إلى لقائك.", "تحية لك يا عمدة! في سجلّي أسماء جديدة، ونوافذ جديدة تضيء في المساء."],
    quiet: ["أهلاً بعودتك يا عمدة! كان وقتاً هادئاً، ولم يكن لقلمي عمل كثير.", "تحية لك يا عمدة! لا أخبار كبيرة، بل عاداتنا الطيبة القديمة."],
  },
  hi: {
    stage: ["घर में स्वागत है, मुखिया जी! हमारी बस्ती का दर्जा बढ़ गया है और लोग सिर थोड़ा ऊँचा करके चलते हैं।", "प्रणाम, मुखिया जी! मैंने इतिहास में एक नया दर्जा अपनी सबसे सुंदर लिखावट में दर्ज किया है।"],
    road: [(n) => `घर में स्वागत है, मुखिया जी! ${n} तक की सड़क पूरी हो गई है और पहली गाड़ियाँ उस पर चल चुकी हैं।`, (n) => `प्रणाम, मुखिया जी! अब एक सड़क ${n} तक जाती है और तब से कुएँ पर बातों की कमी नहीं।`],
    building: ["घर में स्वागत है, मुखिया जी! कारीगर खूब मेहनत करते रहे: घूमकर देखिए कि क्या बनकर तैयार हुआ है।", "प्रणाम, मुखिया जी! काम पूरा होने तक हथौड़े और आरी चलती रहीं। अब उसे आपकी नज़र का इंतज़ार है।"],
    fire: ["अच्छा हुआ आप लौट आए, मुखिया जी। हमारे यहाँ आग लगी थी और पड़ोसी एक-दूसरे का साथ दे रहे हैं।", "प्रणाम, मुखिया जी। मुझे इतिहास में एक आग दर्ज करनी पड़ी। आपको देखकर लोगों को तसल्ली होगी।"],
    growth: ["घर में स्वागत है, मुखिया जी! नए पड़ोसी आ बसे हैं और आपसे मिलने को उत्सुक हैं।", "प्रणाम, मुखिया जी! मेरी नामावली में नए नाम हैं और शाम को नई खिड़कियों में रोशनी दिखती है।"],
    quiet: ["घर में स्वागत है, मुखिया जी! समय शांति से बीता और मेरी कलम को कम ही काम मिला।", "प्रणाम, मुखिया जी! कोई बड़ी खबर नहीं, बस वही पुरानी अच्छी दिनचर्या।"],
  },
  zh: {
    stage: ["欢迎回家，村长！我们这里的等级提升了，大家走路时头都抬得更高了些。", "村长，安好！我用最工整的字迹，在编年史里记下了新的等级。"],
    road: [(n) => `欢迎回家，村长！通往${n}的道路已经修好，第一批马车已经走过了。`, (n) => `村长，安好！如今有路通往${n}，从那以后，井边的话题就多了起来。`],
    building: ["欢迎回家，村长！工匠们一直很勤快，去走一走，看看建成了什么吧。", "村长，安好！锤声锯声不断，直到工程落成。现在就等你来看了。"],
    fire: ["你回来就好，村长。我们这里失过火，邻里们正互相扶持。", "村长，安好。我不得不在编年史里记下一场火灾。大家见到你会安心的。"],
    growth: ["欢迎回家，村长！新邻居搬来了，都盼着与你相识。", "村长，安好！我的名册上添了新名字，傍晚又有新的窗户亮起灯光。"],
    quiet: ["欢迎回家，村长！这段日子很平静，我的羽毛笔没什么可写。", "村长，安好！没有什么大消息，一切照旧，安稳如常。"],
  },
  ja: {
    stage: ["お帰りなさい、村長さん！私たちの町の格が上がり、皆少し胸を張って歩いています。", "ごきげんよう、村長さん！新しい格を、いちばん丁寧な字で年代記に記しました。"],
    road: [(n) => `お帰りなさい、村長さん！${n}への道が完成し、最初の荷車がもう通りました。`, (n) => `ごきげんよう、村長さん！${n}まで道が通じ、それからは井戸端の話も尽きません。`],
    building: ["お帰りなさい、村長さん！大工たちはよく働きました。ひと回りして、出来上がったものをご覧ください。", "ごきげんよう、村長さん！槌と鋸の音が続き、ついに完成しました。あとはご覧いただくだけです。"],
    fire: ["お戻りくださって何よりです、村長さん。火事がありましたが、隣人同士で支え合っています。", "ごきげんよう、村長さん。年代記に火事を記さねばなりませんでした。お顔を見れば皆も安心するでしょう。"],
    growth: ["お帰りなさい、村長さん！新しい隣人が越してきて、お会いできるのを楽しみにしています。", "ごきげんよう、村長さん！名簿に新しい名前が加わり、夕暮れには新しい窓に明かりがともります。"],
    quiet: ["お帰りなさい、村長さん！穏やかな日々で、私の羽根ペンもあまり出番がありませんでした。", "ごきげんよう、村長さん！大きな知らせはありません。いつもどおりの良い暮らしです。"],
  },
};

const occasionOf = (e: ChronEvent): ScribeOccasion | null =>
  e.code === "stage" || e.code === "road" ? e.code
  // titles and other purchases without a place on the map are no building
  : (e.code === "built" || e.code === "bought") && e.x != null ? "building"
  : e.code === "fire" && !e.guarded ? "fire"
  : e.code === "house" || e.code === "houses" || e.code === "family" || e.code === "families" ? "growth"
  : null;
/** Events beside which a "quiet time" is still true. */
const CALM = new Set<ChronEvent["code"]>(["season", "letter", "journeyman", "journeymen"]);

/**
 * The event the scribe opens with: a rise in rank first, else the latest road, building or fire, else newcomers, else a
 * quiet time. null = something else happened (raid, flood, wedding …): the caller shows its neutral greeting. Pure.
 */
export function scribeOccasion(events: readonly ChronEvent[]): { occasion: ScribeOccasion; event?: ChronEvent } | null {
  const last = (...want: ScribeOccasion[]) => {
    for (let i = events.length - 1; i >= 0; i--) { const occasion = occasionOf(events[i]!); if (occasion && want.includes(occasion)) return { occasion, event: events[i]! }; }
    return null;
  };
  return last("stage") ?? last("road", "building", "fire") ?? last("growth") ?? (events.every((e) => CALM.has(e.code)) ? { occasion: "quiet" } : null);
}

/** The greeting for a chronicle window; the two versions alternate with the UTC day of the visit (`to`). */
export function scribeGreeting(lang: Lang, c: { to: number; events: readonly ChronEvent[] }): string | null {
  const hit = scribeOccasion(c.events);
  if (!hit) return null;
  const line = SCRIBE[lang][hit.occasion][Math.floor(c.to / 864e5) % 2]!;
  return typeof line === "string" ? line : line(hit.event && "other" in hit.event ? hit.event.other : "");
}
