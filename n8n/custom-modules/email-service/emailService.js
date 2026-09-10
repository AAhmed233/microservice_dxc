'use strict';

const nodemailer = require('nodemailer');

// ---------------------------------------------------------------------------
// createTransporter : construit le transporteur SMTP Nodemailer.
// Aucun identifiant en dur : tout vient des variables d'environnement passees
// par l'appelant (le node n8n transmet $env). Pas de valeur par defaut pour
// l'hote/utilisateur/mot de passe : une config incomplete doit echouer fort,
// jamais silencieusement basculer vers un service non voulu.
// ---------------------------------------------------------------------------
function createTransporter(env) {
  env = env || process.env;

  const host = env.SMTP_HOST;
  const port = Number(env.SMTP_PORT || 587);
  const secure = String(env.SMTP_SECURE || 'false').toLowerCase() === 'true';
  const user = env.SMTP_USER;
  const pass = env.SMTP_PASSWORD;

  if (!host) throw new Error('SMTP_HOST manquant (variable d\'environnement).');
  if (!user || !pass) {
    throw new Error('SMTP_USER / SMTP_PASSWORD manquant(s). Pour Gmail : generer un mot de passe ' +
      'd\'application dans les parametres du compte Google (la validation en deux etapes doit etre activee), ' +
      'puis le renseigner dans .env (jamais dans le code, jamais dans un message).');
  }

  return nodemailer.createTransport({
    host,
    port,
    secure, // true = TLS implicite (port 465). false = STARTTLS (port 587), cas Gmail standard.
    auth: { user, pass }
  });
}

// Masque un IBAN/identifiant de compte : ne montre jamais que les 4 derniers caracteres.
function maskAccount(value) {
  const s = String(value == null ? '' : value);
  return s.length > 4 ? '****' + s.slice(-4) : '****';
}

// ---------------------------------------------------------------------------
// Gabarits multilingues (fr/en/ar/ar-MA). Coherent avec la detection de
// langue deja utilisee par les workflows Agent 3/4/5.
// ---------------------------------------------------------------------------
const TEMPLATES = {
  fr: {
    subject: 'Validation de votre virement bancaire',
    greeting: (name) => 'Bonjour ' + (name || '') + ',',
    intro: (amount, currency) => 'Une demande de virement de ' + amount + ' ' + currency + ' a été créée.',
    amountLabel: 'Montant', sourceLabel: 'Compte source', destLabel: 'Compte destination', dateLabel: 'Date',
    codeIntro: 'Code de validation :',
    codeNote: (min) => 'Ce code expire dans ' + min + ' minutes.',
    button: 'Confirmer le virement',
    linkNote: "Vous pouvez aussi cliquer sur le bouton ci-dessus pour ouvrir la confirmation.",
    footer: "Si vous n'êtes pas à l'origine de cette demande, ignorez cet email : aucune opération ne sera effectuée sans votre confirmation."
  },
  en: {
    subject: 'Validate your bank transfer',
    greeting: (name) => 'Hello ' + (name || '') + ',',
    intro: (amount, currency) => 'A transfer request of ' + amount + ' ' + currency + ' has been created.',
    amountLabel: 'Amount', sourceLabel: 'Source account', destLabel: 'Destination account', dateLabel: 'Date',
    codeIntro: 'Validation code:',
    codeNote: (min) => 'This code expires in ' + min + ' minutes.',
    button: 'Confirm transfer',
    linkNote: 'You can also click the button above to open the confirmation.',
    footer: 'If you did not request this, ignore this email: no operation will be performed without your confirmation.'
  },
  ar: {
    subject: 'تأكيد التحويل البنكي الخاص بك',
    greeting: (name) => 'مرحباً ' + (name || '') + '،',
    intro: (amount, currency) => 'تم إنشاء طلب تحويل بمبلغ ' + amount + ' ' + currency + '.',
    amountLabel: 'المبلغ', sourceLabel: 'الحساب المصدر', destLabel: 'الحساب الوجهة', dateLabel: 'التاريخ',
    codeIntro: 'رمز التأكيد:',
    codeNote: (min) => 'تنتهي صلاحية هذا الرمز خلال ' + min + ' دقائق.',
    button: 'تأكيد التحويل',
    linkNote: 'يمكنك أيضًا النقر على الزر أعلاه لفتح صفحة التأكيد.',
    footer: 'إذا لم تكن أنت من طلب هذا، تجاهل هذا البريد الإلكتروني: لن يتم تنفيذ أي عملية دون تأكيدك.'
  },
  'ar-MA': {
    subject: 'تأكيد التحويل ديالك',
    greeting: (name) => 'أهلا ' + (name || '') + '،',
    intro: (amount, currency) => 'تصاوب طلب ديال التحويل ب ' + amount + ' ' + currency + '.',
    amountLabel: 'المبلغ', sourceLabel: 'الحساب لي غادي يخرج منه الفلوس', destLabel: 'الحساب لي غادي يدخل ليه الفلوس', dateLabel: 'التاريخ',
    codeIntro: 'رمز التأكيد:',
    codeNote: (min) => 'هاد الرمز غادي يسالا الوقت ديالو ف ' + min + ' دقايق.',
    button: 'أكد التحويل',
    linkNote: 'تقدر تضغط زعما على الزر لفوق باش تحل صفحة التأكيد.',
    footer: 'إلا ماشي نتا لي طلب هاد الشي، ما تديرش حساب لهاد الإيميل: ما غاديش تتدار حتى عملية بلا تأكيد ديالك.'
  }
};

