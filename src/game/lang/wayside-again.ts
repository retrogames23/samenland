import type { Lang } from "../i18n";
import type { WayKey } from "../wayside";
import { WAYSIDE_TEXT } from "./wayside";
import { HUT_TEXT } from "./forest-hut";

/**
 * The theriac pedlar, and what wayside figures say when they meet the mayor again (WAY_AGAIN in ../wayside.ts).
 * No line addresses the mayor as a man or a woman. Sources and limits for the theriac trade: docs/heimatwissen.md.
 */
export type WayLine = { say: string; ask?: string };
type Lines = Record<string, WayLine>;
type More = { theriak: { title: string; nodes: Lines }; again: Partial<Record<WayKey, Lines>> };

export const WAYSIDE_MORE: Record<Lang, More> = {
  de: {
    theriak: {
      title: "Der Theriakkrämer",
      nodes: {
        start: { say: "Ein Mann mit einem Kasten voll kleiner Büchsen übt am leeren Weg seinen Ruf. „Theriak! Echter Theriak aus Venedig! Gegen Gift, Gicht und Melancholie!“ Da bemerkt er Euch. „Und gegen Amtssorgen.“" },
        inhalt: { ask: "Was ist darin?", say: "„Vierundsechzig Zutaten.“" },
        drei: { ask: "Nennt mir drei davon.", say: "„Honig.“ Er überlegt. „Und dann wird es ein Geheimnis.“" },
        probe: { ask: "Nehmt selbst einen Löffel.", say: "„Ich bin ja gesund. Das wäre Verschwendung.“" },
        dulden: { ask: "Verkauft ihn, aber versprecht keine Wunder.", say: "„Nur Linderung. Was man mir glaubt, dafür kann ich nichts.“" },
        fort: { ask: "Macht um mein Dorf einen Bogen.", say: "„Ein gesundes Dorf ist für mich ohnehin ein verlorener Tag.“" },
        r1: { say: "Der Theriakkrämer hebt beide Hände, noch ehe Ihr etwas sagt. „Keine Wunder, ich weiß es noch. Seither verkaufe ich schlechter und schlafe besser.“" },
        r1a: { ask: "Hat es denn jemandem geholfen?", say: "„Einer Witwe. Sie hatte beim Anstehen endlich jemanden zum Reden.“" },
        r2: { say: "Der Theriakkrämer klappt hastig seinen Kasten zu. „Ihr wieder. Ich gehe nur durch. Die Büchse hier ist für den Eigenbedarf.“" },
        r2a: { ask: "Seid Ihr denn krank?", say: "„Noch nicht. Ich beuge vor.“ Er betrachtet die Büchse und steckt sie ungeöffnet wieder ein." },
      },
    },
    again: {
      pilger: {
        r1: { say: "Der Wanderer mit der Jakobsmuschel bleibt stehen. „Ihr seid es! Euer Wasser hat mich bis Wilsnack getragen. Dort habe ich für Euch ein Licht angezündet, ein kleines. Das große war mir zu teuer.“" },
        r1a: { ask: "War die Reise die Mühe wert?", say: "„Die Blasen sind vergangen, der Frieden ist geblieben. Umgekehrt wäre es schlimmer.“" },
      },
      kraeuter: {
        r1: { say: "Die Kräuterfrau stellt ihren Korb ab. „Euer gutes Wort habe ich nicht vergessen. Neulich fragte einer, wer mich denn schützt. Ich nannte Euer Dorf, da wurde er höflich.“" },
        r1a: { ask: "Wo wachsen denn nun Eure Kräuter?", say: "Sie lächelt. „Dort, wo Ihr gerade steht.“ Ihr zieht vorsichtig den Fuß zurück." },
      },
      fuhrmann: {
        r1: { say: "Der Fuhrmann hält seinen Wagen an und klopft auf das Rad. „Seht her, es hält! Ich habe überall erzählt, wer da mit angefasst hat. In Uelzen hat es mir keiner geglaubt.“" },
        r1a: { ask: "Und das Schiff nach Bergen?", say: "„Hatte Gegenwind und lag noch im Hafen. So gut hat mir schlechtes Wetter noch nie getan.“" },
      },
      hirtenkind: {
        r1: { say: "Das Mädchen mit der Gerte winkt schon von weitem. „Ich hab mich gar nicht verlaufen! Ich geh jetzt immer dem Turm nach. Nur die Gänse wollen das nicht lernen.“" },
        r1a: { ask: "Hat die Mutter geschimpft?", say: "„Erst ja, dann hat sie mich gedrückt, dann wieder ja.“ Sie zählt ihre Gänse und kommt auf eine zu viel." },
      },
      koehler: {
        r1: { say: "Der Köhler tritt aus dem Rauch, das Gesicht gewaschen bis zum Kinn. „Ich wollte in Euer Dorf, wie versprochen. Am Bach habe ich dann gemerkt, wie kalt er ist.“" },
        r1a: { ask: "Kommt auch ungewaschen.", say: "„Das sagt Ihr jetzt. Wartet, bis ich auf Eurer Kirchenbank gesessen habe.“" },
      },
      brief: {
        r1: { say: "Der Kaufmannsdiener sucht schon wieder im Gras. „Ihr! Beim letzten Mal gabt Ihr mir den Brief gleich zurück. Ihr habt nicht zufällig …?“ Der Brief liegt neben seinem Schuh." },
        r1a: { ask: "Schaut einmal neben Euren Schuh.", say: "Er hebt ihn auf und wird rot. „Den nächsten will mein Meister mir ans Hemd nähen lassen.“" },
        r2: { say: "Der Kaufmannsdiener sucht wieder im Gras, sieht Euch und seufzt. „Ihr seid das mit dem Siegel. Ein Schiff und drei Sterne, ich kann es inzwischen auswendig.“ Der Brief liegt neben seinem Schuh." },
        r2a: { ask: "Und was ist neben dem Schiff?", say: "„Nichts!“ Er hebt den Brief auf und sieht nach. „Ein Fettfleck. Der ist von mir.“" },
      },
    },
  },
  en: {
    theriak: {
      title: "The Theriac Pedlar",
      nodes: {
        start: { say: "A man with a case full of little tins is practising his cry on the empty road. “Theriac! True theriac from Venice! For poison, gout and melancholy!” Then he notices you. “And for the cares of office.”" },
        inhalt: { ask: "What is in it?", say: "“Sixty-four ingredients.”" },
        drei: { ask: "Name me three of them.", say: "“Honey.” He thinks. “After that it becomes a secret.”" },
        probe: { ask: "Take a spoonful yourself.", say: "“But I am in good health. It would be a waste.”" },
        dulden: { ask: "Sell it, but promise no miracles.", say: "“Only relief. What people choose to believe is no fault of mine.”" },
        fort: { ask: "Give my village a wide berth.", say: "“A healthy village is a wasted day for me anyway.”" },
        r1: { say: "The theriac pedlar raises both hands before you can say a word. “No miracles, I remember. Since then I sell less and sleep better.”" },
        r1a: { ask: "Has it helped anyone?", say: "“One widow. Waiting in line, she finally had someone to talk to.”" },
        r2: { say: "The theriac pedlar hastily snaps his case shut. “You again. I am only passing through. This tin is for my own use.”" },
        r2a: { ask: "Are you ill, then?", say: "“Not yet. I am taking precautions.” He looks at the tin and puts it away unopened." },
      },
    },
    again: {
      pilger: {
        r1: { say: "The traveller with the scallop shell stops. “It is you! Your water carried me all the way to Wilsnack. I lit a candle for you there, a small one. The large one was too dear.”" },
        r1a: { ask: "Was the journey worth the trouble?", say: "“The blisters have gone and the peace has stayed. The other way round would be worse.”" },
      },
      kraeuter: {
        r1: { say: "The herb woman sets down her basket. “I have not forgotten your kind word. The other day a man asked who protects me. I named your village, and he turned polite.”" },
        r1a: { ask: "So where do your herbs grow?", say: "She smiles. “Just where you are standing.” You carefully draw back your foot." },
      },
      fuhrmann: {
        r1: { say: "The carter halts his wagon and pats the wheel. “Look, it holds! I have told everyone who lent me a hand. In Uelzen nobody believed me.”" },
        r1a: { ask: "And the ship to Bergen?", say: "“Had a headwind and was still in port. Bad weather has never done me so much good.”" },
      },
      hirtenkind: {
        r1: { say: "The girl with the switch waves from afar. “I'm not lost at all! I always follow the tower now. Only the geese won't learn it.”" },
        r1a: { ask: "Did your mother scold you?", say: "“First yes, then she hugged me, then yes again.” She counts her geese and ends up with one too many." },
      },
      koehler: {
        r1: { say: "The charcoal burner steps out of the smoke, his face washed down to the chin. “I meant to come to your village, as promised. Then at the brook I noticed how cold it is.”" },
        r1a: { ask: "Come unwashed, then.", say: "“You say that now. Wait until I have sat on your church bench.”" },
      },
      brief: {
        r1: { say: "The merchant's servant is searching the grass again. “You! Last time you gave me the letter straight back. You haven't by any chance …?” The letter lies beside his shoe." },
        r1a: { ask: "Look beside your shoe.", say: "He picks it up and blushes. “My master wants the next one sewn to my shirt.”" },
        r2: { say: "The merchant's servant is searching the grass again, sees you and sighs. “You are the one with the seal. A ship and three stars, I know it by heart now.” The letter lies beside his shoe." },
        r2a: { ask: "And what is next to the ship?", say: "“Nothing!” He picks up the letter and looks. “A grease spot. That one is mine.”" },
      },
    },
  },
  fr: {
    theriak: {
      title: "Le marchand de thériaque",
      nodes: {
        start: { say: "Un homme portant un coffret plein de petites boîtes répète son boniment sur le chemin désert. « Thériaque ! Vraie thériaque de Venise ! Contre le poison, la goutte et la mélancolie ! » Puis il vous aperçoit. « Et contre les soucis de la charge. »" },
        inhalt: { ask: "Qu'y a-t-il dedans ?", say: "« Soixante-quatre ingrédients. »" },
        drei: { ask: "Citez-m'en trois.", say: "« Du miel. » Il réfléchit. « Ensuite, cela devient un secret. »" },
        probe: { ask: "Prenez-en donc une cuillerée.", say: "« Mais je me porte bien. Ce serait du gâchis. »" },
        dulden: { ask: "Vendez-la, mais ne promettez pas de miracles.", say: "« Un soulagement, rien de plus. Ce que les gens veulent croire, je n'y peux rien. »" },
        fort: { ask: "Faites un détour pour éviter mon village.", say: "« Un village en bonne santé est de toute façon une journée perdue pour moi. »" },
        r1: { say: "Le marchand de thériaque lève les deux mains avant même que vous parliez. « Pas de miracles, je m'en souviens. Depuis, je vends moins et je dors mieux. »" },
        r1a: { ask: "A-t-elle aidé quelqu'un ?", say: "« Une veuve. En faisant la queue, elle a enfin trouvé à qui parler. »" },
        r2: { say: "Le marchand de thériaque referme son coffret à la hâte. « Encore vous. Je ne fais que passer. Cette boîte est pour mon usage personnel. »" },
        r2a: { ask: "Seriez-vous malade ?", say: "« Pas encore. Je prends les devants. » Il regarde la boîte et la range sans l'ouvrir." },
      },
    },
    again: {
      pilger: {
        r1: { say: "Le voyageur à la coquille s'arrête. « C'est vous ! Votre eau m'a porté jusqu'à Wilsnack. J'y ai allumé un cierge pour vous, un petit. Le grand était trop cher. »" },
        r1a: { ask: "Le voyage en valait-il la peine ?", say: "« Les ampoules sont parties, la paix est restée. L'inverse serait pire. »" },
      },
      kraeuter: {
        r1: { say: "L'herboriste pose son panier. « Je n'ai pas oublié votre bonne parole. L'autre jour, un homme m'a demandé qui me protège. J'ai nommé votre village, et il est devenu poli. »" },
        r1a: { ask: "Où poussent donc vos herbes ?", say: "Elle sourit. « Juste là où vous êtes. » Vous retirez le pied avec précaution." },
      },
      fuhrmann: {
        r1: { say: "Le charretier arrête son chariot et tapote la roue. « Voyez, elle tient ! J'ai raconté partout qui m'a prêté main-forte. À Uelzen, personne ne m'a cru. »" },
        r1a: { ask: "Et le navire pour Bergen ?", say: "« Il avait le vent contraire et se trouvait encore au port. Jamais le mauvais temps ne m'a fait autant de bien. »" },
      },
      hirtenkind: {
        r1: { say: "La fillette à la baguette vous fait signe de loin. « Je ne suis pas perdue du tout ! Maintenant, je suis toujours le clocher. Il n'y a que les oies qui ne veulent pas apprendre. »" },
        r1a: { ask: "Ta mère t'a-t-elle grondée ?", say: "« D'abord oui, puis elle m'a serrée dans ses bras, puis encore oui. » Elle compte ses oies et en trouve une de trop." },
      },
      koehler: {
        r1: { say: "Le charbonnier sort de la fumée, le visage lavé jusqu'au menton. « Je voulais venir dans votre village, comme promis. Mais au ruisseau, j'ai senti combien l'eau était froide. »" },
        r1a: { ask: "Venez donc sans vous laver.", say: "« Vous dites cela maintenant. Attendez que je me sois assis sur votre banc d'église. »" },
      },
      brief: {
        r1: { say: "Le valet du marchand fouille encore l'herbe. « Vous ! La dernière fois, vous m'avez rendu la lettre aussitôt. Vous n'auriez pas, par hasard… ? » La lettre est à côté de son soulier." },
        r1a: { ask: "Regardez à côté de votre soulier.", say: "Il la ramasse en rougissant. « Mon maître veut faire coudre la prochaine à ma chemise. »" },
        r2: { say: "Le valet du marchand fouille encore l'herbe, vous voit et soupire. « C'est vous, pour le sceau. Un navire et trois étoiles, je le sais par cœur à présent. » La lettre est à côté de son soulier." },
        r2a: { ask: "Et qu'y a-t-il à côté du navire ?", say: "« Rien ! » Il ramasse la lettre et regarde. « Une tache de graisse. Celle-là est de moi. »" },
      },
    },
  },
  es: {
    theriak: {
      title: "El vendedor de triaca",
      nodes: {
        start: { say: "Un hombre con una caja llena de botecillos ensaya su pregón en el camino desierto. «¡Triaca! ¡Auténtica triaca de Venecia! ¡Contra el veneno, la gota y la melancolía!» Entonces repara en vos. «Y contra las preocupaciones del cargo.»" },
        inhalt: { ask: "¿Qué lleva dentro?", say: "«Sesenta y cuatro ingredientes.»" },
        drei: { ask: "Nombradme tres.", say: "«Miel.» Se queda pensando. «Y a partir de ahí es un secreto.»" },
        probe: { ask: "Tomad vos una cucharada.", say: "«Pero si estoy sano. Sería un desperdicio.»" },
        dulden: { ask: "Vendedla, pero no prometáis milagros.", say: "«Solo alivio. De lo que la gente quiera creer no tengo yo la culpa.»" },
        fort: { ask: "Dad un rodeo para evitar mi pueblo.", say: "«De todos modos, un pueblo sano es para mí un día perdido.»" },
        r1: { say: "El vendedor de triaca levanta ambas manos antes de que digáis nada. «Nada de milagros, lo recuerdo. Desde entonces vendo menos y duermo mejor.»" },
        r1a: { ask: "¿Y ha ayudado a alguien?", say: "«A una viuda. Haciendo cola encontró por fin con quién hablar.»" },
        r2: { say: "El vendedor de triaca cierra la caja a toda prisa. «Otra vez vos. Solo estoy de paso. Este bote es para uso propio.»" },
        r2a: { ask: "¿Acaso estáis enfermo?", say: "«Todavía no. Me adelanto.» Mira el bote y lo guarda sin abrirlo." },
      },
    },
    again: {
      pilger: {
        r1: { say: "El caminante de la concha se detiene. «¡Sois vos! Vuestra agua me llevó hasta Wilsnack. Allí encendí una vela por vos, una pequeña. La grande era demasiado cara.»" },
        r1a: { ask: "¿Mereció la pena el viaje?", say: "«Las ampollas se han ido y la paz se ha quedado. Al revés sería peor.»" },
      },
      kraeuter: {
        r1: { say: "La herbolaria deja su cesta en el suelo. «No he olvidado vuestra buena palabra. Hace poco uno me preguntó quién me protege. Nombré vuestro pueblo y se volvió cortés.»" },
        r1a: { ask: "¿Y dónde crecen vuestras hierbas?", say: "Ella sonríe. «Justo donde estáis.» Retiráis el pie con cuidado." },
      },
      fuhrmann: {
        r1: { say: "El carretero detiene su carro y da unas palmadas a la rueda. «¡Mirad, aguanta! He contado por todas partes quién me echó una mano. En Uelzen no me creyó nadie.»" },
        r1a: { ask: "¿Y el barco a Bergen?", say: "«Tenía viento en contra y seguía en el puerto. Nunca me ha venido tan bien el mal tiempo.»" },
      },
      hirtenkind: {
        r1: { say: "La niña de la vara saluda desde lejos. «¡No me he perdido! Ahora sigo siempre la torre. Solo las ocas no quieren aprenderlo.»" },
        r1a: { ask: "¿Te riñó tu madre?", say: "«Primero sí, luego me abrazó y luego otra vez sí.» Cuenta las ocas y le sale una de más." },
      },
      koehler: {
        r1: { say: "El carbonero sale del humo con la cara lavada hasta la barbilla. «Quería ir a vuestro pueblo, como prometí. Pero en el arroyo noté lo fría que está el agua.»" },
        r1a: { ask: "Venid aunque sea sin lavaros.", say: "«Eso lo decís ahora. Esperad a que me haya sentado en el banco de vuestra iglesia.»" },
      },
      brief: {
        r1: { say: "El criado del mercader vuelve a buscar entre la hierba. «¡Vos! La última vez me devolvisteis la carta enseguida. ¿No habréis visto por casualidad…?» La carta está junto a su zapato." },
        r1a: { ask: "Mirad junto a vuestro zapato.", say: "La recoge y se sonroja. «La próxima, mi amo quiere que me la cosan a la camisa.»" },
        r2: { say: "El criado del mercader vuelve a buscar entre la hierba, os ve y suspira. «Vos sois quien miró el sello. Un barco y tres estrellas, ya me lo sé de memoria.» La carta está junto a su zapato." },
        r2a: { ask: "¿Y qué hay junto al barco?", say: "«¡Nada!» Recoge la carta y mira. «Una mancha de grasa. Esa es mía.»" },
      },
    },
  },
  ar: {
    theriak: {
      title: "بائع الترياق",
      nodes: {
        start: { say: "رجل يحمل صندوقًا مليئًا بعلب صغيرة يتدرّب على ندائه في الطريق الخالي. «ترياق! ترياق أصلي من البندقية! ضد السم والنقرس والكآبة!» ثم ينتبه إلى وجودكم. «وضد هموم المنصب.»" },
        inhalt: { ask: "ماذا يوجد فيه؟", say: "«أربعة وستون مكوّنًا.»" },
        drei: { ask: "اذكر لي ثلاثة منها.", say: "«عسل.» يفكّر قليلًا. «وبعد ذلك يصبح الأمر سرًّا.»" },
        probe: { ask: "خذ أنت ملعقة منه.", say: "«لكنني بصحة جيدة. سيكون ذلك تبذيرًا.»" },
        dulden: { ask: "بِعه، لكن لا تَعِد بالمعجزات.", say: "«تخفيف للألم لا أكثر. أما ما يصدّقه الناس فلا ذنب لي فيه.»" },
        fort: { ask: "ابتعد عن قريتي.", say: "«القرية السليمة يوم ضائع بالنسبة إليّ على أي حال.»" },
        r1: { say: "يرفع بائع الترياق يديه قبل أن تقولوا شيئًا. «لا معجزات، ما زلت أذكر. منذ ذلك الحين أبيع أقل وأنام أفضل.»" },
        r1a: { ask: "وهل أفاد أحدًا؟", say: "«أرملة واحدة. وجدت أخيرًا في طابور الانتظار من تتحدث إليه.»" },
        r2: { say: "يغلق بائع الترياق صندوقه على عجل. «أنتم مجددًا. أنا عابر فحسب. هذه العلبة لاستعمالي الخاص.»" },
        r2a: { ask: "هل أنت مريض إذن؟", say: "«ليس بعد. أنا أحتاط.» ينظر إلى العلبة ثم يعيدها دون أن يفتحها." },
      },
    },
    again: {
      pilger: {
        r1: { say: "يتوقف المسافر ذو الصدفة. «هذا أنتم! ماؤكم حملني حتى فيلسناك. أشعلت لكم هناك شمعة، شمعة صغيرة. فالكبيرة كانت غالية عليّ.»" },
        r1a: { ask: "هل استحقت الرحلة العناء؟", say: "«زالت البثور وبقي السلام. ولو كان العكس لكان أسوأ.»" },
      },
      kraeuter: {
        r1: { say: "تضع امرأة الأعشاب سلّتها. «لم أنسَ كلمتكم الطيبة. سألني أحدهم مؤخرًا من يحميني. ذكرت قريتكم فصار مهذّبًا.»" },
        r1a: { ask: "وأين تنمو أعشابك إذن؟", say: "تبتسم. «حيث تقفون الآن تمامًا.» فتسحبون القدم بحذر." },
      },
      fuhrmann: {
        r1: { say: "يوقف سائق العربة عربته ويربّت على العجلة. «انظروا، إنها صامدة! حكيت في كل مكان من مدّ لي يد العون. في أولتسن لم يصدّقني أحد.»" },
        r1a: { ask: "والسفينة إلى بيرغن؟", say: "«كانت الريح تعاكسها وكانت لا تزال في الميناء. لم ينفعني الطقس السيئ من قبل بهذا القدر.»" },
      },
      hirtenkind: {
        r1: { say: "تلوّح الفتاة ذات العصا من بعيد. «لم أضِع أبدًا! صرت أتبع البرج دائمًا. الإوز وحده لا يريد أن يتعلم.»" },
        r1a: { ask: "هل وبّختك أمك؟", say: "«أولًا نعم، ثم عانقتني، ثم نعم مرة أخرى.» تعدّ إوزّها فتجد واحدة زائدة." },
      },
      koehler: {
        r1: { say: "يخرج صانع الفحم من الدخان ووجهه مغسول حتى الذقن. «أردت المجيء إلى قريتكم كما وعدت. لكنني عند الجدول أدركت كم هو بارد.»" },
        r1a: { ask: "تعال ولو دون اغتسال.", say: "«تقولون ذلك الآن. انتظروا حتى أجلس على مقعد كنيستكم.»" },
      },
      brief: {
        r1: { say: "خادم التاجر يبحث في العشب من جديد. «أنتم! في المرة الماضية أعدتم إليّ الرسالة فورًا. ألم تروا بالمصادفة…؟» الرسالة ملقاة بجانب حذائه." },
        r1a: { ask: "انظر بجانب حذائك.", say: "يلتقطها ويحمرّ وجهه. «يريد سيدي أن تُخاط الرسالة القادمة بقميصي.»" },
        r2: { say: "خادم التاجر يبحث في العشب من جديد، فيراكم ويتنهد. «أنتم من تفحّص الختم. سفينة وثلاث نجوم، صرت أحفظه عن ظهر قلب.» الرسالة ملقاة بجانب حذائه." },
        r2a: { ask: "وماذا يوجد بجانب السفينة؟", say: "«لا شيء!» يلتقط الرسالة وينظر. «بقعة دهن. هذه مني.»" },
      },
    },
  },
  hi: {
    theriak: {
      title: "थेरियाक बेचने वाला",
      nodes: {
        start: { say: "छोटी-छोटी डिब्बियों से भरी पेटी लिए एक आदमी सूने रास्ते पर अपनी पुकार का अभ्यास कर रहा है। “थेरियाक! वेनिस का असली थेरियाक! ज़हर, गठिया और उदासी के लिए!” तभी उसकी नज़र आप पर पड़ती है। “और पद की चिंताओं के लिए भी।”" },
        inhalt: { ask: "इसमें क्या है?", say: "“चौंसठ चीज़ें।”" },
        drei: { ask: "उनमें से तीन बताइए।", say: "“शहद।” वह सोचता है। “उसके बाद यह राज़ है।”" },
        probe: { ask: "एक चम्मच आप खुद लीजिए।", say: "“मैं तो स्वस्थ हूँ। यह बरबादी होगी।”" },
        dulden: { ask: "बेचिए, पर चमत्कार का वादा मत कीजिए।", say: "“सिर्फ़ राहत। लोग जो मान लें, उसमें मेरा क्या दोष।”" },
        fort: { ask: "मेरे गाँव से दूर रहिए।", say: "“स्वस्थ गाँव वैसे भी मेरे लिए बेकार गया दिन है।”" },
        r1: { say: "आपके कुछ कहने से पहले ही थेरियाक बेचने वाला दोनों हाथ उठा देता है। “कोई चमत्कार नहीं, मुझे याद है। तब से बिक्री कम है और नींद अच्छी।”" },
        r1a: { ask: "क्या इससे किसी को फ़ायदा हुआ?", say: "“एक विधवा को। कतार में खड़े-खड़े उसे आखिर कोई बात करने वाला मिल गया।”" },
        r2: { say: "थेरियाक बेचने वाला झट से पेटी बंद कर देता है। “फिर आप। मैं बस गुज़र रहा हूँ। यह डिब्बी मेरे अपने लिए है।”" },
        r2a: { ask: "तो क्या आप बीमार हैं?", say: "“अभी नहीं। पहले से सावधानी रखता हूँ।” वह डिब्बी को देखता है और बिना खोले वापस रख लेता है।" },
      },
    },
    again: {
      pilger: {
        r1: { say: "सीप वाला यात्री रुक जाता है। “अरे, आप! आपके पानी ने मुझे विल्सनाक तक पहुँचा दिया। वहाँ मैंने आपके लिए एक मोमबत्ती जलाई, छोटी वाली। बड़ी मेरे लिए महँगी थी।”" },
        r1a: { ask: "क्या यात्रा इतनी मेहनत के लायक थी?", say: "“छाले चले गए, शांति रह गई। उल्टा होता तो बुरा होता।”" },
      },
      kraeuter: {
        r1: { say: "जड़ी-बूटी वाली अपनी टोकरी नीचे रखती है। “आपके भले शब्द मैं भूली नहीं। हाल में किसी ने पूछा कि मेरी रक्षा कौन करता है। मैंने आपके गाँव का नाम लिया तो वह शिष्ट हो गया।”" },
        r1a: { ask: "तो आपकी जड़ी-बूटियाँ कहाँ उगती हैं?", say: "वह मुस्कुराती है। “ठीक वहीं, जहाँ आपके पैर हैं।” आप सावधानी से पैर पीछे खींचते हैं।" },
      },
      fuhrmann: {
        r1: { say: "गाड़ीवान गाड़ी रोककर पहिए को थपथपाता है। “देखिए, टिका हुआ है! मैंने हर जगह बताया कि किसने हाथ बँटाया था। उएल्त्सेन में किसी ने यकीन नहीं किया।”" },
        r1a: { ask: "और बर्गेन जाने वाला जहाज़?", say: "“हवा उल्टी थी, वह अब भी बंदरगाह में था। खराब मौसम ने मेरा इतना भला कभी नहीं किया।”" },
      },
      hirtenkind: {
        r1: { say: "छड़ी वाली लड़की दूर से ही हाथ हिलाती है। “मैं बिल्कुल नहीं भटकी! अब मैं हमेशा मीनार की ओर चलती हूँ। बस हंस ही सीखना नहीं चाहते।”" },
        r1a: { ask: "क्या माँ ने डाँटा?", say: "“पहले हाँ, फिर गले लगाया, फिर दोबारा हाँ।” वह अपने हंस गिनती है और एक ज़्यादा निकलता है।" },
      },
      koehler: {
        r1: { say: "कोयला बनाने वाला धुएँ से निकलता है, चेहरा ठुड्डी तक धुला हुआ। “वादे के मुताबिक मैं आपके गाँव आना चाहता था। पर नाले पर पता चला कि पानी कितना ठंडा है।”" },
        r1a: { ask: "बिना नहाए ही आ जाइए।", say: "“यह आप अभी कह रहे हैं। ज़रा मुझे आपके गिरजाघर की बेंच पर बैठ लेने दीजिए।”" },
      },
      brief: {
        r1: { say: "व्यापारी का नौकर फिर घास में ढूँढ़ रहा है। “आप! पिछली बार आपने पत्र तुरंत लौटा दिया था। कहीं आपने फिर से…?” पत्र उसके जूते के पास पड़ा है।" },
        r1a: { ask: "ज़रा अपने जूते के पास देखिए।", say: "वह उसे उठाता है और शरमा जाता है। “मालिक अगला पत्र मेरी कमीज़ पर सिलवाना चाहते हैं।”" },
        r2: { say: "व्यापारी का नौकर फिर घास में ढूँढ़ रहा है, आपको देखकर आह भरता है। “मुहर जाँचने वाले आप ही थे न। एक जहाज़ और तीन तारे, अब मुझे ज़बानी याद है।” पत्र उसके जूते के पास पड़ा है।" },
        r2a: { ask: "और जहाज़ के बगल में क्या है?", say: "“कुछ नहीं!” वह पत्र उठाकर देखता है। “चिकनाई का दाग। यह मेरा है।”" },
      },
    },
  },
  zh: {
    theriak: {
      title: "解毒膏小贩",
      nodes: {
        start: { say: "一个背着满箱小罐的男人正在空荡荡的路上练习吆喝。“底野迦！正宗威尼斯底野迦解毒膏！专治中毒、痛风和忧郁！”这时他注意到了您。“还治公务烦恼。”" },
        inhalt: { ask: "里面有什么？", say: "“六十四种配料。”" },
        drei: { ask: "说出三种来。", say: "“蜂蜜。”他想了想。“再往下就是秘密了。”" },
        probe: { ask: "您自己先吃一勺。", say: "“我身体好着呢，那就浪费了。”" },
        dulden: { ask: "可以卖，但别许诺奇迹。", say: "“只说能缓解。别人要信什么，可怪不得我。”" },
        fort: { ask: "请绕开我的村子。", say: "“反正健康的村子对我来说就是白跑一天。”" },
        r1: { say: "您还没开口，解毒膏小贩就举起了双手。“不许诺奇迹，我还记得。从那以后，我卖得少了，睡得好了。”" },
        r1a: { ask: "那它帮到过谁吗？", say: "“一位寡妇。她排队时终于有人陪她说话了。”" },
        r2: { say: "解毒膏小贩急忙合上箱子。“又是您。我只是路过。这一罐是我自己用的。”" },
        r2a: { ask: "您病了吗？", say: "“还没有，我这是预防。”他看了看罐子，没打开又收了回去。" },
      },
    },
    again: {
      pilger: {
        r1: { say: "佩着扇贝壳的旅人停下脚步。“是您！您的水一直支撑我走到了维尔斯纳克。我在那里为您点了一支蜡烛，小的那种。大的太贵了。”" },
        r1a: { ask: "这趟路走得值吗？", say: "“水泡消了，平静留下了。要是反过来就糟了。”" },
      },
      kraeuter: {
        r1: { say: "采药妇人放下篮子。“您的好话我没有忘。前些天有人问谁在保护我，我说了您村子的名字，他就客气起来了。”" },
        r1a: { ask: "那您的草药长在哪儿呢？", say: "她微微一笑。“就在您站的地方。”您小心地把脚收了回来。" },
      },
      fuhrmann: {
        r1: { say: "车夫停下车，拍了拍轮子。“您看，还结实着呢！我到处讲是谁搭了把手。在于尔岑，没有一个人信我。”" },
        r1a: { ask: "那去卑尔根的船呢？", say: "“碰上逆风，还停在港里。坏天气从没这样帮过我。”" },
      },
      hirtenkind: {
        r1: { say: "拿着枝条的小姑娘老远就挥手。“我没有迷路！我现在总是朝着塔楼走。就是鹅不肯学。”" },
        r1a: { ask: "妈妈骂你了吗？", say: "“先骂了，然后抱了我，然后又骂了。”她数了数鹅，结果多出一只。" },
      },
      koehler: {
        r1: { say: "烧炭人从烟里走出来，脸只洗到下巴。“我本想照约定去您的村子。可到了溪边，才发现水有多冷。”" },
        r1a: { ask: "不洗也可以来。", say: "“您现在这么说。等我坐过您村里教堂的长凳再说吧。”" },
      },
      brief: {
        r1: { say: "商人的仆人又在草丛里翻找。“是您！上次您马上就把信还给了我。您该不会碰巧……？”信就躺在他的鞋边。" },
        r1a: { ask: "看看您的鞋边。", say: "他捡起信，脸红了。“主人说，下一封要缝在我的衬衫上。”" },
        r2: { say: "商人的仆人又在草丛里翻找，看见您便叹了口气。“您就是查看封印的那位。一艘船、三颗星，我现在都背下来了。”信就躺在他的鞋边。" },
        r2a: { ask: "那船旁边是什么？", say: "“什么也没有！”他捡起信看了看。“一块油渍。那是我弄的。”" },
      },
    },
  },
  ja: {
    theriak: {
      title: "テリアカ売り",
      nodes: {
        start: { say: "小さな缶の詰まった箱を抱えた男が、誰もいない道で呼び声の稽古をしている。「テリアカ！ヴェネツィアの本物のテリアカだよ！毒に、痛風に、憂鬱に！」そこであなたに気づく。「それから、お役目の気苦労にも」" },
        inhalt: { ask: "何が入っているのですか。", say: "「六十四種の材料です」" },
        drei: { ask: "そのうち三つを挙げてください。", say: "「蜂蜜」男は考え込む。「そこから先は秘密でして」" },
        probe: { ask: "ご自分で一さじどうぞ。", say: "「私は元気ですから。もったいない」" },
        dulden: { ask: "売ってもよいが、奇跡は約束しないこと。", say: "「楽になる、とだけ申します。人が何を信じるかは、私のせいではありません」" },
        fort: { ask: "私の村には近づかないでください。", say: "「健やかな村など、どのみち私には無駄足です」" },
        r1: { say: "あなたが口を開く前に、テリアカ売りは両手を上げる。「奇跡はなし、覚えておりますとも。あれ以来、売れ行きは落ちましたが、よく眠れます」" },
        r1a: { ask: "それで、誰かの役に立ちましたか。", say: "「やもめがひとり。列に並んでいるあいだに、やっと話し相手が見つかったそうで」" },
        r2: { say: "テリアカ売りは慌てて箱を閉じる。「またあなたですか。通りかかっただけです。この缶は自分用でして」" },
        r2a: { ask: "では、ご病気なのですか。", say: "「まだです。用心しているのです」男は缶を眺め、開けずにしまい込む。" },
      },
    },
    again: {
      pilger: {
        r1: { say: "帆立貝をつけた旅人が足を止める。「あなたでしたか！あの水のおかげでヴィルスナックまで歩けました。あちらであなたのために灯をともしました。小さいほうです。大きいのは高くて」" },
        r1a: { ask: "旅の苦労に見合いましたか。", say: "「まめは消え、安らぎは残りました。逆だったら困ります」" },
      },
      kraeuter: {
        r1: { say: "薬草摘みの女が籠を下ろす。「あなたの優しいお言葉、忘れておりません。先日、誰が後ろ盾なのかと聞かれましてね。あなたの村の名を出したら、急に丁寧になりました」" },
        r1a: { ask: "それで、薬草はどこに生えているのですか。", say: "女はほほえむ。「ちょうど、いま立っておられるところに」あなたはそっと足を引く。" },
      },
      fuhrmann: {
        r1: { say: "荷車引きが車を止め、車輪を叩く。「ほら、もっています！誰が手を貸してくれたか、行く先々で話しました。ユルツェンでは誰も信じませんでしたがね」" },
        r1a: { ask: "ベルゲン行きの船は？", say: "「向かい風で、まだ港におりました。悪天候がこんなにありがたかったことはありません」" },
      },
      hirtenkind: {
        r1: { say: "小枝を持った女の子が遠くから手を振る。「迷子じゃないよ！今はいつも塔のほうへ歩くの。ガチョウだけが覚えてくれないの」" },
        r1a: { ask: "お母さんに叱られた？", say: "「最初は叱られて、それから抱きしめてくれて、それからまた叱られた」ガチョウを数えると、一羽多い。" },
      },
      koehler: {
        r1: { say: "炭焼きが煙の中から出てくる。顔はあごのところまで洗ってある。「約束どおり、あなたの村へ行くつもりでした。ところが小川で、水の冷たさに気づきまして」" },
        r1a: { ask: "洗わなくても来てください。", say: "「今はそうおっしゃる。私がそちらの教会の長椅子に座ってからにしてください」" },
      },
      brief: {
        r1: { say: "商人の使用人がまた草むらを探している。「あなたは！この前はすぐに手紙を返してくださいましたね。もしや、また…？」手紙は彼の靴の横に落ちている。" },
        r1a: { ask: "靴の横を見てごらんなさい。", say: "彼は拾い上げて赤くなる。「次の手紙はシャツに縫いつけると、主人が申しております」" },
        r2: { say: "商人の使用人がまた草むらを探していて、あなたを見てため息をつく。「封印を調べた方ですね。船と三つの星、もうそらで言えます」手紙は彼の靴の横に落ちている。" },
        r2a: { ask: "では、船の隣には何がありますか。", say: "「何も！」彼は手紙を拾って確かめる。「油のしみです。これは私のです」" },
      },
    },
  },
};

/** Title and every line of one figure: its first conversation (wayside.ts) and what it says when it knows the mayor. */
export function wayText(lang: Lang, key: WayKey): { title: string; nodes: Lines } {
  if (key === "huette") return HUT_TEXT[lang];
  const more = WAYSIDE_MORE[lang];
  if (key === "theriak") return more.theriak;
  const first = WAYSIDE_TEXT[lang].enc[key as keyof (typeof WAYSIDE_TEXT)[Lang]["enc"]] as { title: string; nodes: Lines };
  return { title: first.title, nodes: { ...first.nodes, ...more.again[key] } };
}
