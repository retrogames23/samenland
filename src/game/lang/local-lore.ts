import type { Lang } from "../i18n";
import { hash, type Kind } from "../world";

/**
 * Small pieces of real history in the building and villager cards (display only, no rule reads them). Binding (Stephan,
 * 2026-12-31): nothing that did not exist around 1500. Every entry says the same in all eight languages – sources and
 * what could not be confirmed: docs/heimatwissen.md. Change both together. A village keeps its entry for good: the pick
 * depends on its place and the list length, so adding an entry deals them out anew.
 */
export type LoreTopic = "apple" | "herb" | "bell";
type Entries = Record<LoreTopic, readonly string[]>;
const TOPIC: Partial<Record<Kind, LoreTopic>> = { garden: "apple", herbhut: "herb", orangery: "herb", church: "bell", chapel: "bell" };
const SALT: Record<LoreTopic, number> = { apple: 1500, herb: 1501, bell: 1502 };

export const LOCAL_LORE: Record<Lang, Entries> = {
  de: {
    apple: [
      "Am Zaun steht ein Borsdorfer Apfelbaum. Zisterziensermönche sollen die Sorte schon im 12. Jahrhundert verbreitet haben.",
      "Am Zaun steht ein Gozmaringa-Apfel. Der Name ist alt: Er steht in der Güterordnung Karls des Großen, um 800.",
      "Am Zaun steht ein Geroldinga-Apfel. Süße und saure Äpfel wünschte sich schon Karl der Große auf seinen Gütern, um 800.",
      "Am Zaun steht ein Crevedella-Apfel. Um 800 unterschied man auf den Königsgütern Äpfel, die sich lange halten, von solchen, die man bald essen muss.",
      "Am Zaun steht ein Spirauca-Apfel. Der Name stammt aus einer Güterordnung von etwa 800. Was er bedeutet, weiß niemand sicher.",
      "Am Zaun steht ein wilder Holzapfel. Die Früchte sind klein, hart und sehr sauer.",
    ],
    herb: [
      "Hier wächst Salbei. „Warum sollte ein Mensch sterben, der Salbei im Garten hat?“, fragt ein Lehrgedicht aus dem Umkreis der Ärzteschule von Salerno.",
      "Hier wächst Beifuß. Ans Bein gebunden oder in den Schuh gelegt, sollte er Wanderer vor Müdigkeit schützen.",
      "Hier trocknet Gagel. Im Norden würzte man damit Bier, bis der Hopfen ihn nach und nach verdrängte.",
      "Hier wächst Andorn. Der Mönch Walahfrid Strabo riet um 840 dazu, falls die Stiefmutter Gift in den Trank mischt.",
      "Hier wächst Minze. So viele Sorten, Farben und Kräfte habe sie, staunte der Mönch Walahfrid Strabo um 840.",
      "Hier steht eine Königskerze. Ihr trockener Stängel, in Pech getaucht, brennt als Fackel.",
      "Hier wächst Raute. Der Mönch Walahfrid Strabo empfahl sie um 840 in seinem Gartengedicht gegen Gift.",
    ],
    bell: [
      "Auf der Glocke steht „O rex glorie Christe veni cum pace“: O König der Ehren, Christus, komm mit Frieden. So liest man es auch auf einer Glocke von 1404 im Oldenburger Land.",
      "Auf der Glocke steht „Ave Maria gracia plena“: Gegrüßet seist du, Maria, voll der Gnade. So ließ es 1413 auch ein Gießer im Oldenburger Land stehen.",
      "Auf der Glocke steht „Maria ik hete“: Maria heiße ich. So stellt sich auch die Glocke von Uttum in Ostfriesland vor, gegossen 1465.",
      "Die Glocke heißt Katrina. Glocken bekamen oft Namen von Heiligen; eine Katrina von 1478 hängt in St. Jürgen bei Bremen.",
      "Die Glocke ruft zum Gebet und wird auch bei Gewitter geläutet. „Lebende rufe ich, Tote beklage ich, Blitze breche ich“, steht lateinisch auf einer Glocke von 1486 in Schaffhausen.",
      "Der Küster schwärmt von der Gloriosa im Dom zu Erfurt. Gerhard van Wou aus Kampen goss die riesige Glocke 1497.",
    ],
  },
  en: {
    apple: [
      "A Borsdorf apple tree stands by the fence. Cistercian monks are said to have spread the variety as early as the 12th century.",
      "A Gozmaringa apple stands by the fence. The name is old: it appears in Charlemagne's estate rules, around 800.",
      "A Geroldinga apple stands by the fence. Charlemagne already wanted sweet and sour apples on his estates, around 800.",
      "A Crevedella apple stands by the fence. Around 800 the royal estates told apples that keep well from those to be eaten soon.",
      "A Spirauca apple stands by the fence. The name comes from estate rules of about 800. Nobody knows for sure what it means.",
      "A wild crab apple stands by the fence. Its fruits are small, hard and very sour.",
    ],
    herb: [
      "Sage grows here. “Why should a man die who has sage in his garden?” asks a teaching poem from the circle of the medical school of Salerno.",
      "Mugwort grows here. Tied to the leg or laid in the shoe, it was meant to keep travellers from tiring.",
      "Sweet gale is drying here. In the north it flavoured beer until hops slowly took its place.",
      "Horehound grows here. Around 840 the monk Walahfrid Strabo advised it in case a stepmother mixes poison into the drink.",
      "Mint grows here. So many kinds, colours and powers, marvelled the monk Walahfrid Strabo around 840.",
      "A mullein stands here. Its dry stalk, dipped in pitch, burns as a torch.",
      "Rue grows here. Around 840 the monk Walahfrid Strabo recommended it against poison in his garden poem.",
    ],
    bell: [
      "The bell reads “O rex glorie Christe veni cum pace”: O King of Glory, Christ, come with peace. A bell of 1404 in the Oldenburg country says the same.",
      "The bell reads “Ave Maria gracia plena”: Hail Mary, full of grace. A founder in the Oldenburg country wrote the same in 1413.",
      "The bell reads “Maria ik hete”: Mary is my name. The bell of Uttum in East Frisia, cast in 1465, introduces itself the same way.",
      "The bell is called Katrina. Bells were often named after saints; a Katrina of 1478 hangs in St. Jürgen near Bremen.",
      "The bell calls to prayer and is also rung in thunderstorms. “I call the living, I mourn the dead, I break the lightning,” says a bell of 1486 in Schaffhausen, in Latin.",
      "The sexton raves about the Gloriosa in Erfurt Cathedral. Gerhard van Wou of Kampen cast the huge bell in 1497.",
    ],
  },
  fr: {
    apple: [
      "Un pommier Borsdorf se dresse près de la clôture. Des moines cisterciens auraient répandu cette variété dès le XIIe siècle.",
      "Un pommier Gozmaringa se dresse près de la clôture. Le nom est ancien : il figure dans le règlement des domaines de Charlemagne, vers 800.",
      "Un pommier Geroldinga se dresse près de la clôture. Vers 800, Charlemagne voulait déjà des pommes douces et des pommes acides sur ses domaines.",
      "Un pommier Crevedella se dresse près de la clôture. Vers 800, les domaines royaux distinguaient les pommes de garde de celles à manger bientôt.",
      "Un pommier Spirauca se dresse près de la clôture. Le nom vient d'un règlement de domaines d'environ 800. Personne n'en connaît le sens avec certitude.",
      "Un pommier sauvage se dresse près de la clôture. Ses fruits sont petits, durs et très acides.",
    ],
    herb: [
      "Ici pousse la sauge. « Pourquoi mourrait-il, l'homme qui a de la sauge au jardin ? », demande un poème didactique issu du milieu de l'école de médecine de Salerne.",
      "Ici pousse l'armoise. Attachée à la jambe ou glissée dans la chaussure, elle devait protéger les voyageurs de la fatigue.",
      "Ici sèche le piment royal. Dans le Nord, il parfumait la bière, jusqu'à ce que le houblon le remplace peu à peu.",
      "Ici pousse le marrube. Vers 840, le moine Walahfrid Strabon le conseillait au cas où une marâtre mêlerait du poison à la boisson.",
      "Ici pousse la menthe. Tant de sortes, de couleurs et de vertus, s'émerveillait le moine Walahfrid Strabon vers 840.",
      "Ici se dresse une molène. Sa tige sèche, trempée dans la poix, brûle comme une torche.",
      "Ici pousse la rue. Vers 840, le moine Walahfrid Strabon la recommandait contre le poison dans son poème du jardin.",
    ],
    bell: [
      "La cloche porte « O rex glorie Christe veni cum pace » : Ô roi de gloire, Christ, viens avec la paix. Une cloche de 1404 au pays d'Oldenbourg dit de même.",
      "La cloche porte « Ave Maria gracia plena » : Je vous salue Marie, pleine de grâce. Un fondeur du pays d'Oldenbourg l'écrivit aussi en 1413.",
      "La cloche porte « Maria ik hete » : je m'appelle Marie. La cloche d'Uttum, en Frise orientale, fondue en 1465, se présente de la même façon.",
      "La cloche s'appelle Katrina. Les cloches recevaient souvent des noms de saints ; une Katrina de 1478 est suspendue à St. Jürgen, près de Brême.",
      "La cloche appelle à la prière et sonne aussi pendant l'orage. « J'appelle les vivants, je pleure les morts, je brise la foudre », dit en latin une cloche de 1486 à Schaffhouse.",
      "Le sacristain ne parle que de la Gloriosa de la cathédrale d'Erfurt. Gerhard van Wou, de Kampen, fondit cette cloche immense en 1497.",
    ],
  },
  es: {
    apple: [
      "Junto a la cerca hay un manzano Borsdorf. Se dice que los monjes cistercienses difundieron esta variedad ya en el siglo XII.",
      "Junto a la cerca hay un manzano Gozmaringa. El nombre es antiguo: figura en la ordenanza de las fincas de Carlomagno, hacia el año 800.",
      "Junto a la cerca hay un manzano Geroldinga. Hacia el año 800, Carlomagno ya quería manzanas dulces y ácidas en sus fincas.",
      "Junto a la cerca hay un manzano Crevedella. Hacia el año 800, en las fincas reales se distinguían las manzanas que se conservan mucho de las que hay que comer pronto.",
      "Junto a la cerca hay un manzano Spirauca. El nombre procede de una ordenanza de fincas de hacia el año 800. Nadie sabe con certeza qué significa.",
      "Junto a la cerca hay un manzano silvestre. Sus frutos son pequeños, duros y muy ácidos.",
    ],
    herb: [
      "Aquí crece salvia. «¿Por qué ha de morir el hombre que tiene salvia en el huerto?», pregunta un poema didáctico del entorno de la escuela médica de Salerno.",
      "Aquí crece artemisa. Atada a la pierna o metida en el zapato, debía proteger del cansancio a los caminantes.",
      "Aquí se seca mirto de Brabante. En el norte se aromatizaba con él la cerveza, hasta que el lúpulo lo fue desplazando.",
      "Aquí crece marrubio. Hacia 840, el monje Walafrido Estrabón lo aconsejaba por si una madrastra mezclaba veneno en la bebida.",
      "Aquí crece menta. Tantas clases, colores y virtudes, se maravillaba el monje Walafrido Estrabón hacia 840.",
      "Aquí hay un gordolobo. Su tallo seco, mojado en pez, arde como una antorcha.",
      "Aquí crece ruda. Hacia 840, el monje Walafrido Estrabón la recomendaba contra el veneno en su poema del huerto.",
    ],
    bell: [
      "En la campana se lee «O rex glorie Christe veni cum pace»: Oh rey de la gloria, Cristo, ven con la paz. Lo mismo dice una campana de 1404 en la región de Oldemburgo.",
      "En la campana se lee «Ave Maria gracia plena»: Dios te salve, María, llena eres de gracia. Lo mismo escribió en 1413 un fundidor de la región de Oldemburgo.",
      "En la campana se lee «Maria ik hete»: me llamo María. Así se presenta también la campana de Uttum, en Frisia Oriental, fundida en 1465.",
      "La campana se llama Katrina. Las campanas recibían a menudo nombres de santos; una Katrina de 1478 cuelga en St. Jürgen, cerca de Bremen.",
      "La campana llama a la oración y también se toca durante las tormentas. «Llamo a los vivos, lloro a los muertos, quiebro los rayos», dice en latín una campana de 1486 en Schaffhausen.",
      "El sacristán habla maravillas de la Gloriosa de la catedral de Erfurt. Gerhard van Wou, de Kampen, fundió la enorme campana en 1497.",
    ],
  },
  ar: {
    apple: [
      "عند السياج شجرة تفاح من صنف بورسدورف. يُقال إن الرهبان السسترسيين نشروا هذا الصنف منذ القرن الثاني عشر.",
      "عند السياج شجرة تفاح من صنف غوزمارينغا (Gozmaringa). الاسم قديم: ورد في لائحة ضياع شارلمان نحو عام 800.",
      "عند السياج شجرة تفاح من صنف غيرولدينغا (Geroldinga). أراد شارلمان في ضياعه تفاحًا حلوًا وحامضًا منذ نحو عام 800.",
      "عند السياج شجرة تفاح من صنف كريفيديلا (Crevedella). نحو عام 800 ميّزت الضياع الملكية بين تفاح يُحفظ طويلًا وتفاح يجب أكله سريعًا.",
      "عند السياج شجرة تفاح من صنف سبيراوكا (Spirauca). الاسم من لائحة ضياع تعود إلى نحو عام 800، ولا أحد يعرف معناه على وجه اليقين.",
      "عند السياج شجرة تفاح بري. ثمارها صغيرة وقاسية وشديدة الحموضة.",
    ],
    herb: [
      "تنمو هنا الميرمية. «لماذا يموت إنسان تنمو الميرمية في حديقته؟» تسأل قصيدة تعليمية من محيط مدرسة ساليرنو الطبية.",
      "ينمو هنا حبق الراعي. كان يُربط بالساق أو يوضع في الحذاء ليقي المسافرين من التعب.",
      "يجف هنا نبات الغيل (Myrica gale). في الشمال كانوا ينكّهون به الجعة حتى حلّت حشيشة الدينار محله شيئًا فشيئًا.",
      "ينمو هنا الفراسيون. نصح به الراهب فالافريد سترابو نحو عام 840 إن دسّت زوجة الأب السم في الشراب.",
      "ينمو هنا النعناع. ما أكثر أنواعه وألوانه وقواه، هكذا تعجّب الراهب فالافريد سترابو نحو عام 840.",
      "هنا نبتة آذان الدب. ساقها الجافة إذا غُمست في القار اشتعلت كالمشعل.",
      "ينمو هنا السذاب. أوصى به الراهب فالافريد سترابو ضد السم في قصيدته عن الحديقة نحو عام 840.",
    ],
    bell: [
      "على الجرس كُتب «O rex glorie Christe veni cum pace»: يا ملك المجد، أيها المسيح، تعالَ بالسلام. والعبارة نفسها على جرس من عام 1404 في بلاد أولدنبورغ.",
      "على الجرس كُتب «Ave Maria gracia plena»: السلام عليك يا مريم، يا ممتلئة نعمة. وكتبها كذلك صانع أجراس في بلاد أولدنبورغ عام 1413.",
      "على الجرس كُتب «Maria ik hete»: اسمي مريم. وهكذا يعرّف بنفسه جرس أوتوم في فريزيا الشرقية المصبوب عام 1465.",
      "اسم الجرس كاترينا. كثيرًا ما سُمّيت الأجراس بأسماء القديسين؛ وفي سانت يورغن قرب بريمن جرس اسمه كاترينا من عام 1478.",
      "يدعو الجرس إلى الصلاة ويُقرع أيضًا عند العواصف الرعدية. «أدعو الأحياء، أندب الموتى، أكسر الصواعق»، هكذا كُتب باللاتينية على جرس من عام 1486 في شافهاوزن.",
      "لا يكفّ خادم الكنيسة عن مدح غلوريوزا في كاتدرائية إرفورت. صبّ غيرهارد فان فو من كامبن هذا الجرس الضخم عام 1497.",
    ],
  },
  hi: {
    apple: [
      "बाड़ के पास बोर्सडॉर्फ सेब का पेड़ है। कहते हैं, सिस्टर्सियन भिक्षुओं ने यह किस्म 12वीं सदी में ही फैलाई थी।",
      "बाड़ के पास गोत्समारिंगा (Gozmaringa) सेब का पेड़ है। नाम पुराना है: यह लगभग 800 के शारलेमेन के जागीर-नियमों में मिलता है।",
      "बाड़ के पास गेरोल्डिंगा (Geroldinga) सेब का पेड़ है। लगभग 800 में ही शारलेमेन अपनी जागीरों पर मीठे और खट्टे सेब चाहते थे।",
      "बाड़ के पास क्रेवेडेला (Crevedella) सेब का पेड़ है। लगभग 800 में शाही जागीरों पर देर तक टिकने वाले और जल्दी खाने वाले सेब अलग-अलग गिने जाते थे।",
      "बाड़ के पास स्पिराउका (Spirauca) सेब का पेड़ है। यह नाम लगभग 800 के जागीर-नियमों से है। इसका अर्थ कोई पक्का नहीं जानता।",
      "बाड़ के पास जंगली सेब का पेड़ है। इसके फल छोटे, सख्त और बहुत खट्टे होते हैं।",
    ],
    herb: [
      "यहाँ सेज उगता है। “जिसके बगीचे में सेज हो, वह मनुष्य क्यों मरे?” सालेर्नो के चिकित्सा विद्यालय के परिवेश की एक शिक्षा-कविता पूछती है।",
      "यहाँ नागदौना उगता है। पैर में बाँधकर या जूते में रखकर, माना जाता था कि यह यात्रियों को थकान से बचाता है।",
      "यहाँ गेल (Myrica gale) सूख रहा है। उत्तर में इससे बीयर को स्वाद देते थे, जब तक हॉप्स ने धीरे-धीरे इसकी जगह नहीं ले ली।",
      "यहाँ होरहाउंड उगता है। लगभग 840 में भिक्षु वालाफ्रिड स्ट्राबो ने इसकी सलाह दी, यदि सौतेली माँ पेय में विष मिला दे।",
      "यहाँ पुदीना उगता है। इतनी किस्में, रंग और गुण, लगभग 840 में भिक्षु वालाफ्रिड स्ट्राबो ने आश्चर्य किया।",
      "यहाँ मुलेन खड़ा है। इसका सूखा डंठल राल में डुबोने पर मशाल की तरह जलता है।",
      "यहाँ सुदाब उगता है। लगभग 840 में भिक्षु वालाफ्रिड स्ट्राबो ने अपनी बगीचा-कविता में इसे विष के विरुद्ध सुझाया।",
    ],
    bell: [
      "घंटे पर लिखा है “O rex glorie Christe veni cum pace”: हे महिमा के राजा, मसीह, शांति के साथ आओ। ओल्डेनबर्ग क्षेत्र के 1404 के एक घंटे पर भी यही लिखा है।",
      "घंटे पर लिखा है “Ave Maria gracia plena”: प्रणाम मरियम, कृपा से पूर्ण। ओल्डेनबर्ग क्षेत्र के एक ढलाईकार ने भी 1413 में यही लिखा।",
      "घंटे पर लिखा है “Maria ik hete”: मेरा नाम मरिया है। पूर्वी फ़्रीसिया के उत्तुम का 1465 में ढला घंटा भी अपना परिचय ऐसे ही देता है।",
      "घंटे का नाम कात्रिना है। घंटों को अक्सर संतों के नाम मिलते थे; ब्रेमेन के पास सेंट युर्गेन में 1478 की एक कात्रिना टँगी है।",
      "घंटा प्रार्थना के लिए बुलाता है और आँधी-तूफ़ान में भी बजाया जाता है। “जीवितों को बुलाता हूँ, मृतकों का शोक करता हूँ, बिजली को तोड़ता हूँ”, शाफ़हाउज़ेन के 1486 के एक घंटे पर लैटिन में लिखा है।",
      "गिरजे का सेवक एरफ़ुर्ट कैथेड्रल की ग्लोरियोसा की प्रशंसा करते नहीं थकता। कांपेन के गेरहार्ड फ़ान वू ने यह विशाल घंटा 1497 में ढाला।",
    ],
  },
  zh: {
    apple: [
      "篱笆边有一棵博斯多夫苹果树。据说早在12世纪，熙笃会修士就把这个品种传播开来。",
      "篱笆边有一棵戈兹马林加（Gozmaringa）苹果树。这个名字很古老：它出现在约800年查理大帝的庄园条例里。",
      "篱笆边有一棵格罗尔丁加（Geroldinga）苹果树。约800年，查理大帝就希望自己的庄园里有甜苹果和酸苹果。",
      "篱笆边有一棵克雷韦德拉（Crevedella）苹果树。约800年，王室庄园已经把耐储存的苹果和要尽快吃掉的苹果分开。",
      "篱笆边有一棵斯皮劳卡（Spirauca）苹果树。这个名字来自约800年的庄园条例，含义没有人能确定。",
      "篱笆边有一棵野苹果树。果子又小又硬，非常酸。",
    ],
    herb: [
      "这里长着鼠尾草。“园中有鼠尾草的人，怎么会死呢？”萨莱诺医学院一带流传的一首教谕诗这样问。",
      "这里长着北艾。人们把它绑在腿上或放进鞋里，据说能让赶路的人不觉疲倦。",
      "这里晾着香杨梅。北方人曾用它给啤酒调味，后来渐渐被啤酒花取代。",
      "这里长着夏至草。约840年，修士瓦拉弗里德·斯特拉博建议：万一继母在饮料里下毒，就用它。",
      "这里长着薄荷。约840年，修士瓦拉弗里德·斯特拉博惊叹它的种类、颜色和功效如此之多。",
      "这里立着一株毛蕊花。干茎蘸上沥青，可以当火把点燃。",
      "这里长着芸香。约840年，修士瓦拉弗里德·斯特拉博在他的园圃诗里推荐用它解毒。",
    ],
    bell: [
      "钟上写着“O rex glorie Christe veni cum pace”：荣耀之王基督，请带着和平降临。奥尔登堡地区一口1404年的钟上也是这句话。",
      "钟上写着“Ave Maria gracia plena”：万福马利亚，满被圣宠者。1413年，奥尔登堡地区的一位铸钟匠也写下了这句话。",
      "钟上写着“Maria ik hete”：我叫马利亚。东弗里斯兰乌图姆那口1465年铸造的钟，也是这样自我介绍的。",
      "这口钟名叫卡特里娜。钟常以圣徒命名；不来梅附近的圣于尔根就挂着一口1478年的卡特里娜。",
      "这口钟召唤人们祈祷，雷雨时也会敲响。“我召唤生者，我哀悼死者，我击碎闪电”，沙夫豪森一口1486年的钟上用拉丁文这样写着。",
      "教堂司事对埃尔福特大教堂的“格洛里奥萨”赞不绝口。1497年，坎彭的格哈德·范·沃铸造了这口巨钟。",
    ],
  },
  ja: {
    apple: [
      "垣根のそばにボルスドルフ種のりんごの木があります。12世紀にはもうシトー会の修道士が広めていたといわれます。",
      "垣根のそばにゴツマリンガ（Gozmaringa）のりんごの木があります。古い名前で、800年ごろのカール大帝の荘園令に出てきます。",
      "垣根のそばにゲロルディンガ（Geroldinga）のりんごの木があります。800年ごろ、カール大帝は自分の荘園に甘いりんごと酸っぱいりんごを求めました。",
      "垣根のそばにクレヴェデラ（Crevedella）のりんごの木があります。800年ごろの王の荘園では、長持ちするりんごと早く食べるりんごを区別していました。",
      "垣根のそばにスピラウカ（Spirauca）のりんごの木があります。名前は800年ごろの荘園令のもの。意味は誰にもはっきりとはわかりません。",
      "垣根のそばに野生りんごの木があります。実は小さく、固く、とても酸っぱいです。",
    ],
    herb: [
      "ここにはセージが育っています。「庭にセージのある人がなぜ死ぬのか」と、サレルノ医学校の周辺で生まれた教訓詩は問いかけます。",
      "ここにはオウシュウヨモギが育っています。脚に結んだり靴に入れたりすると、旅人が疲れないとされました。",
      "ここではヤチヤナギを干しています。北の地方ではビールの香りづけに使われ、やがて少しずつホップに取って代わられました。",
      "ここにはニガハッカが育っています。840年ごろ、修道士ヴァラフリート・ストラボは、継母が飲み物に毒を混ぜたときのために勧めました。",
      "ここにはミントが育っています。種類も色も効き目もなんと多いことかと、840年ごろ修道士ヴァラフリート・ストラボは驚きました。",
      "ここにはビロードモウズイカが立っています。乾いた茎をピッチに浸すと、たいまつになります。",
      "ここにはヘンルーダが育っています。840年ごろ、修道士ヴァラフリート・ストラボは庭の詩の中で毒に効くと勧めました。",
    ],
    bell: [
      "鐘には「O rex glorie Christe veni cum pace」とあります。栄光の王キリストよ、平和とともに来たれ。オルデンブルク地方の1404年の鐘にも同じ言葉があります。",
      "鐘には「Ave Maria gracia plena」とあります。めでたし、恵みに満ちたマリア。オルデンブルク地方の鋳物師も1413年に同じ言葉を記しました。",
      "鐘には「Maria ik hete」とあります。わたしの名はマリア。東フリースラントのウトゥムにある1465年鋳造の鐘も、こう名乗っています。",
      "この鐘の名はカトリーナ。鐘にはよく聖人の名がつけられました。ブレーメン近くのザンクト・ユルゲンには1478年のカトリーナが下がっています。",
      "鐘は祈りに招き、雷雨のときにも鳴らされます。「生者を呼び、死者を悼み、稲妻を砕く」と、シャフハウゼンの1486年の鐘にラテン語で書かれています。",
      "教会の番人はエアフルト大聖堂のグロリオーサに夢中です。この巨大な鐘は1497年、カンペンのゲルハルト・ファン・ヴォウが鋳造しました。",
    ],
  },
};