function pickTemplate(lang) {
  return TEMPLATES[lang] || TEMPLATES.fr;
}

function buildHtml(t, p) {
  return (
    '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto">' +
    '<p>' + t.greeting(p.userName) + '</p>' +
    '<p>' + t.intro(p.amount, p.currency) + '</p>' +
    '<table style="width:100%;border-collapse:collapse;margin:16px 0">' +
    '<tr><td style="color:#666;padding:4px 0">' + t.amountLabel + '</td><td style="text-align:right;font-weight:bold">' + p.amount + ' ' + p.currency + '</td></tr>' +
    '<tr><td style="color:#666;padding:4px 0">' + t.sourceLabel + '</td><td style="text-align:right">' + p.sourceLabel + '</td></tr>' +
    '<tr><td style="color:#666;padding:4px 0">' + t.destLabel + '</td><td style="text-align:right">' + p.destLabel + '</td></tr>' +
    '<tr><td style="color:#666;padding:4px 0">' + t.dateLabel + '</td><td style="text-align:right">' + p.dateStr + '</td></tr>' +
    '</table>' +
    (p.code ? (
      '<p>' + t.codeIntro + '</p>' +
      '<p style="font-size:32px;font-weight:bold;letter-spacing:6px;text-align:center;background:#f2f2f2;padding:12px;border-radius:8px">' + p.code + '</p>'
    ) : '') +
    '<p style="color:#888;font-size:12px">' + t.codeNote(p.expiresMinutes) + '</p>' +
    '<p style="text-align:center;margin:24px 0">' +
    '<a href="' + p.confirmUrl + '" style="background:#0a5;color:white;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block">' + t.button + '</a>' +
    '</p>' +
    '<p style="color:#999;font-size:11px">' + t.linkNote + '</p>' +
    '<p style="color:#aaa;font-size:11px">' + t.footer + '</p>' +
    '</div>'
  );
}

function buildText(t, p) {
  return [
    t.greeting(p.userName),
    t.intro(p.amount, p.currency),
    '',
    t.amountLabel + ': ' + p.amount + ' ' + p.currency,
    t.sourceLabel + ': ' + p.sourceLabel,
    t.destLabel + ': ' + p.destLabel,
    t.dateLabel + ': ' + p.dateStr,
    '',
    p.code ? (t.codeIntro + ' ' + p.code) : null,
    t.codeNote(p.expiresMinutes),
    '',
    t.button + ': ' + p.confirmUrl,
    '',
    t.footer
  ].filter(function (line) { return line !== null; }).join('\n');
}

// ---------------------------------------------------------------------------
// sendTransferValidationEmail : point d'entree unique utilise par les
// workflows n8n. N'accepte QUE des donnees deja masquees/verifiees par
// l'appelant (aucun IBAN complet, aucun JWT, aucun secret bancaire ici).
//
// params:
//   env            objet environnement (SMTP_HOST, SMTP_PORT, SMTP_SECURE,
//                  SMTP_USER, SMTP_PASSWORD, EMAIL_FROM) ; defaut process.env
//   toEmail        destinataire
//   userName       nom/identifiant affiche dans la salutation
//   amount, currency
//   sourceLabel, destLabel   libelles DEJA masques (ex: "Compte ****0101")
//   code           code de validation a 6 chiffres (optionnel)
//   confirmUrl     URL de confirmation (webhook Agent 5) avec token
//   expiresMinutes duree de validite affichee
//   dateStr        date/heure affichee (optionnel, sinon "maintenant")
//   language       'fr' | 'en' | 'ar' | 'ar-MA' (defaut 'fr')
// ---------------------------------------------------------------------------
async function sendTransferValidationEmail(params) {
  params = params || {};
  if (!params.toEmail) throw new Error('toEmail manquant.');
  if (!params.confirmUrl) throw new Error('confirmUrl manquant.');

  const env = params.env || process.env;
  const transporter = createTransporter(env);
  const t = pickTemplate(params.language);

  const p = {
    userName: params.userName || '',
    amount: params.amount,
    currency: params.currency || 'MAD',
    sourceLabel: params.sourceLabel || '',
    destLabel: params.destLabel || '',
    dateStr: params.dateStr || new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Casablanca' }),
    code: params.code || null,
    confirmUrl: params.confirmUrl,
    expiresMinutes: params.expiresMinutes || 5
  };

  const from = env.EMAIL_FROM || env.SMTP_FROM;
  if (!from) throw new Error('EMAIL_FROM (ou SMTP_FROM) manquant.');

  const info = await transporter.sendMail({
    from,
    to: params.toEmail,
    subject: t.subject,
    text: buildText(t, p),
    html: buildHtml(t, p)
  });

  return { messageId: info.messageId, accepted: info.accepted, rejected: info.rejected, response: info.response };
}

module.exports = { createTransporter, sendTransferValidationEmail, maskAccount };
