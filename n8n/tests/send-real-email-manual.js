// =============================================================================
// Test manuel d'envoi REEL (pas un mock) -- a executer VOUS-MEME une fois
// SMTP_PASSWORD renseigne dans .env (mot de passe d'application Google,
// genere sur https://myaccount.google.com/apppasswords).
//
// Ne fait PARTIE d'aucune suite automatique : necessite un vrai reseau et de
// vrais identifiants, donc jamais execute automatiquement par un agent/CI.
//
// Usage :
//   set -a; source .env; set +a   (charge les variables dans le shell)
//   node n8n/tests/send-real-email-manual.js
//
// Verification independante (deja effectuee) : la connexion smtp.gmail.com:587
// avec un mot de passe volontairement invalide renvoie bien une erreur Gmail
// "535 Invalid login" -- la configuration reseau/port/TLS est donc correcte ;
// seul un vrai mot de passe d'application manque pour un envoi reussi.
// =============================================================================
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// dotenv resout une 'path' RELATIVE par rapport a process.cwd() (le dossier
// depuis lequel la commande est lancee), pas par rapport a ce fichier. Comme
// ce script est execute via `node n8n/tests/send-real-email-manual.js` depuis
// la racine du repo, '../../.env' pointait deux niveaux AU-DESSUS de la
// racine (chemin inexistant) et dotenv echouait silencieusement (config() ne
// leve pas d'erreur par defaut). Fix : resoudre explicitement depuis
// __dirname, qui ne depend jamais du dossier d'ou la commande est lancee.
const envPath = path.resolve(__dirname, '../../.env');
const result = dotenv.config({ path: envPath });

if (result.error) {
  console.error('Echec du chargement de .env depuis', envPath, '->', result.error.message);
  process.exit(1);
}

// Log temporaire de diagnostic -- ne JAMAIS afficher le mot de passe complet.
console.log('[debug] .env charge depuis :', envPath, '(existe :', fs.existsSync(envPath) + ')');
console.log('[debug] SMTP_USER      :', process.env.SMTP_USER || '(vide)');
console.log('[debug] SMTP_PASSWORD  :', process.env.SMTP_PASSWORD
  ? '(detecte, ' + process.env.SMTP_PASSWORD.length + ' caracteres, se termine par "' + process.env.SMTP_PASSWORD.slice(-2) + '")'
  : '(vide)');

const svc = require(path.join(__dirname, '..', 'custom-modules', 'email-service'));

const env = {
  SMTP_HOST: process.env.SMTP_HOST || 'smtp.gmail.com',
  SMTP_PORT: process.env.SMTP_PORT || '587',
  SMTP_SECURE: process.env.SMTP_SECURE || 'false',
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASSWORD: process.env.SMTP_PASSWORD,
  EMAIL_FROM: process.env.EMAIL_FROM || process.env.SMTP_USER
};

if (!env.SMTP_PASSWORD) {
  console.error('SMTP_PASSWORD est vide. Ajoutez votre mot de passe d\'application Google dans .env avant de lancer ce test.');
  process.exit(1);
}

(async () => {
  const info = await svc.sendTransferValidationEmail({
    env,
    toEmail: process.env.TRANSFER_OTP_RECIPIENT || env.SMTP_USER,
    userName: 'Malak',
    amount: 100,
    currency: 'MAD',
    sourceLabel: 'Compte ****0101',
    destLabel: 'Compte ****0102',
    code: '482931',
    confirmUrl: 'http://localhost:5678/webhook/transfer-confirm?confirmationId=test-manual&token=test-token',
    expiresMinutes: 5,
    language: 'fr'
  });
  console.log('Email envoye avec succes.');
  console.log('  messageId :', info.messageId);
  console.log('  accepted  :', info.accepted);
  console.log('  rejected  :', info.rejected);
  console.log('Verifiez la boite de reception (et les spams) de', process.env.TRANSFER_OTP_RECIPIENT || env.SMTP_USER);
})().catch((e) => {
  console.error('Echec de l\'envoi :', e.code || '', e.message);
  process.exit(1);
});