/** Surnames whose origin the sources confirm; the number is the entry in NAME_LORE. */
export const NAME_ENTRY: Readonly<Record<string, number>> = {
  Kröger: 0, Rademacher: 1, Reepschläger: 2, Böttcher: 3, Bödeker: 3, Kötter: 4, Schröder: 5, Pape: 6, Kruse: 7, Meyer: 8, Meier: 8, Stöver: 9,
  Schlüter: 10, Köster: 11, Schomaker: 12, Holst: 13, Brinkmann: 14, Grote: 15, Swart: 16, Petersen: 17, Hansen: 18, Jansen: 19, Janssen: 19,
};
/** "{n}" is the villager's surname. */
export const NAME_LORE: Record<Lang, readonly string[]> = {
  de: [
    "{n} kommt vom Krug, dem Wirtshaus: So hieß der Schankwirt.", "{n} hieß, wer Räder und Wagen baute.", "{n} hieß, wer Seile drehte. Ein Reep ist ein Seil.",
    "{n} hieß, wer Fässer machte.", "{n} hieß, wer in einer Kate wohnte, einem kleinen Haus.", "{n} hieß im Norden meist der Schneider, mancherorts auch, wer Bier- und Weinfässer verlud.",
    "{n} ist das niederdeutsche Wort für Pfaffe, den Geistlichen.", "{n} heißt wohl kraus: Ein Vorfahr hatte Locken. Oder er machte Krüge, denn auch das kann der Name bedeuten.",
    "{n} hieß, wer einen Hof verwaltete oder gepachtet hatte.", "{n} hieß, wer eine Badestube betrieb.", "{n} heißt Schließer: Er verwaltete Haus und Vorräte und hatte die Schlüssel.",
    "{n} ist der Küster, der sich um die Kirche kümmert.", "{n} ist einfach der Schuhmacher.", "{n} hieß, wer aus Holstein kam.",
    "{n} hieß, wer am Brink wohnte, einem grasigen Hügel.", "{n} heißt auf Niederdeutsch groß.", "{n} heißt auf Niederdeutsch schwarz.",
    "{n} heißt Sohn des Peter.", "{n} heißt Sohn des Hans.", "{n} heißt Sohn des Jan.",
  ],
  en: [
    "{n} comes from Krug, the tavern: it was the name for an innkeeper.", "{n} was the name for someone who built wheels and carts.", "{n} was the name for a rope-maker. A Reep is a rope.",
    "{n} was the name for a barrel-maker.", "{n} was the name for someone living in a Kate, a small cottage.", "{n} in the north mostly meant the tailor, in some places also the man who loaded beer and wine barrels.",
    "{n} is the Low German word for a cleric.", "{n} probably means curly: an ancestor had curls. Or he made jugs, for the name can mean that too.",
    "{n} was the name for someone who ran or leased a farm estate.", "{n} was the name for someone who kept a bathhouse.", "{n} means keeper of the keys: he looked after house and stores.",
    "{n} is the sexton, who takes care of the church.", "{n} is simply the shoemaker.", "{n} was the name for someone from Holstein.",
    "{n} was the name for someone living on the Brink, a grassy rise.", "{n} is Low German for big.", "{n} is Low German for black.",
    "{n} means son of Peter.", "{n} means son of Hans.", "{n} means son of Jan.",
  ],
  fr: [
    "{n} vient de Krug, la taverne : ainsi appelait-on le tavernier.", "{n} : ainsi appelait-on celui qui faisait des roues et des chariots.", "{n} : ainsi appelait-on le cordier. Un Reep est une corde.",
    "{n} : ainsi appelait-on le tonnelier.", "{n} : ainsi appelait-on celui qui habitait une Kate, une petite chaumière.", "{n} désignait surtout le tailleur dans le Nord, et par endroits celui qui chargeait les tonneaux de bière et de vin.",
    "{n} est le mot bas-allemand pour un ecclésiastique.", "{n} veut sans doute dire frisé : un ancêtre avait des boucles. Ou bien il faisait des cruches, car le nom peut aussi avoir ce sens.",
    "{n} : ainsi appelait-on celui qui gérait ou louait un domaine.", "{n} : ainsi appelait-on celui qui tenait une étuve.", "{n} veut dire celui qui a les clés : il veillait sur la maison et les réserves.",
    "{n}, c'est le sacristain, qui prend soin de l'église.", "{n}, c'est tout simplement le cordonnier.", "{n} : ainsi appelait-on celui qui venait du Holstein.",
    "{n} : ainsi appelait-on celui qui habitait près du Brink, une butte herbeuse.", "{n} veut dire grand en bas-allemand.", "{n} veut dire noir en bas-allemand.",
    "{n} veut dire fils de Peter.", "{n} veut dire fils de Hans.", "{n} veut dire fils de Jan.",
  ],
  es: [
    "{n} viene de Krug, la taberna: así se llamaba al tabernero.", "{n}: así se llamaba a quien hacía ruedas y carros.", "{n}: así se llamaba al cordelero. Un Reep es una cuerda.",
    "{n}: así se llamaba al tonelero.", "{n}: así se llamaba a quien vivía en una Kate, una casa pequeña.", "{n} era en el norte casi siempre el sastre y, en algunos lugares, quien cargaba los barriles de cerveza y vino.",
    "{n} es la palabra bajoalemana para un clérigo.", "{n} significa probablemente rizado: un antepasado tenía rizos. O hacía jarras, pues el nombre también puede significar eso.",
    "{n}: así se llamaba a quien administraba o arrendaba una finca.", "{n}: así se llamaba a quien llevaba una casa de baños.", "{n} significa el que guarda las llaves: cuidaba de la casa y las provisiones.",
    "{n} es el sacristán, que cuida de la iglesia.", "{n} es sencillamente el zapatero.", "{n}: así se llamaba a quien venía de Holstein.",
    "{n}: así se llamaba a quien vivía junto al Brink, una loma con hierba.", "{n} significa grande en bajo alemán.", "{n} significa negro en bajo alemán.",
    "{n} significa hijo de Peter.", "{n} significa hijo de Hans.", "{n} significa hijo de Jan.",
  ],
  ar: [
    "{n}: من كلمة Krug أي الحانة، وهكذا سُمّي صاحب الحانة.", "{n}: هكذا سُمّي من يصنع العجلات والعربات.", "{n}: هكذا سُمّي صانع الحبال، فكلمة Reep تعني الحبل.",
    "{n}: هكذا سُمّي صانع البراميل.", "{n}: هكذا سُمّي من يسكن Kate، أي بيتًا صغيرًا.", "{n}: في الشمال يعني غالبًا الخياط، وفي بعض الأماكن من يحمّل براميل الجعة والنبيذ.",
    "{n}: كلمة ألمانية دنيا تعني رجل الدين.", "{n}: يعني على الأرجح المجعّد، فقد كان لأحد الأجداد شعر مجعّد. أو كان يصنع الجرار، فالاسم يحتمل هذا المعنى أيضًا.",
    "{n}: هكذا سُمّي من يدير ضيعة أو يستأجرها.", "{n}: هكذا سُمّي من يدير حمّامًا.", "{n}: يعني حامل المفاتيح، وكان يعتني بالبيت والمؤن.",
    "{n}: هو خادم الكنيسة الذي يعتني بها.", "{n}: هو ببساطة صانع الأحذية.", "{n}: هكذا سُمّي من جاء من هولشتاين.",
    "{n}: هكذا سُمّي من يسكن عند Brink، أي تلة معشبة.", "{n}: يعني الكبير بالألمانية الدنيا.", "{n}: يعني الأسود بالألمانية الدنيا.",
    "{n}: يعني ابن بيتر.", "{n}: يعني ابن هانس.", "{n}: يعني ابن يان.",
  ],
  hi: [
    "{n}: Krug यानी मधुशाला से; मधुशाला चलाने वाले को ऐसा कहते थे।", "{n}: पहिए और गाड़ियाँ बनाने वाले को ऐसा कहते थे।", "{n}: रस्सी बनाने वाले को ऐसा कहते थे। Reep का अर्थ रस्सी है।",
    "{n}: पीपे बनाने वाले को ऐसा कहते थे।", "{n}: Kate यानी छोटे घर में रहने वाले को ऐसा कहते थे।", "{n}: उत्तर में प्रायः दर्ज़ी, और कहीं-कहीं बीयर और शराब के पीपे लादने वाला।",
    "{n}: निम्न जर्मन में पादरी के लिए शब्द।", "{n}: शायद घुँघराला; किसी पूर्वज के बाल घुँघराले थे। या वह घड़े बनाता था, क्योंकि नाम का यह अर्थ भी हो सकता है।",
    "{n}: जागीर सँभालने वाले या उसे पट्टे पर लेने वाले को ऐसा कहते थे।", "{n}: स्नानघर चलाने वाले को ऐसा कहते थे।", "{n}: अर्थ है चाबियाँ रखने वाला; वह घर और भंडार सँभालता था।",
    "{n}: गिरजे की देखभाल करने वाला सेवक।", "{n}: सीधे-सीधे मोची।", "{n}: होलश्टाइन से आए व्यक्ति को ऐसा कहते थे।",
    "{n}: Brink यानी घास वाली टेकरी के पास रहने वाले को ऐसा कहते थे।", "{n}: निम्न जर्मन में अर्थ है बड़ा।", "{n}: निम्न जर्मन में अर्थ है काला।",
    "{n}: अर्थ है पेटर का बेटा।", "{n}: अर्थ है हंस का बेटा।", "{n}: अर्थ है यान का बेटा।",
  ],
  zh: [
    "{n}：来自Krug，即酒馆，指酒馆老板。", "{n}：指制作车轮和马车的人。", "{n}：指搓绳子的人，Reep就是绳子。",
    "{n}：指做木桶的人。", "{n}：指住在Kate（小屋）里的人。", "{n}：在北方多指裁缝，有些地方也指装卸啤酒桶和葡萄酒桶的人。",
    "{n}：低地德语里指神职人员。", "{n}：大概是卷发的意思，说明祖先有一头卷发。也可能是做陶壶的人，这个名字也有这种解释。",
    "{n}：指管理或租种庄园的人。", "{n}：指经营澡堂的人。", "{n}：意思是掌管钥匙的人，负责看管房屋和存粮。",
    "{n}：指照看教堂的司事。", "{n}：就是鞋匠。", "{n}：指来自荷尔斯泰因的人。",
    "{n}：指住在Brink（长草的小丘）旁的人。", "{n}：低地德语里是“大”的意思。", "{n}：低地德语里是“黑”的意思。",
    "{n}：意思是彼得的儿子。", "{n}：意思是汉斯的儿子。", "{n}：意思是扬的儿子。",
  ],
  ja: [
    "{n}：居酒屋を意味するKrugから。居酒屋の主人の呼び名でした。", "{n}：車輪や荷車を作る人の呼び名でした。", "{n}：縄を作る人の呼び名でした。Reepは縄のことです。",
    "{n}：樽を作る人の呼び名でした。", "{n}：Kateという小さな家に住む人の呼び名でした。", "{n}：北ではたいてい仕立屋、所によってはビールやワインの樽を積む人のことでした。",
    "{n}：低地ドイツ語で聖職者のことです。", "{n}：おそらく巻き毛の意味で、先祖が巻き毛だったのでしょう。水差しを作る人だったという説もあります。",
    "{n}：荘園を管理する人や借りている人の呼び名でした。", "{n}：風呂屋を営む人の呼び名でした。", "{n}：鍵を預かる人の意味で、家と蓄えを管理しました。",
    "{n}：教会の世話をする番人のことです。", "{n}：そのまま靴屋のことです。", "{n}：ホルシュタインから来た人の呼び名でした。",
    "{n}：Brinkという草の丘のそばに住む人の呼び名でした。", "{n}：低地ドイツ語で「大きい」という意味です。", "{n}：低地ドイツ語で「黒い」という意味です。",
    "{n}：ペーターの息子という意味です。", "{n}：ハンスの息子という意味です。", "{n}：ヤンの息子という意味です。",
  ],
};

export const loreTopic = (kind: Kind): LoreTopic | null => TOPIC[kind] ?? null;
/** The village's own apple, herb or bell: the same for every player and for good. The garden speaks of its apple tree only
 *  where one is painted (`apple`: apple-tree.ts appleTreeOn). */
export function placeLore(lang: Lang, kind: Kind, town: { x: number; y: number }, apple = false): string | null {
  const topic = loreTopic(kind); if (!topic || (topic === "apple" && !apple)) return null;
  const list = LOCAL_LORE[lang][topic];
  return list[Math.floor(hash(town.x, town.y, SALT[topic]) * list.length)]!;
}
export function nameLore(lang: Lang, last: string): string | null {
  const i = Object.hasOwn(NAME_ENTRY, last) ? NAME_ENTRY[last] : undefined;
  return i === undefined ? null : NAME_LORE[lang][i]!.replace("{n}", last);
}
