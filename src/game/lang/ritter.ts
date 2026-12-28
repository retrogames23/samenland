import type { Lang } from "../i18n";

/** Bedienung der Rittergeschichte (Tagebuch, Knöpfe, Hinweise). Die Geschichte selbst steht in story/texte/ritter. */
export type RitterUi = {
  title: string;
  open: string;
  chapter: (n: number, name: string) => string;
  task: (n: number, name: string) => string;
  where: string;
  wait: string;
  bag: string;
  chronicle: string;
  done: string;
  ride: string;
  rideHint: string;
  stroll: string;
  guide: string;
  talk: (who: string) => string;
  look: string;
  leave: string;
  /** Antwort des Servers im Gespräch. */
  notice: Record<"stale" | "wait" | "denied" | "reload" | "unreachable", string>;
  retry: string;
  reload: string;
  failed: string;
};

export const RITTER_UI: Record<Lang, RitterUi> = {
  de: {
    title: "Die strittige Mark", open: "Rittergeschichte", chapter: (n, name) => `Kapitel ${n} · ${name}`, task: (n, name) => `${n}. ${name}`,
    where: "Wo", wait: "Für heute ist es genug. Die nächste Aufgabe beginnt morgen.", bag: "In der Tasche", chronicle: "Aus der Chronik", done: "Abgeschlossen",
    ride: "In die Mark reiten", rideHint: "Ihr steht dann an der Weggabelung, dem Eingang der Mark.", stroll: "Spaziergang beginnen", guide: "Dorthin gehen",
    talk: (who) => `Sprechen: ${who}`, look: "Sich umsehen", leave: "Gespräch beenden",
    notice: {
      stale: "Auf einem anderen Gerät ging es inzwischen weiter.", wait: "Heute hat schon eine Aufgabe begonnen. Morgen geht es weiter.",
      denied: "Das geht gerade nicht. Es wurde nichts verändert.", reload: "Das Spiel wurde erneuert. Bitte ladet die Seite neu.",
      unreachable: "Keine Verbindung. Ob es angekommen ist, zeigt sich beim nächsten Versuch; doppelt zählt nichts.",
    },
    retry: "Noch einmal versuchen", reload: "Seite neu laden", failed: "Euer Stand der Geschichte ließ sich nicht laden. Das Spiel versucht es weiter.",
  },
  en: {
    title: "The Disputed March", open: "Knight’s story", chapter: (n, name) => `Chapter ${n} · ${name}`, task: (n, name) => `${n}. ${name}`,
    where: "Where", wait: "That is enough for today. The next task begins tomorrow.", bag: "In your bag", chronicle: "From the chronicle", done: "Completed",
    ride: "Ride to the march", rideHint: "You will stand at the fork, the entrance to the march.", stroll: "Start the stroll", guide: "Go there",
    talk: (who) => `Talk: ${who}`, look: "Look around", leave: "End the conversation",
    notice: {
      stale: "The story has moved on from another device.", wait: "A task has already begun today. It continues tomorrow.",
      denied: "That is not possible right now. Nothing was changed.", reload: "The game has been updated. Please reload the page.",
      unreachable: "No connection. The next attempt will show whether it arrived; nothing counts twice.",
    },
    retry: "Try again", reload: "Reload the page", failed: "Your progress in the story could not be loaded. The game keeps trying.",
  },
  fr: {
    title: "La marche disputée", open: "Récit du chevalier", chapter: (n, name) => `Chapitre ${n} · ${name}`, task: (n, name) => `${n}. ${name}`,
    where: "Lieu", wait: "C'est assez pour aujourd'hui. La prochaine tâche commence demain.", bag: "Dans la besace", chronicle: "De la chronique", done: "Accompli",
    ride: "Chevaucher vers la marche", rideHint: "Vous arriverez à la croisée des chemins, l'entrée de la marche.", stroll: "Commencer la promenade", guide: "S'y rendre",
    talk: (who) => `Parler : ${who}`, look: "Regarder autour", leave: "Terminer la conversation",
    notice: {
      stale: "Le récit a avancé sur un autre appareil.", wait: "Une tâche a déjà commencé aujourd'hui. La suite demain.",
      denied: "Ce n'est pas possible pour l'instant. Rien n'a été modifié.", reload: "Le jeu a été mis à jour. Veuillez recharger la page.",
      unreachable: "Pas de connexion. Le prochain essai montrera si l'action est arrivée ; rien ne compte deux fois.",
    },
    retry: "Réessayer", reload: "Recharger la page", failed: "Votre progression n'a pas pu être chargée. Le jeu réessaie.",
  },
  es: {
    title: "La marca en disputa", open: "Historia del caballero", chapter: (n, name) => `Capítulo ${n} · ${name}`, task: (n, name) => `${n}. ${name}`,
    where: "Lugar", wait: "Por hoy es suficiente. La próxima tarea empieza mañana.", bag: "En la bolsa", chronicle: "De la crónica", done: "Completado",
    ride: "Cabalgar a la marca", rideHint: "Llegaréis a la bifurcación, la entrada de la marca.", stroll: "Empezar el paseo", guide: "Ir allí",
    talk: (who) => `Hablar: ${who}`, look: "Mirar alrededor", leave: "Terminar la conversación",
    notice: {
      stale: "La historia avanzó en otro dispositivo.", wait: "Hoy ya empezó una tarea. Mañana continúa.",
      denied: "Ahora no es posible. No se ha cambiado nada.", reload: "El juego se ha actualizado. Recargad la página.",
      unreachable: "Sin conexión. El próximo intento mostrará si llegó; nada cuenta dos veces.",
    },
    retry: "Intentar de nuevo", reload: "Recargar la página", failed: "No se pudo cargar vuestro progreso. El juego sigue intentándolo.",
  },
  ar: {
    title: "التخم المتنازع عليه", open: "قصة الفارس", chapter: (n, name) => `الفصل ${n} · ${name}`, task: (n, name) => `${n}. ${name}`,
    where: "المكان", wait: "يكفي هذا اليوم. تبدأ المهمة التالية غدًا.", bag: "في الحقيبة", chronicle: "من السجل", done: "اكتملت",
    ride: "اركب إلى التخم", rideHint: "ستقف عند مفترق الطريق، مدخل التخم.", stroll: "ابدأ النزهة", guide: "اذهب إلى هناك",
    talk: (who) => `تحدّث: ${who}`, look: "انظر حولك", leave: "أنهِ الحديث",
    notice: {
      stale: "تقدمت القصة على جهاز آخر.", wait: "بدأت مهمة اليوم بالفعل. تُستأنف القصة غدًا.",
      denied: "هذا غير ممكن الآن. لم يتغير شيء.", reload: "تم تحديث اللعبة. أعد تحميل الصفحة من فضلك.",
      unreachable: "لا يوجد اتصال. ستُظهر المحاولة التالية إن كان الطلب قد وصل؛ لا يُحتسب شيء مرتين.",
    },
    retry: "حاول مرة أخرى", reload: "أعد تحميل الصفحة", failed: "تعذّر تحميل تقدمك في القصة. تواصل اللعبة المحاولة.",
  },
  hi: {
    title: "विवादित सीमांत", open: "सामंत की कथा", chapter: (n, name) => `अध्याय ${n} · ${name}`, task: (n, name) => `${n}. ${name}`,
    where: "स्थान", wait: "आज के लिए इतना ही। अगला कार्य कल शुरू होगा।", bag: "झोले में", chronicle: "इतिवृत्त से", done: "पूर्ण",
    ride: "सीमांत की ओर सवारी करें", rideHint: "आप दोराहे पर पहुँचेंगे, जो सीमांत का प्रवेश है।", stroll: "सैर शुरू करें", guide: "वहाँ जाएँ",
    talk: (who) => `बात करें: ${who}`, look: "आसपास देखें", leave: "बातचीत समाप्त करें",
    notice: {
      stale: "कथा किसी दूसरे उपकरण पर आगे बढ़ चुकी है।", wait: "आज एक कार्य शुरू हो चुका है। कल आगे बढ़ेंगे।",
      denied: "यह अभी संभव नहीं है। कुछ नहीं बदला।", reload: "खेल अद्यतन हुआ है। कृपया पृष्ठ फिर से लोड करें।",
      unreachable: "कनेक्शन नहीं है। अगली कोशिश बताएगी कि यह पहुँचा या नहीं; कुछ भी दो बार नहीं गिना जाता।",
    },
    retry: "फिर कोशिश करें", reload: "पृष्ठ फिर लोड करें", failed: "कथा में आपकी प्रगति लोड नहीं हो सकी। खेल कोशिश जारी रखेगा।",
  },
  zh: {
    title: "争议边地", open: "骑士故事", chapter: (n, name) => `第${n}章 · ${name}`, task: (n, name) => `${n}. ${name}`,
    where: "地点", wait: "今天到此为止。下一项任务明天开始。", bag: "行囊", chronicle: "编年史", done: "已完成",
    ride: "骑马前往边地", rideHint: "你将来到岔路口，那里是边地的入口。", stroll: "开始散步", guide: "前往那里",
    talk: (who) => `交谈：${who}`, look: "四处看看", leave: "结束交谈",
    notice: {
      stale: "故事已在另一台设备上继续。", wait: "今天已经开始了一项任务，明天继续。",
      denied: "现在无法这样做。没有任何改变。", reload: "游戏已更新，请重新加载页面。",
      unreachable: "没有连接。再试一次便知是否已送达；不会重复计算。",
    },
    retry: "再试一次", reload: "重新加载页面", failed: "无法载入你的故事进度。游戏会继续尝试。",
  },
  ja: {
    title: "争いの辺境", open: "騎士の物語", chapter: (n, name) => `第${n}章 · ${name}`, task: (n, name) => `${n}. ${name}`,
    where: "場所", wait: "今日はここまでです。次の務めは明日始まります。", bag: "持ち物", chronicle: "年代記より", done: "完了",
    ride: "辺境へ馬を走らせる", rideHint: "辺境の入口である分かれ道に着きます。", stroll: "散歩を始める", guide: "そこへ行く",
    talk: (who) => `話す：${who}`, look: "あたりを調べる", leave: "会話を終える",
    notice: {
      stale: "別の端末で物語が進んでいます。", wait: "今日はすでに務めが始まっています。続きは明日です。",
      denied: "今はできません。何も変わっていません。", reload: "ゲームが更新されました。ページを再読み込みしてください。",
      unreachable: "接続がありません。届いたかどうかは次の試みで分かります。二重に数えられることはありません。",
    },
    retry: "もう一度試す", reload: "ページを再読み込み", failed: "物語の進み具合を読み込めませんでした。ゲームは試し続けます。",
  },
};
