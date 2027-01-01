import type { Lang } from "../i18n";

/** Account mails (confirm address, new password, …): sent before a player has a village, so they name the game. */
export type AuthMailKind = "signup" | "invite" | "magiclink" | "recovery" | "email_change" | "reauthentication";
/** `cta` is empty where the mail carries a code instead of a button. */
type Mail = { subject: string; title: string; body: string; cta: string; ignore: string };
export type AuthMailText = { sign: string } & Record<AuthMailKind, Mail>;

export const AUTH_MAIL: Record<Lang, AuthMailText> = {
  de: {
    sign: "Dein Samenland",
    signup: { subject: "Samenland: Bestätige deine E-Mail-Adresse", title: "Willkommen in Samenland", body: "Schön, dass du dabei bist! Bestätige noch deine E-Mail-Adresse, dann kannst du dein Dorf gründen.", cta: "E-Mail bestätigen", ignore: "Du hast kein Konto bei Samenland angelegt? Dann kannst du diese E-Mail ignorieren." },
    invite: { subject: "Einladung nach Samenland", title: "Du bist nach Samenland eingeladen", body: "Du wurdest eingeladen, in Samenland ein eigenes Dorf zu gründen. Nimm die Einladung an und lege dein Konto an.", cta: "Einladung annehmen", ignore: "Du hast diese Einladung nicht erwartet? Dann kannst du diese E-Mail ignorieren." },
    magiclink: { subject: "Samenland: Dein Link zum Anmelden", title: "Anmelden bei Samenland", body: "Mit diesem Link meldest du dich bei Samenland an. Er gilt nur kurze Zeit.", cta: "Anmelden", ignore: "Du hast den Link nicht angefordert? Dann kannst du diese E-Mail ignorieren." },
    recovery: { subject: "Samenland: Passwort zurücksetzen", title: "Neues Passwort für Samenland", body: "Du möchtest dein Passwort für Samenland zurücksetzen. Über den Knopf legst du ein neues fest.", cta: "Neues Passwort festlegen", ignore: "Du hast das nicht angefordert? Dann kannst du diese E-Mail ignorieren. Dein Passwort bleibt unverändert." },
    email_change: { subject: "Samenland: Bestätige deine neue E-Mail-Adresse", title: "Neue E-Mail-Adresse für Samenland", body: "Du möchtest die E-Mail-Adresse deines Kontos bei Samenland ändern. Bitte bestätige die Änderung.", cta: "Änderung bestätigen", ignore: "Du hast das nicht angefordert? Dann ändere bitte gleich dein Passwort in Samenland." },
    reauthentication: { subject: "Samenland: Dein Bestätigungscode", title: "Dein Bestätigungscode für Samenland", body: "Gib diesen Code in Samenland ein. Er gilt nur kurze Zeit.", cta: "", ignore: "Du hast keinen Code angefordert? Dann kannst du diese E-Mail ignorieren." },
  },
  en: {
    sign: "Your Samenland",
    signup: { subject: "Samenland: Confirm your email address", title: "Welcome to Samenland", body: "It is good to have you with us! Just confirm your email address, then you can found your village.", cta: "Confirm email", ignore: "You did not create a Samenland account? Then you can ignore this email." },
    invite: { subject: "An invitation to Samenland", title: "You are invited to Samenland", body: "You have been invited to found a village of your own in Samenland. Accept the invitation and create your account.", cta: "Accept invitation", ignore: "You were not expecting this invitation? Then you can ignore this email." },
    magiclink: { subject: "Samenland: Your sign-in link", title: "Sign in to Samenland", body: "This link signs you in to Samenland. It is valid for a short time only.", cta: "Sign in", ignore: "You did not ask for this link? Then you can ignore this email." },
    recovery: { subject: "Samenland: Reset your password", title: "New password for Samenland", body: "You asked to reset your Samenland password. Use the button to choose a new one.", cta: "Choose a new password", ignore: "You did not ask for this? Then you can ignore this email. Your password stays the same." },
    email_change: { subject: "Samenland: Confirm your new email address", title: "New email address for Samenland", body: "You asked to change the email address of your Samenland account. Please confirm the change.", cta: "Confirm change", ignore: "You did not ask for this? Then please change your Samenland password right away." },
    reauthentication: { subject: "Samenland: Your confirmation code", title: "Your confirmation code for Samenland", body: "Enter this code in Samenland. It is valid for a short time only.", cta: "", ignore: "You did not ask for a code? Then you can ignore this email." },
  },
  fr: {
    sign: "Votre Samenland",
    signup: { subject: "Samenland : confirmez votre adresse e-mail", title: "Bienvenue à Samenland", body: "Nous sommes heureux de vous accueillir ! Confirmez votre adresse e-mail, puis fondez votre village.", cta: "Confirmer l'adresse", ignore: "Vous n'avez pas créé de compte Samenland ? Ignorez simplement cet e-mail." },
    invite: { subject: "Invitation à Samenland", title: "Vous êtes invité à Samenland", body: "On vous invite à fonder votre propre village à Samenland. Acceptez l'invitation et créez votre compte.", cta: "Accepter l'invitation", ignore: "Vous n'attendiez pas cette invitation ? Ignorez simplement cet e-mail." },
    magiclink: { subject: "Samenland : votre lien de connexion", title: "Connexion à Samenland", body: "Ce lien vous connecte à Samenland. Il n'est valable que peu de temps.", cta: "Se connecter", ignore: "Vous n'avez pas demandé ce lien ? Ignorez simplement cet e-mail." },
    recovery: { subject: "Samenland : réinitialiser votre mot de passe", title: "Nouveau mot de passe pour Samenland", body: "Vous souhaitez réinitialiser votre mot de passe Samenland. Le bouton vous permet d'en choisir un nouveau.", cta: "Choisir un mot de passe", ignore: "Vous n'avez rien demandé ? Ignorez simplement cet e-mail. Votre mot de passe reste inchangé." },
    email_change: { subject: "Samenland : confirmez votre nouvelle adresse e-mail", title: "Nouvelle adresse e-mail pour Samenland", body: "Vous souhaitez changer l'adresse e-mail de votre compte Samenland. Merci de confirmer ce changement.", cta: "Confirmer le changement", ignore: "Vous n'avez rien demandé ? Changez alors tout de suite votre mot de passe Samenland." },
    reauthentication: { subject: "Samenland : votre code de confirmation", title: "Votre code de confirmation pour Samenland", body: "Saisissez ce code dans Samenland. Il n'est valable que peu de temps.", cta: "", ignore: "Vous n'avez pas demandé de code ? Ignorez simplement cet e-mail." },
  },
  es: {
    sign: "Tu Samenland",
    signup: { subject: "Samenland: confirma tu correo electrónico", title: "Te damos la bienvenida a Samenland", body: "¡Qué bien que estés aquí! Confirma tu correo electrónico y podrás fundar tu aldea.", cta: "Confirmar correo", ignore: "¿No has creado una cuenta en Samenland? Entonces puedes ignorar este correo." },
    invite: { subject: "Invitación a Samenland", title: "Tienes una invitación a Samenland", body: "Te han invitado a fundar tu propia aldea en Samenland. Acepta la invitación y crea tu cuenta.", cta: "Aceptar invitación", ignore: "¿No esperabas esta invitación? Entonces puedes ignorar este correo." },
    magiclink: { subject: "Samenland: tu enlace para iniciar sesión", title: "Inicia sesión en Samenland", body: "Con este enlace inicias sesión en Samenland. Solo es válido durante poco tiempo.", cta: "Iniciar sesión", ignore: "¿No has pedido este enlace? Entonces puedes ignorar este correo." },
    recovery: { subject: "Samenland: restablece tu contraseña", title: "Nueva contraseña para Samenland", body: "Has pedido restablecer tu contraseña de Samenland. Con el botón puedes elegir una nueva.", cta: "Elegir nueva contraseña", ignore: "¿No lo has pedido? Entonces puedes ignorar este correo. Tu contraseña no cambia." },
    email_change: { subject: "Samenland: confirma tu nuevo correo electrónico", title: "Nuevo correo electrónico para Samenland", body: "Has pedido cambiar el correo electrónico de tu cuenta de Samenland. Confirma el cambio, por favor.", cta: "Confirmar cambio", ignore: "¿No lo has pedido? Entonces cambia cuanto antes tu contraseña de Samenland." },
    reauthentication: { subject: "Samenland: tu código de confirmación", title: "Tu código de confirmación para Samenland", body: "Introduce este código en Samenland. Solo es válido durante poco tiempo.", cta: "", ignore: "¿No has pedido ningún código? Entonces puedes ignorar este correo." },
  },
  ar: {
    sign: "فريق Samenland",
    signup: { subject: "Samenland: أكّد بريدك الإلكتروني", title: "مرحبًا بك في Samenland", body: "يسعدنا انضمامك إلينا! أكّد بريدك الإلكتروني، ثم يمكنك تأسيس قريتك.", cta: "تأكيد البريد الإلكتروني", ignore: "لم تنشئ حسابًا في Samenland؟ يمكنك تجاهل هذه الرسالة." },
    invite: { subject: "دعوة إلى Samenland", title: "أنت مدعو إلى Samenland", body: "تلقيت دعوة لتأسيس قريتك الخاصة في Samenland. اقبل الدعوة وأنشئ حسابك.", cta: "قبول الدعوة", ignore: "لم تكن تتوقع هذه الدعوة؟ يمكنك تجاهل هذه الرسالة." },
    magiclink: { subject: "Samenland: رابط تسجيل الدخول", title: "تسجيل الدخول إلى Samenland", body: "بهذا الرابط تسجل الدخول إلى Samenland. وهو صالح لوقت قصير فقط.", cta: "تسجيل الدخول", ignore: "لم تطلب هذا الرابط؟ يمكنك تجاهل هذه الرسالة." },
    recovery: { subject: "Samenland: إعادة تعيين كلمة السر", title: "كلمة سر جديدة لـ Samenland", body: "طلبت إعادة تعيين كلمة السر الخاصة بك في Samenland. استخدم الزر لاختيار كلمة سر جديدة.", cta: "اختيار كلمة سر جديدة", ignore: "لم تطلب ذلك؟ يمكنك تجاهل هذه الرسالة، وستبقى كلمة السر كما هي." },
    email_change: { subject: "Samenland: أكّد بريدك الإلكتروني الجديد", title: "بريد إلكتروني جديد لـ Samenland", body: "طلبت تغيير البريد الإلكتروني لحسابك في Samenland. يرجى تأكيد التغيير.", cta: "تأكيد التغيير", ignore: "لم تطلب ذلك؟ غيّر كلمة السر في Samenland فورًا." },
    reauthentication: { subject: "Samenland: رمز التأكيد", title: "رمز التأكيد الخاص بك في Samenland", body: "أدخل هذا الرمز في Samenland. وهو صالح لوقت قصير فقط.", cta: "", ignore: "لم تطلب رمزًا؟ يمكنك تجاهل هذه الرسالة." },
  },
  hi: {
    sign: "आपका Samenland",
    signup: { subject: "Samenland: अपना ईमेल पता सत्यापित करें", title: "Samenland में आपका स्वागत है", body: "आपके आने से हमें खुशी हुई! अपना ईमेल पता सत्यापित करें, फिर आप अपना गाँव बसा सकते हैं।", cta: "ईमेल सत्यापित करें", ignore: "आपने Samenland में खाता नहीं बनाया? तो इस ईमेल को अनदेखा करें।" },
    invite: { subject: "Samenland का निमंत्रण", title: "आपको Samenland में आमंत्रित किया गया है", body: "आपको Samenland में अपना गाँव बसाने का निमंत्रण मिला है। निमंत्रण स्वीकार करें और अपना खाता बनाएँ।", cta: "निमंत्रण स्वीकार करें", ignore: "आपको इस निमंत्रण की उम्मीद नहीं थी? तो इस ईमेल को अनदेखा करें।" },
    magiclink: { subject: "Samenland: आपका प्रवेश लिंक", title: "Samenland में प्रवेश करें", body: "इस लिंक से आप Samenland में प्रवेश करते हैं। यह थोड़े समय के लिए ही मान्य है।", cta: "प्रवेश करें", ignore: "आपने यह लिंक नहीं माँगा? तो इस ईमेल को अनदेखा करें।" },
    recovery: { subject: "Samenland: पासवर्ड रीसेट करें", title: "Samenland के लिए नया पासवर्ड", body: "आपने Samenland का पासवर्ड रीसेट करने का अनुरोध किया है। बटन से नया पासवर्ड चुनें।", cta: "नया पासवर्ड चुनें", ignore: "आपने यह अनुरोध नहीं किया? तो इस ईमेल को अनदेखा करें। आपका पासवर्ड नहीं बदलेगा।" },
    email_change: { subject: "Samenland: अपना नया ईमेल पता सत्यापित करें", title: "Samenland के लिए नया ईमेल पता", body: "आपने अपने Samenland खाते का ईमेल पता बदलने का अनुरोध किया है। कृपया बदलाव की पुष्टि करें।", cta: "बदलाव की पुष्टि करें", ignore: "आपने यह अनुरोध नहीं किया? तो तुरंत अपना Samenland पासवर्ड बदलें।" },
    reauthentication: { subject: "Samenland: आपका पुष्टि कोड", title: "Samenland के लिए आपका पुष्टि कोड", body: "यह कोड Samenland में दर्ज करें। यह थोड़े समय के लिए ही मान्य है।", cta: "", ignore: "आपने कोड नहीं माँगा? तो इस ईमेल को अनदेखा करें।" },
  },
  zh: {
    sign: "Samenland",
    signup: { subject: "Samenland：请确认你的邮箱", title: "欢迎来到Samenland", body: "很高兴你的加入！确认邮箱后，你就可以建立自己的村庄了。", cta: "确认邮箱", ignore: "你没有注册过Samenland账号？请忽略这封邮件。" },
    invite: { subject: "Samenland邀请函", title: "邀请你来到Samenland", body: "有人邀请你在Samenland建立自己的村庄。接受邀请，创建你的账号吧。", cta: "接受邀请", ignore: "这不是你期待的邀请？请忽略这封邮件。" },
    magiclink: { subject: "Samenland：你的登录链接", title: "登录Samenland", body: "点击此链接即可登录Samenland。链接仅在短时间内有效。", cta: "登录", ignore: "你没有申请过这个链接？请忽略这封邮件。" },
    recovery: { subject: "Samenland：重置密码", title: "设置Samenland新密码", body: "你申请了重置Samenland密码。点击按钮即可设置新密码。", cta: "设置新密码", ignore: "这不是你的申请？请忽略这封邮件，你的密码不会改变。" },
    email_change: { subject: "Samenland：请确认你的新邮箱", title: "更换Samenland邮箱", body: "你申请了更换Samenland账号的邮箱。请确认这项更改。", cta: "确认更改", ignore: "这不是你的申请？请立即修改你的Samenland密码。" },
    reauthentication: { subject: "Samenland：你的验证码", title: "你的Samenland验证码", body: "请在Samenland中输入此验证码。验证码仅在短时间内有效。", cta: "", ignore: "你没有申请过验证码？请忽略这封邮件。" },
  },
  ja: {
    sign: "Samenland",
    signup: { subject: "Samenland：メールアドレスの確認", title: "Samenlandへようこそ", body: "ご登録ありがとうございます。メールアドレスを確認すると、あなたの村をつくれます。", cta: "メールアドレスを確認", ignore: "Samenlandに登録したお心当たりがない場合は、このメールを無視してください。" },
    invite: { subject: "Samenlandへの招待", title: "Samenlandに招待されています", body: "Samenlandで自分の村をつくるよう招待されました。招待を受けて、アカウントを作成してください。", cta: "招待を受ける", ignore: "招待にお心当たりがない場合は、このメールを無視してください。" },
    magiclink: { subject: "Samenland：ログイン用リンク", title: "Samenlandにログイン", body: "このリンクからSamenlandにログインできます。有効なのは短い間だけです。", cta: "ログイン", ignore: "リンクを依頼したお心当たりがない場合は、このメールを無視してください。" },
    recovery: { subject: "Samenland：パスワードの再設定", title: "Samenlandの新しいパスワード", body: "Samenlandのパスワード再設定の依頼を受け付けました。ボタンから新しいパスワードを設定してください。", cta: "新しいパスワードを設定", ignore: "お心当たりがない場合は、このメールを無視してください。パスワードは変わりません。" },
    email_change: { subject: "Samenland：新しいメールアドレスの確認", title: "Samenlandの新しいメールアドレス", body: "Samenlandのアカウントのメールアドレス変更の依頼を受け付けました。変更を確認してください。", cta: "変更を確認", ignore: "お心当たりがない場合は、すぐにSamenlandのパスワードを変更してください。" },
    reauthentication: { subject: "Samenland：確認コード", title: "Samenlandの確認コード", body: "このコードをSamenlandに入力してください。有効なのは短い間だけです。", cta: "", ignore: "コードを依頼したお心当たりがない場合は、このメールを無視してください。" },
  },
};
