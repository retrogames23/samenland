import type { Lang } from "../i18n";
import type { Gift, Item } from "../satchel";

/** The mayor's satchel (../satchel.ts). As in the other talks no line gives away whether the mayor, innkeeper or baker is a man or
 *  a woman, and nothing promises an effect in the game. */
export type SatchelText = {
  title: string; hint: string; empty: string; close: string; more: string; look: string; bowl: string;
  /** Greeting of somebody whose story is told, when something can still change hands. */
  gast: string;
  items: Record<Item, { name: string; note: string; ask: string; say: string; give: string }>;
  /** What is said at the gift, and a week or more later. */
  gifts: Record<Gift, { say: string; thanks: string }>;
};
const item = (name: string, note: string, ask: string, say: string, give: string) => ({ name, note, ask, say, give });
const gift = (say: string, thanks: string) => ({ say, thanks });

export const SATCHEL: Record<Lang, SatchelText> = {
  de: {
    title: "Umhängetasche", hint: "Was man Euch unterwegs mitgibt. Vielleicht kann es jemand brauchen.", empty: "leer", close: "Zuklappen", more: "Weiter",
    look: "Nachsehen, was aus dem Brot geworden ist", bowl: "Das Brot in eine Schüssel legen", gast: "„Ihr seid es. Kommt herein.“",
    items: {
      brot: item("Brot", "Das kleinste aus der Reihe. Diesmal mit Erlaubnis.", "Habt Ihr ein Brot für den Weg?", "„Nehmt das kleinste. Dann weiß ich wenigstens diesmal, wo es geblieben ist.“", "Das Brot verschenken"),
      theriak: item("Büchse Theriak", "Vierundsechzig Zutaten. Eine davon ist Honig.", "Gebt mir eine Büchse mit.", "„Geschenkt? Gut. Aber ich will nicht dabei sein, wenn Ihr sie öffnet.“", "Die Büchse Theriak verschenken"),
      rinde: item("Weidenrinde", "Kochen, trinken, hinlegen. Das Letzte vergessen alle.", "Habt Ihr ein Stück Weidenrinde für mich?", "Sie bricht Euch ein Stück ab. „Kochen, trinken, hinlegen. Das Letzte vergessen alle.“", "Die Weidenrinde verschenken"),
      zeichen: item("Pilgerzeichen", "Eine kleine Muschel aus Blei. Sie ist weit herumgekommen.", "Was ist das für ein Zeichen an Eurem Hut?", "„Von Sankt Jakob, aus Blei. Ich habe zwei davon, aber nur einen Hut. Nehmt!“", "Das Pilgerzeichen verschenken"),
    },
    gifts: {
      "spielmann:brot": gift("„Ein ganzes Brot! Dann wird es heute ein kurzes Lied. Mit vollem Mund singt es sich schlecht.“", "„Über Euer Brot gibt es jetzt ein Lied. Es hat zwei Strophen. Für die dritte war ich zu satt.“"),
      "hirtenkind:brot": gift("Das Mädchen bricht das Brot in zwei Hälften. „Die große ist für die Gänse. Sonst sind sie beleidigt.“", "„Die Gänse kennen Euch noch. Sie haben nach dem Brot gefragt. Ich hab gesagt, das gehört sich nicht.“"),
      "huette:brot": gift("Ihr legt das Brot hinein. Es sieht gleich weniger verlassen aus.", "Die Schüssel ist leer und ausgewischt. Daneben liegt eine Haselnuss."),
      "schaefer:theriak": gift("„Gegen das Knie?“ Er dreht die Büchse in der Hand. „Dann weiß ich ja gar nicht mehr, wann es regnet.“", "„Die Büchse hat geholfen. Der Tisch wackelt nicht mehr, seit sie darunter steht.“"),
      "wirt:theriak": gift("„Theriak? Den stelle ich zu den guten Krügen. Da fragt wenigstens jemand.“", "„Alle fragen nach der Büchse. Geöffnet hat sie noch keiner. So hält sie am längsten.“"),
      "moench:rinde": gift("Er riecht daran und verzieht das Gesicht. „So bitter. Das muss helfen.“", "„Drei Kranken hat Eure Rinde gutgetan. Der vierte wollte lieber Bier.“"),
      "landsknecht:rinde": gift("„Für das Bein? Gut.“ Er steckt sie ein. „Habt Ihr auch etwas gegen Träume?“", "„Das Bein ist besser. Geträumt habe ich trotzdem. Aber diesmal hat im Traum jemand gekocht.“"),
      "wirt:zeichen": gift("„Von so weit her? Ich komme hier ja nie weg.“ Das Zeichen bekommt einen Nagel über dem Fass.", "„Seit das Zeichen dort hängt, erzählt mir jeder, wo er schon war. Ich bin inzwischen weit gereist.“"),
    },
  },
  en: {
    title: "Satchel", hint: "What people give you along the way. Perhaps someone can use it.", empty: "empty", close: "Close it", more: "Go on",
    look: "See what became of the bread", bowl: "Lay the bread in a bowl", gast: "“It is you. Come in.”",
    items: {
      brot: item("Loaf of bread", "The smallest of the row. This time with permission.", "Have you a loaf for the road?", "“Take the smallest. Then for once I know where it went.”", "Give away the bread"),
      theriak: item("Tin of theriac", "Sixty-four ingredients. One of them is honey.", "Let me have a tin.", "“For nothing? Very well. But I do not want to be there when you open it.”", "Give away the tin of theriac"),
      rinde: item("Willow bark", "Boil, drink, lie down. Everyone forgets the last part.", "Have you a piece of willow bark for me?", "She breaks off a piece for you. “Boil, drink, lie down. Everyone forgets the last part.”", "Give away the willow bark"),
      zeichen: item("Pilgrim's badge", "A small scallop shell of lead. It has come a long way.", "What is that badge on your hat?", "“From Saint James, made of lead. I have two of them but only one hat. Take it!”", "Give away the pilgrim's badge"),
    },
    gifts: {
      "spielmann:brot": gift("“A whole loaf! Then it will be a short song today. One sings badly with a full mouth.”", "“There is a song about your bread now. It has two verses. I was too full for the third.”"),
      "hirtenkind:brot": gift("The girl breaks the bread in two. “The big half is for the geese. Otherwise they sulk.”", "“The geese still know you. They asked about the bread. I told them that is bad manners.”"),
      "huette:brot": gift("You lay the bread inside. It looks less forsaken at once.", "The bowl is empty and wiped clean. A hazelnut lies beside it."),
      "schaefer:theriak": gift("“For the knee?” He turns the tin in his hand. “But then I shall never know when it is going to rain.”", "“The tin helped. The table has not wobbled since I put it underneath.”"),
      "wirt:theriak": gift("“Theriac? That goes beside the good jugs. At least someone will ask about it.”", "“Everyone asks about the tin. Nobody has opened it yet. It lasts longest that way.”"),
      "moench:rinde": gift("He sniffs it and pulls a face. “So bitter. It must be good for you.”", "“Your bark did three of the sick good. The fourth preferred beer.”"),
      "landsknecht:rinde": gift("“For the leg? Good.” He puts it away. “Have you anything for dreams as well?”", "“The leg is better. I dreamed all the same. But this time somebody in the dream was cooking.”"),
      "wirt:zeichen": gift("“From so far away? I never get out of here.” The badge is given a nail above the barrel.", "“Since the badge has hung there, everyone tells me where they have been. I am well travelled by now.”"),
    },
  },
  fr: {
    title: "Besace", hint: "Ce qu'on vous donne en chemin. Quelqu'un en aura peut-être l'usage.", empty: "vide", close: "Refermer", more: "Continuer",
    look: "Voir ce que le pain est devenu", bowl: "Déposer le pain dans une écuelle", gast: "« C'est vous. Entrez donc. »",
    items: {
      brot: item("Pain", "Le plus petit de la rangée. Cette fois avec permission.", "Auriez-vous un pain pour la route ?", "« Prenez le plus petit. Pour une fois, je saurai où il est passé. »", "Offrir le pain"),
      theriak: item("Boîte de thériaque", "Soixante-quatre ingrédients. L'un d'eux est le miel.", "Donnez-moi une boîte.", "« Pour rien ? Soit. Mais je ne veux pas être là quand vous l'ouvrirez. »", "Offrir la boîte de thériaque"),
      rinde: item("Écorce de saule", "Bouillir, boire, s'allonger. Tout le monde oublie la fin.", "Auriez-vous un morceau d'écorce de saule ?", "Elle vous en casse un morceau. « Bouillir, boire, s'allonger. Tout le monde oublie la fin. »", "Offrir l'écorce de saule"),
      zeichen: item("Enseigne de pèlerin", "Une petite coquille de plomb. Elle a vu du pays.", "Quelle est cette enseigne à votre chapeau ?", "« De Saint-Jacques, en plomb. J'en ai deux, mais un seul chapeau. Prenez ! »", "Offrir l'enseigne de pèlerin"),
    },
    gifts: {
      "spielmann:brot": gift("« Un pain entier ! La chanson sera courte, alors. On chante mal la bouche pleine. »", "« Il y a maintenant une chanson sur votre pain. Elle a deux couplets. Pour le troisième, j'avais trop mangé. »"),
      "hirtenkind:brot": gift("La fillette rompt le pain en deux. « La grosse moitié est pour les oies. Sinon elles boudent. »", "« Les oies se souviennent de vous. Elles ont réclamé du pain. Je leur ai dit que ça ne se fait pas. »"),
      "huette:brot": gift("Vous y déposez le pain. Tout paraît aussitôt moins abandonné.", "L'écuelle est vide et bien essuyée. À côté, il y a une noisette."),
      "schaefer:theriak": gift("« Pour le genou ? » Il tourne la boîte dans sa main. « Mais alors, je ne saurai plus quand il va pleuvoir. »", "« La boîte a fait du bien. La table ne boite plus depuis que je l'ai glissée dessous. »"),
      "wirt:theriak": gift("« De la thériaque ? Je la mets près des belles cruches. Au moins, on posera des questions. »", "« Tout le monde demande ce qu'est cette boîte. Personne ne l'a encore ouverte. C'est ainsi qu'elle dure le plus. »"),
      "moench:rinde": gift("Il la renifle et fait la grimace. « Si amère. Cela doit faire du bien. »", "« Votre écorce a soulagé trois malades. Le quatrième préférait la bière. »"),
      "landsknecht:rinde": gift("« Pour la jambe ? Bien. » Il la range. « Avez-vous aussi quelque chose contre les rêves ? »", "« La jambe va mieux. J'ai rêvé quand même. Mais cette fois, dans le rêve, quelqu'un faisait la cuisine. »"),
      "wirt:zeichen": gift("« De si loin ? Moi, je ne sors jamais d'ici. » L'enseigne reçoit un clou au-dessus du tonneau.", "« Depuis que l'enseigne est là, chacun me raconte où il est allé. À force, j'ai beaucoup voyagé. »"),
    },
  },
  es: {
    title: "Zurrón", hint: "Lo que os dan por el camino. Quizá a alguien le haga falta.", empty: "vacío", close: "Cerrarlo", more: "Seguir",
    look: "Ver qué ha sido del pan", bowl: "Dejar el pan en un cuenco", gast: "«Sois vos. Pasad.»",
    items: {
      brot: item("Pan", "El más pequeño de la fila. Esta vez con permiso.", "¿Tenéis un pan para el camino?", "«Llevaos el más pequeño. Así, por una vez, sabré adónde ha ido.»", "Regalar el pan"),
      theriak: item("Bote de triaca", "Sesenta y cuatro ingredientes. Uno de ellos es miel.", "Dadme un bote.", "«¿De balde? Sea. Pero no quiero estar delante cuando lo abráis.»", "Regalar el bote de triaca"),
      rinde: item("Corteza de sauce", "Hervir, beber, acostarse. Lo último lo olvidan todos.", "¿Tenéis un trozo de corteza de sauce para mí?", "Os parte un trozo. «Hervir, beber, acostarse. Lo último lo olvidan todos.»", "Regalar la corteza de sauce"),
      zeichen: item("Insignia de peregrino", "Una pequeña concha de plomo. Ha visto mucho mundo.", "¿Qué insignia es esa de vuestro sombrero?", "«De Santiago, de plomo. Tengo dos, pero un solo sombrero. ¡Tomad!»", "Regalar la insignia de peregrino"),
    },
    gifts: {
      "spielmann:brot": gift("«¡Un pan entero! Entonces hoy la canción será corta. Con la boca llena se canta mal.»", "«Ya hay una canción sobre vuestro pan. Tiene dos estrofas. Para la tercera estaba demasiado lleno.»"),
      "hirtenkind:brot": gift("La niña parte el pan en dos. «La mitad grande es para los gansos. Si no, se ofenden.»", "«Los gansos aún os conocen. Han preguntado por el pan. Les he dicho que eso no se hace.»"),
      "huette:brot": gift("Dejáis el pan dentro. Enseguida parece todo menos abandonado.", "El cuenco está vacío y limpio. Al lado hay una avellana."),
      "schaefer:theriak": gift("«¿Para la rodilla?» Da vueltas al bote en la mano. «Entonces ya no sabré cuándo va a llover.»", "«El bote ha servido. La mesa no cojea desde que lo puse debajo.»"),
      "wirt:theriak": gift("«¿Triaca? La pondré junto a las jarras buenas. Así al menos alguien preguntará.»", "«Todos preguntan por el bote. Nadie lo ha abierto aún. Así es como más dura.»"),
      "moench:rinde": gift("La huele y tuerce el gesto. «Qué amarga. Seguro que ayuda.»", "«Vuestra corteza alivió a tres enfermos. El cuarto prefería cerveza.»"),
      "landsknecht:rinde": gift("«¿Para la pierna? Bien.» Se la guarda. «¿Tenéis también algo contra los sueños?»", "«La pierna va mejor. Soñé de todos modos. Pero esta vez, en el sueño, alguien estaba cocinando.»"),
      "wirt:zeichen": gift("«¿De tan lejos? Yo nunca salgo de aquí.» La insignia recibe un clavo encima del barril.", "«Desde que la insignia cuelga ahí, todos me cuentan dónde han estado. A estas alturas he viajado mucho.»"),
    },
  },
  ar: {
    title: "حقيبة الكتف", hint: "ما يعطيكم الناس في الطريق. لعلّ أحدًا يحتاج إليه.", empty: "فارغ", close: "إغلاق الحقيبة", more: "متابعة",
    look: "انظروا ماذا حلّ بالخبز", bowl: "وضع الخبز في أحد الوعاءين", gast: "«هذا أنتم. تفضلوا بالدخول.»",
    items: {
      brot: item("رغيف خبز", "أصغر ما في الصف. وهذه المرة بإذن.", "هل لديكم رغيف للطريق؟", "«خذوا الأصغر. هكذا أعرف هذه المرة على الأقل أين ذهب.»", "إهداء الخبز"),
      theriak: item("علبة ترياق", "أربعة وستون مكوّنًا. أحدها العسل.", "أعطوني علبة.", "«بلا ثمن؟ حسنًا. لكنني لا أريد أن أكون حاضرًا حين تفتحونها.»", "إهداء علبة الترياق"),
      rinde: item("لحاء الصفصاف", "يُغلى ويُشرب ثم يُستراح. والأخيرة ينساها الجميع.", "هل لديكم قطعة من لحاء الصفصاف لي؟", "تكسر لكم قطعة. «يُغلى ويُشرب ثم يُستراح. والأخيرة ينساها الجميع.»", "إهداء لحاء الصفصاف"),
      zeichen: item("شارة حاج", "صدفة صغيرة من الرصاص. جاءت من بعيد.", "ما هذه الشارة على قبعتكم؟", "«من القديس يعقوب، من الرصاص. عندي اثنتان، لكن لي قبعة واحدة. خذوها!»", "إهداء شارة الحاج"),
    },
    gifts: {
      "spielmann:brot": gift("«رغيف كامل! إذن ستكون الأغنية قصيرة اليوم. فالغناء صعب والفم ممتلئ.»", "«صارت لخبزكم أغنية. فيها مقطعان. أما الثالث فكنت قد شبعت قبله.»"),
      "hirtenkind:brot": gift("تقسم الفتاة الخبز نصفين. «النصف الكبير للإوز. وإلا غضبت.»", "«الإوز ما زال يعرفكم. سأل عن الخبز. قلت له إن هذا لا يليق.»"),
      "huette:brot": gift("تضعون الخبز فيه. فيبدو المكان على الفور أقل وحشة.", "الوعاء فارغ وممسوح. وإلى جانبه حبة بندق."),
      "schaefer:theriak": gift("«للركبة؟» يقلّب العلبة في يده. «لكن كيف أعرف بعد ذلك متى ينزل المطر؟»", "«العلبة نفعت. لم تعد الطاولة تهتز منذ وضعتها تحتها.»"),
      "wirt:theriak": gift("«ترياق؟ سأضعه بجانب الأباريق الجيدة. هكذا يسأل عنه أحد على الأقل.»", "«الجميع يسأل عن العلبة. ولم يفتحها أحد بعد. هكذا تدوم أطول.»"),
      "moench:rinde": gift("يشمّه ويعبس. «مرّ إلى هذا الحد. لا بد أنه نافع.»", "«لحاؤكم أراح ثلاثة من المرضى. أما الرابع ففضّل الجعة.»"),
      "landsknecht:rinde": gift("«للساق؟ جيد.» ويخبئه. «وهل لديكم شيء للأحلام أيضًا؟»", "«الساق أفضل. ومع ذلك حلمت. لكن في الحلم هذه المرة كان أحدهم يطبخ.»"),
      "wirt:zeichen": gift("«من كل هذا البعد؟ أنا لا أغادر هذا المكان أبدًا.» وتُعلَّق الشارة على مسمار فوق البرميل.", "«منذ عُلّقت الشارة هناك، يحكي لي كل واحد أين كان. لقد سافرت كثيرًا حتى الآن.»"),
    },
  },
  hi: {
    title: "झोला", hint: "रास्ते में लोग आपको जो देते हैं। शायद किसी के काम आए।", empty: "खाली", close: "झोला बंद करें", more: "आगे",
    look: "देखें कि रोटी का क्या हुआ", bowl: "रोटी एक कटोरे में रखें", gast: "“अरे, आप हैं। अंदर आइए।”",
    items: {
      brot: item("रोटी", "कतार की सबसे छोटी। इस बार इजाज़त से।", "क्या रास्ते के लिए एक रोटी मिलेगी?", "“सबसे छोटी ले जाइए। कम से कम इस बार मुझे पता होगा कि वह कहाँ गई।”", "रोटी दे दें"),
      theriak: item("थेरियक की डिबिया", "चौंसठ चीज़ें। उनमें से एक शहद है।", "मुझे एक डिबिया दीजिए।", "“मुफ़्त में? ठीक है। पर जब आप इसे खोलें, तब मैं वहाँ न रहूँ तो अच्छा।”", "थेरियक की डिबिया दे दें"),
      rinde: item("विलो की छाल", "उबालो, पियो, लेट जाओ। आख़िरी बात सब भूल जाते हैं।", "क्या मेरे लिए विलो की छाल का एक टुकड़ा है?", "वह आपके लिए एक टुकड़ा तोड़ती है। “उबालो, पियो, लेट जाओ। आख़िरी बात सब भूल जाते हैं।”", "विलो की छाल दे दें"),
      zeichen: item("तीर्थयात्री का चिह्न", "सीसे की एक छोटी सीप। बहुत दूर से आई है।", "आपकी टोपी पर यह कैसा चिह्न है?", "“संत याकूब के यहाँ का, सीसे का। मेरे पास दो हैं, पर टोपी एक ही। लीजिए!”", "तीर्थयात्री का चिह्न दे दें"),
    },
    gifts: {
      "spielmann:brot": gift("“पूरी रोटी! तब आज गीत छोटा होगा। भरे मुँह से गाना मुश्किल है।”", "“आपकी रोटी पर अब एक गीत है। उसमें दो अंतरे हैं। तीसरे तक मेरा पेट भर चुका था।”"),
      "hirtenkind:brot": gift("लड़की रोटी के दो टुकड़े करती है। “बड़ा वाला हंसों के लिए है। नहीं तो वे रूठ जाते हैं।”", "“हंस आपको अब भी पहचानते हैं। वे रोटी माँग रहे थे। मैंने कहा, ऐसा नहीं करते।”"),
      "huette:brot": gift("आप रोटी उसमें रख देते हैं। जगह तुरंत कम सूनी लगती है।", "कटोरा खाली और पोंछा हुआ है। पास में एक हेज़लनट रखा है।"),
      "schaefer:theriak": gift("“घुटने के लिए?” वह डिबिया को हाथ में घुमाता है। “फिर मुझे कैसे पता चलेगा कि बारिश कब होगी?”", "“डिबिया काम आई। जब से वह मेज़ के नीचे रखी है, मेज़ हिलती नहीं।”"),
      "wirt:theriak": gift("“थेरियक? इसकी जगह अच्छे घड़ों के पास है। कम से कम कोई पूछेगा तो।”", "“सब डिबिया के बारे में पूछते हैं। खोली अब तक किसी ने नहीं। ऐसे ही वह सबसे ज़्यादा चलती है।”"),
      "moench:rinde": gift("वह उसे सूँघता है और मुँह बनाता है। “इतनी कड़वी। ज़रूर फ़ायदा करेगी।”", "“आपकी छाल से तीन बीमारों को आराम मिला। चौथे को बीयर ज़्यादा पसंद थी।”"),
      "landsknecht:rinde": gift("“पैर के लिए? अच्छा।” वह उसे रख लेता है। “क्या सपनों के लिए भी कुछ है?”", "“पैर अब बेहतर है। सपना फिर भी आया। पर इस बार सपने में कोई खाना पका रहा था।”"),
      "wirt:zeichen": gift("“इतनी दूर से? मेरा तो यहाँ से निकलना ही नहीं होता।” चिह्न को पीपे के ऊपर एक कील मिल जाती है।", "“जब से यह चिह्न वहाँ टँगा है, हर कोई मुझे बताता है कि वह कहाँ-कहाँ गया। अब तक मेरी भी लंबी यात्रा हो चुकी है।”"),
    },
  },
  zh: {
    title: "挎包", hint: "路上别人送给您的东西。也许有人用得着。", empty: "空", close: "合上挎包", more: "继续",
    look: "看看面包怎么样了", bowl: "把面包放进一只碗里", gast: "“是您啊。请进。”",
    items: {
      brot: item("面包", "那一排里最小的一个。这回是得到允许的。", "有没有路上吃的面包？", "“拿最小的那个吧。这回我至少知道它去哪儿了。”", "送出面包"),
      theriak: item("一罐底野迦", "六十四种原料。其中一种是蜂蜜。", "给我一罐吧。", "“白送？行。不过您打开的时候，我可不想在场。”", "送出那罐底野迦"),
      rinde: item("柳树皮", "煮了，喝下，躺好。最后一样人人都忘。", "能给我一块柳树皮吗？", "她给您掰下一块。“煮了，喝下，躺好。最后一样人人都忘。”", "送出柳树皮"),
      zeichen: item("朝圣徽章", "一枚小小的铅贝壳。它走过很远的路。", "您帽子上的徽章是什么？", "“圣雅各那儿来的，铅做的。我有两枚，帽子却只有一顶。拿去吧！”", "送出朝圣徽章"),
    },
    gifts: {
      "spielmann:brot": gift("“一整个面包！那今天的歌就短一点。嘴里塞满了可唱不好。”", "“您的面包现在有了一首歌。一共两段。写第三段时我已经太饱了。”"),
      "hirtenkind:brot": gift("小姑娘把面包掰成两半。“大的那半给鹅。不然它们会生气。”", "“鹅还认得您。它们问起面包了。我说这样没礼貌。”"),
      "huette:brot": gift("您把面包放了进去。屋里立刻显得没那么荒凉了。", "碗空了，擦得干干净净。旁边放着一颗榛子。"),
      "schaefer:theriak": gift("“治膝盖的？”他把罐子在手里转了转。“那我可就不知道什么时候下雨了。”", "“那罐子管用。自从垫在桌子底下，桌子就不晃了。”"),
      "wirt:theriak": gift("“底野迦？我把它摆在好酒壶旁边。这样至少有人会问一问。”", "“人人都问起那个罐子。还没有人打开过。这样它才最耐用。”"),
      "moench:rinde": gift("他闻了闻，皱起脸来。“这么苦。一定有用。”", "“您的树皮让三个病人舒服了些。第四个更想喝啤酒。”"),
      "landsknecht:rinde": gift("“治腿的？好。”他收了起来。“您有没有治梦的东西？”", "“腿好些了。梦还是做了。不过这回梦里有人在做饭。”"),
      "wirt:zeichen": gift("“从那么远的地方来？我可从来离不开这儿。”徽章在酒桶上方得到了一枚钉子。", "“自从徽章挂在那儿，人人都给我讲自己去过哪里。如今我也算走过很多地方了。”"),
    },
  },
  ja: {
    title: "肩掛け袋", hint: "道すがら人がくれたもの。誰かの役に立つかもしれません。", empty: "空", close: "袋を閉じる", more: "続ける",
    look: "パンがどうなったか見る", bowl: "パンを器に入れる", gast: "「あなたでしたか。どうぞお入りください。」",
    items: {
      brot: item("パン", "並んだ中でいちばん小さいもの。今回は許しを得て。", "道中のパンを一ついただけますか。", "「いちばん小さいのをどうぞ。今度ばかりは、どこへ行ったか分かりますから。」", "パンを贈る"),
      theriak: item("テリアカの小箱", "六十四の材料。そのうち一つは蜂蜜。", "一箱ください。", "「ただで？ いいでしょう。ただし、開けるときにはそばにいたくありません。」", "テリアカの小箱を贈る"),
      rinde: item("柳の皮", "煮て、飲んで、横になる。最後をみんな忘れる。", "柳の皮を少し分けてもらえますか。", "彼女は一切れ折ってくれます。「煮て、飲んで、横になる。最後をみんな忘れるんです。」", "柳の皮を贈る"),
      zeichen: item("巡礼のしるし", "鉛の小さな貝。遠くから旅してきた。", "帽子のそのしるしは何ですか。", "「聖ヤコブのもので、鉛です。二つあるのに、帽子は一つ。どうぞ！」", "巡礼のしるしを贈る"),
    },
    gifts: {
      "spielmann:brot": gift("「パンを丸ごと！ では今日の歌は短めに。口がいっぱいだと歌いにくいので。」", "「あなたのパンの歌ができました。二番まであります。三番を作るには満腹すぎました。」"),
      "hirtenkind:brot": gift("女の子はパンを二つに割ります。「大きいほうはガチョウの。じゃないと、すねるの。」", "「ガチョウがまだあなたを覚えてるよ。パンはないのって聞いてた。お行儀が悪いって言っておいた。」"),
      "huette:brot": gift("あなたはパンを入れます。たちまち、少しだけ寂しくなくなりました。", "器は空で、きれいに拭かれています。そばにハシバミの実が一つあります。"),
      "schaefer:theriak": gift("「膝にかね？」彼は小箱を手の中で回します。「それじゃ、いつ雨が降るか分からなくなる。」", "「あの小箱は効いたよ。下に敷いてから、机がぐらつかない。」"),
      "wirt:theriak": gift("「テリアカ？ いい壺の隣に置きましょう。少なくとも誰かが尋ねてくれます。」", "「みんなあの小箱のことを聞きます。まだ誰も開けていません。それがいちばん長持ちします。」"),
      "moench:rinde": gift("彼は匂いをかいで顔をしかめます。「これほど苦い。きっと効くでしょう。」", "「あなたの皮で、三人の病人が楽になりました。四人目はビールのほうがいいと。」"),
      "landsknecht:rinde": gift("「脚にか？ ありがたい。」彼はそれをしまいます。「夢に効くものもあるか？」", "「脚はよくなった。それでも夢は見た。だが今度は、夢の中で誰かが料理をしていた。」"),
      "wirt:zeichen": gift("「そんな遠くから？ ここを離れたことなどありません。」しるしは樽の上の釘に掛けられました。", "「しるしをあそこに掛けてから、みんなが行った先の話をしてくれます。おかげで、ずいぶん旅をしました。」"),
    },
  },
};
