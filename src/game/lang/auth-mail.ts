import type { Lang } from "@/game/i18n";

/** Account mails (sign-up, sign-in link, password, address change, code). */
export type AuthMailKind = "signup" | "invite" | "magiclink" | "recovery" | "email_change" | "reauthentication";
type Part = { subject: string; body: string; cta: string; note: string };
export type AuthMailText = Record<AuthMailKind, Part> & { /** "from … to …" of an address change */ from: string; to: string; sign: string };

export const AUTH_MAIL: Record<Lang, AuthMailText> = {
  de: {
    signup: { subject: "Willkommen in Samenland: Bestätige deine E-Mail", body: "Schön, dass du da bist! Samenland ist ein Multiplayer-Dorf, das in Echtzeit über Monate wächst. Bestätige noch deine E-Mail-Adresse, dann kannst du dein eigenes Dorf pflanzen.", cta: "E-Mail bestätigen", note: "Du hast dich nicht bei Samenland angemeldet? Dann kannst du diese Nachricht einfach ignorieren." },
    invite: { subject: "Du bist nach Samenland eingeladen", body: "Du bist nach Samenland eingeladen, in ein Multiplayer-Dorf, das in Echtzeit über Monate wächst. Nimm die Einladung an und lege dein Konto an.", cta: "Einladung annehmen", note: "Du hast keine Einladung erwartet? Dann kannst du diese Nachricht einfach ignorieren." },
    magiclink: { subject: "Dein Anmeldelink für Samenland", body: "Mit diesem Link meldest du dich bei Samenland an. Er gilt nur kurze Zeit.", cta: "Anmelden", note: "Du hast keinen Link angefordert? Dann kannst du diese Nachricht einfach ignorieren." },
    recovery: { subject: "Samenland: Passwort zurücksetzen", body: "Du möchtest dein Passwort für Samenland zurücksetzen. Über den Link vergibst du ein neues.", cta: "Neues Passwort vergeben", note: "Du hast das nicht angefordert? Dann ignoriere diese Nachricht, dein Passwort bleibt, wie es ist." },
    email_change: { subject: "Samenland: Bestätige deine neue E-Mail-Adresse", body: "Du möchtest die E-Mail-Adresse deines Kontos bei Samenland ändern. Bitte bestätige die Änderung.", cta: "Änderung bestätigen", note: "Du hast das nicht angefordert? Dann bestätige nichts und ändere vorsichtshalber dein Passwort." },
    reauthentication: { subject: "Dein Bestätigungscode für Samenland", body: "Mit diesem Code bestätigst du bei Samenland, dass du es bist. Er gilt nur kurze Zeit.", cta: "", note: "Du hast keinen Code angefordert? Dann kannst du diese Nachricht einfach ignorieren." },
    from: "Bisher", to: "Neu", sign: "Dein Schreiber aus Samenland",
  },
  en: {
    signup: { subject: "Welcome to Samenland: confirm your email", body: "Good to have you here! Samenland is a multiplayer village that grows in real time over months. Just confirm your email address, then you can plant your own village.", cta: "Confirm email", note: "You did not sign up for Samenland? Then you can simply ignore this message." },
    invite: { subject: "You are invited to Samenland", body: "You are invited to Samenland, a multiplayer village that grows in real time over months. Accept the invitation and create your account.", cta: "Accept invitation", note: "You were not expecting an invitation? Then you can simply ignore this message." },
    magiclink: { subject: "Your sign-in link for Samenland", body: "This link signs you in to Samenland. It is valid for a short time only.", cta: "Sign in", note: "You did not ask for a link? Then you can simply ignore this message." },
    recovery: { subject: "Samenland: reset your password", body: "You asked to reset your password for Samenland. Follow the link to choose a new one.", cta: "Choose a new password", note: "You did not ask for this? Then ignore this message; your password stays as it is." },
    email_change: { subject: "Samenland: confirm your new email address", body: "You asked to change the email address of your Samenland account. Please confirm the change.", cta: "Confirm change", note: "You did not ask for this? Then confirm nothing and change your password to be safe." },
    reauthentication: { subject: "Your confirmation code for Samenland", body: "This code confirms to Samenland that it is really you. It is valid for a short time only.", cta: "", note: "You did not ask for a code? Then you can simply ignore this message." },
    from: "Until now", to: "New", sign: "Your scribe from Samenland",
  },
  fr: {
    signup: { subject: "Bienvenue à Samenland : confirme ton adresse e-mail", body: "Ravi de t’accueillir ! Samenland est un village multijoueur qui grandit en temps réel pendant des mois. Confirme ton adresse e-mail, puis plante ton propre village.", cta: "Confirmer l’adresse", note: "Tu ne t’es pas inscrit à Samenland ? Ignore simplement ce message." },
    invite: { subject: "Une invitation à Samenland", body: "On t’invite à Samenland, un village multijoueur qui grandit en temps réel pendant des mois. Accepte l’invitation et crée ton compte.", cta: "Accepter l’invitation", note: "Tu n’attendais pas d’invitation ? Ignore simplement ce message." },
    magiclink: { subject: "Ton lien de connexion à Samenland", body: "Ce lien te connecte à Samenland. Il n’est valable que peu de temps.", cta: "Se connecter", note: "Tu n’as pas demandé de lien ? Ignore simplement ce message." },
    recovery: { subject: "Samenland : réinitialise ton mot de passe", body: "Tu as demandé à réinitialiser ton mot de passe pour Samenland. Suis le lien pour en choisir un nouveau.", cta: "Choisir un mot de passe", note: "Tu n’as rien demandé ? Ignore ce message, ton mot de passe reste inchangé." },
    email_change: { subject: "Samenland : confirme ta nouvelle adresse e-mail", body: "Tu as demandé à changer l’adresse e-mail de ton compte Samenland. Confirme ce changement.", cta: "Confirmer le changement", note: "Tu n’as rien demandé ? Ne confirme rien et change ton mot de passe par prudence." },
    reauthentication: { subject: "Ton code de confirmation pour Samenland", body: "Ce code confirme à Samenland que c’est bien toi. Il n’est valable que peu de temps.", cta: "", note: "Tu n’as pas demandé de code ? Ignore simplement ce message." },
    from: "Jusqu’ici", to: "Nouvelle", sign: "Ton scribe de Samenland",
  },
  es: {
    signup: { subject: "Te damos la bienvenida a Samenland: confirma tu correo", body: "¡Qué bien que estés aquí! Samenland es un pueblo multijugador que crece en tiempo real durante meses. Confirma tu correo y podrás plantar tu propio pueblo.", cta: "Confirmar correo", note: "¿No te has registrado en Samenland? Entonces puedes ignorar este mensaje." },
    invite: { subject: "Tienes una invitación a Samenland", body: "Te invitan a Samenland, un pueblo multijugador que crece en tiempo real durante meses. Acepta la invitación y crea tu cuenta.", cta: "Aceptar invitación", note: "¿No esperabas una invitación? Entonces puedes ignorar este mensaje." },
    magiclink: { subject: "Tu enlace de acceso a Samenland", body: "Con este enlace inicias sesión en Samenland. Solo es válido durante poco tiempo.", cta: "Iniciar sesión", note: "¿No has pedido ningún enlace? Entonces puedes ignorar este mensaje." },
    recovery: { subject: "Samenland: restablece tu contraseña", body: "Has pedido restablecer tu contraseña de Samenland. Sigue el enlace para elegir una nueva.", cta: "Elegir nueva contraseña", note: "¿No lo has pedido tú? Ignora este mensaje; tu contraseña no cambiará." },
    email_change: { subject: "Samenland: confirma tu nuevo correo", body: "Has pedido cambiar el correo de tu cuenta de Samenland. Confirma el cambio, por favor.", cta: "Confirmar cambio", note: "¿No lo has pedido tú? No confirmes nada y cambia tu contraseña por precaución." },
    reauthentication: { subject: "Tu código de confirmación para Samenland", body: "Con este código confirmas a Samenland que eres tú. Solo es válido durante poco tiempo.", cta: "", note: "¿No has pedido ningún código? Entonces puedes ignorar este mensaje." },
    from: "Hasta ahora", to: "Nuevo", sign: "Tu escribano de Samenland",
  },
  ar: {
    signup: { subject: "مرحباً بك في Samenland: أكّد بريدك الإلكتروني", body: "يسعدنا وجودك هنا! Samenland قرية جماعية تنمو في الوقت الحقيقي على مدى أشهر. أكّد بريدك الإلكتروني، ثم ازرع قريتك الخاصة.", cta: "تأكيد البريد الإلكتروني", note: "لم تسجّل في Samenland؟ يمكنك ببساطة تجاهل هذه الرسالة." },
    invite: { subject: "دعوة إلى Samenland", body: "أنت مدعو إلى Samenland، قرية جماعية تنمو في الوقت الحقيقي على مدى أشهر. اقبل الدعوة وأنشئ حسابك.", cta: "قبول الدعوة", note: "لم تكن تنتظر دعوة؟ يمكنك ببساطة تجاهل هذه الرسالة." },
    magiclink: { subject: "رابط تسجيل الدخول إلى Samenland", body: "بهذا الرابط تسجّل الدخول إلى Samenland. وهو صالح لفترة قصيرة فقط.", cta: "تسجيل الدخول", note: "لم تطلب رابطاً؟ يمكنك ببساطة تجاهل هذه الرسالة." },
    recovery: { subject: "Samenland: إعادة تعيين كلمة السر", body: "طلبت إعادة تعيين كلمة السر الخاصة بك في Samenland. اتبع الرابط لاختيار كلمة جديدة.", cta: "اختيار كلمة سر جديدة", note: "لم تطلب ذلك؟ تجاهل هذه الرسالة، وستبقى كلمة السر كما هي." },
    email_change: { subject: "Samenland: أكّد بريدك الإلكتروني الجديد", body: "طلبت تغيير البريد الإلكتروني لحسابك في Samenland. يُرجى تأكيد التغيير.", cta: "تأكيد التغيير", note: "لم تطلب ذلك؟ لا تؤكّد شيئاً وغيّر كلمة السر احتياطاً." },
    reauthentication: { subject: "رمز التأكيد الخاص بك في Samenland", body: "بهذا الرمز تؤكّد لـ Samenland أنك أنت. وهو صالح لفترة قصيرة فقط.", cta: "", note: "لم تطلب رمزاً؟ يمكنك ببساطة تجاهل هذه الرسالة." },
    from: "الحالي", to: "الجديد", sign: "كاتبك من Samenland",
  },
  hi: {
    signup: { subject: "Samenland में आपका स्वागत है: अपना ईमेल सत्यापित करें", body: "आपके आने से हमें खुशी है! Samenland एक मल्टीप्लेयर गाँव है जो महीनों तक वास्तविक समय में बढ़ता है। बस अपना ईमेल सत्यापित करें, फिर अपना गाँव बसाएँ।", cta: "ईमेल सत्यापित करें", note: "आपने Samenland में पंजीकरण नहीं किया? तो इस संदेश को अनदेखा कर दें।" },
    invite: { subject: "आपको Samenland में आमंत्रित किया गया है", body: "आपको Samenland में आमंत्रित किया गया है, एक मल्टीप्लेयर गाँव जो महीनों तक वास्तविक समय में बढ़ता है। निमंत्रण स्वीकार करें और अपना खाता बनाएँ।", cta: "निमंत्रण स्वीकार करें", note: "आपको निमंत्रण की उम्मीद नहीं थी? तो इस संदेश को अनदेखा कर दें।" },
    magiclink: { subject: "Samenland के लिए आपका लॉग इन लिंक", body: "इस लिंक से आप Samenland में लॉग इन करते हैं। यह थोड़े समय के लिए ही मान्य है।", cta: "लॉग इन करें", note: "आपने लिंक नहीं माँगा? तो इस संदेश को अनदेखा कर दें।" },
    recovery: { subject: "Samenland: पासवर्ड रीसेट करें", body: "आपने Samenland का पासवर्ड रीसेट करने का अनुरोध किया है। नया पासवर्ड चुनने के लिए लिंक खोलें।", cta: "नया पासवर्ड चुनें", note: "यह अनुरोध आपका नहीं था? तो इस संदेश को अनदेखा करें, आपका पासवर्ड वही रहेगा।" },
    email_change: { subject: "Samenland: अपना नया ईमेल पता सत्यापित करें", body: "आपने अपने Samenland खाते का ईमेल पता बदलने का अनुरोध किया है। कृपया बदलाव की पुष्टि करें।", cta: "बदलाव की पुष्टि करें", note: "यह अनुरोध आपका नहीं था? तो पुष्टि न करें और सावधानी के लिए अपना पासवर्ड बदल लें।" },
    reauthentication: { subject: "Samenland के लिए आपका पुष्टि कोड", body: "इस कोड से Samenland को पुष्टि मिलती है कि यह आप ही हैं। यह थोड़े समय के लिए ही मान्य है।", cta: "", note: "आपने कोड नहीं माँगा? तो इस संदेश को अनदेखा कर दें।" },
    from: "अब तक", to: "नया", sign: "Samenland से आपका मुंशी",
  },
  zh: {
    signup: { subject: "欢迎来到Samenland：请确认你的邮箱", body: "很高兴你来到这里！Samenland是一个多人共享的村庄，在真实时间里成长数月。确认邮箱后，你就可以种下自己的村庄。", cta: "确认邮箱", note: "你没有注册Samenland？忽略这封邮件即可。" },
    invite: { subject: "邀请你来到Samenland", body: "你受邀来到Samenland，一个在真实时间里成长数月的多人村庄。接受邀请并创建你的账号吧。", cta: "接受邀请", note: "你并未期待这份邀请？忽略这封邮件即可。" },
    magiclink: { subject: "你的Samenland登录链接", body: "通过此链接即可登录Samenland。链接仅在短时间内有效。", cta: "登录", note: "你没有申请链接？忽略这封邮件即可。" },
    recovery: { subject: "Samenland：重置密码", body: "你申请重置Samenland的密码。请通过链接设置新密码。", cta: "设置新密码", note: "这不是你的操作？请忽略这封邮件，你的密码不会改变。" },
    email_change: { subject: "Samenland：请确认你的新邮箱", body: "你申请更改Samenland账号的邮箱地址。请确认此更改。", cta: "确认更改", note: "这不是你的操作？请不要确认，并为安全起见更改密码。" },
    reauthentication: { subject: "你的Samenland确认码", body: "此确认码用于向Samenland证明是你本人。仅在短时间内有效。", cta: "", note: "你没有申请确认码？忽略这封邮件即可。" },
    from: "原邮箱", to: "新邮箱", sign: "来自Samenland的书记员",
  },
  ja: {
    signup: { subject: "Samenlandへようこそ：メールアドレスをご確認ください", body: "ようこそお越しくださいました。Samenlandは、みんなの村が実時間で何か月もかけて育つゲームです。メールアドレスを確認したら、あなたの村を植えましょう。", cta: "メールアドレスを確認", note: "Samenlandに登録した覚えがない場合は、このメールを無視してください。" },
    invite: { subject: "Samenlandへの招待", body: "Samenlandへ招待されました。みんなの村が実時間で何か月もかけて育つゲームです。招待を受けて、アカウントを作成してください。", cta: "招待を受ける", note: "招待に心当たりがない場合は、このメールを無視してください。" },
    magiclink: { subject: "Samenlandのログインリンク", body: "このリンクからSamenlandにログインできます。有効なのは短い間だけです。", cta: "ログイン", note: "リンクを求めた覚えがない場合は、このメールを無視してください。" },
    recovery: { subject: "Samenland：パスワードの再設定", body: "Samenlandのパスワード再設定のご依頼を受け付けました。リンクから新しいパスワードを設定してください。", cta: "新しいパスワードを設定", note: "心当たりがない場合は、このメールを無視してください。パスワードは変わりません。" },
    email_change: { subject: "Samenland：新しいメールアドレスをご確認ください", body: "Samenlandのアカウントのメールアドレス変更のご依頼を受け付けました。変更を確認してください。", cta: "変更を確認", note: "心当たりがない場合は確認せず、念のためパスワードを変更してください。" },
    reauthentication: { subject: "Samenlandの確認コード", body: "このコードで、ご本人であることをSamenlandに示せます。有効なのは短い間だけです。", cta: "", note: "コードを求めた覚えがない場合は、このメールを無視してください。" },
    from: "これまで", to: "新しいアドレス", sign: "Samenlandの書記",
  },
};
