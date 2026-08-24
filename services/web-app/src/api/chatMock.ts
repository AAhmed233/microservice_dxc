// Réponses simulées ("mock") pour l'assistant bancaire.
//
// Isolé volontairement de `chatService.ts` : c'est ici, et uniquement ici, que vit la logique de
// simulation. Tant que `POST /api/chat` n'existe pas côté backend, ce module fournit des réponses
// crédibles mais explicitement fictives — il ne renvoie jamais de vraies données de compte, et ne
// prétend jamais qu'une opération sensible (virement, blocage de carte...) a réellement abouti.
import type { ChatAction, ChatResponse, ChatbotContext } from "./chatService";

interface MockRequest {
  message: string;
  sessionId: string;
  context: ChatbotContext;
}

const AUTH_REQUIRED_MESSAGE =
  "Cette opération nécessite une authentification. Veuillez vous connecter pour continuer.";

const PERSONAL_DATA_MESSAGE =
  "Cette information est personnelle. Veuillez vous connecter pour continuer en toute sécurité.";

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function includesAny(text: string, keywords: string[]): boolean {
  return keywords.some((keyword) => text.includes(keyword));
}

// Réponses publiques : informations générales, jamais de données de compte.
const PUBLIC_ANSWERS: Array<{ match: string[]; answer: string }> = [
  {
    match: ["mot de passe", "oublie"],
    answer:
      "Pas de panique : sur la page de connexion, utilisez le lien « Mot de passe oublié » (à venir) ou contactez votre conseiller pour réinitialiser votre mot de passe. Une fois connecté(e), vous pourrez le modifier depuis Paramètres.",
  },
  {
    match: ["compte est bloque", "compte bloque"],
    answer:
      "Un compte peut être temporairement bloqué après plusieurs tentatives de connexion échouées ou pour des raisons de sécurité. Contactez votre conseiller pour le débloquer ; une fois reconnecté(e), vous retrouverez l'accès à vos services.",
  },
  {
    match: ["code sms", "recois pas", "reçois pas"],
    answer:
      "Si vous ne recevez pas votre code SMS, vérifiez la couverture réseau et que le numéro enregistré est à jour. Si le problème persiste, votre conseiller peut vérifier et mettre à jour vos coordonnées.",
  },
  {
    match: ["documents", "ouvrir un compte"],
    answer:
      "Pour ouvrir un compte, il vous faut généralement : une pièce d'identité valide, un justificatif de domicile récent, et un premier dépôt. Une fois inscrit(e), vous pouvez soumettre une demande d'ouverture de compte directement depuis votre tableau de bord.",
  },
  {
    match: ["perdu ma carte", "carte perdue"],
    answer:
      "En cas de perte, la priorité est de faire opposition. Connectez-vous à votre espace pour bloquer la carte concernée en quelques secondes, ou contactez votre conseiller si vous n'avez pas accès à votre compte.",
  },
];

// Mots-clés qui indiquent une question portant sur des données ou opérations privées.
const PRIVATE_KEYWORDS = [
  "solde",
  "salaire",
  "depense",
  "dépense",
  "transaction",
  "virement",
  "iban",
  "plafond",
  "credit",
  "crédit",
  "pret",
  "prêt",
  "carte",
  "releve",
  "relevé",
  "beneficiaire",
  "bénéficiaire",
];

// Réponses publiques de la page d'accueil (landing) : informations générales sur l'offre et
// l'ouverture de compte. Ne contiennent jamais de tarifs, délais ou conditions fermes non confirmés :
// quand la règle exacte n'est pas connue, la réponse le dit explicitement et reste indicative.
const LANDING_ANSWERS: Array<{ match: string[]; answer: string; action?: ChatAction }> = [
  {
    match: ["comment ouvrir un compte"],
    answer:
      "L'ouverture se fait simplement : indiquez vos informations, fournissez les documents demandés, puis validez votre demande. Vous pouvez commencer l'ouverture dès maintenant.",
    action: "OPEN_ACCOUNT",
  },
  {
    match: ["documents faut-il fournir", "documents faut il fournir"],
    answer:
      "En général, il faut une pièce d'identité valide et un justificatif de domicile récent. La liste exacte et définitive vous sera précisée pendant la procédure d'ouverture de compte.",
  },
  {
    match: ["gratuite"],
    answer: "Les conditions tarifaires exactes seront précisées pendant la procédure d'ouverture de compte.",
  },
  {
    match: ["combien de temps", "temps prend"],
    answer:
      "Le délai dépend de la vérification de votre dossier. Les délais exacts seront précisés pendant la procédure d'ouverture de compte.",
  },
  {
    match: ["types de comptes"],
    answer:
      "Plusieurs types de comptes sont proposés (compte courant, compte épargne...). Le détail complet des offres sera présenté pendant la procédure d'ouverture de compte.",
  },
  {
    match: ["carte bancaire"],
    answer:
      "Une carte peut être demandée une fois votre compte ouvert, depuis votre espace personnel. Ses caractéristiques exactes (type, plafonds) seront précisées à ce moment-là.",
  },
  {
    match: ["securisez", "donnees"],
    answer:
      "Vos données sont protégées par des mécanismes d'authentification et de chiffrement. Réponse indicative : les détails complets de notre politique de sécurité vous seront communiqués séparément.",
  },
  {
    match: ["deja un compte"],
    answer: "Si vous avez déjà un compte, vous pouvez vous connecter dès maintenant pour accéder à votre espace.",
    action: "GO_TO_LOGIN",
  },
];

function mockLoginResponse(message: string, sessionId: string): ChatResponse {
  const normalized = normalize(message);

  const knownAnswer = PUBLIC_ANSWERS.find(({ match }) =>
    match.every((part) => normalized.includes(normalize(part)))
  );
  if (knownAnswer) {
    return { message: knownAnswer.answer, action: "NONE", requiresAuthentication: false, sessionId };
  }

  if (includesAny(normalized, PRIVATE_KEYWORDS.map(normalize))) {
    return {
      message: AUTH_REQUIRED_MESSAGE,
      action: "REDIRECT_LOGIN",
      requiresAuthentication: true,
      sessionId,
      pendingQuestion: message,
    };
  }

  return {
    message:
      "Je peux vous renseigner sur des questions générales (accès, sécurité, ouverture de compte...). Pour tout ce qui concerne votre compte, connectez-vous pour continuer.",
    action: "NONE",
    requiresAuthentication: false,
    sessionId,
  };
}

function mockLandingResponse(message: string, sessionId: string): ChatResponse {
  const normalized = normalize(message);

  const knownAnswer = LANDING_ANSWERS.find(({ match }) => match.some((part) => normalized.includes(normalize(part))));
  if (knownAnswer) {
    return {
      message: knownAnswer.answer,
      action: knownAnswer.action ?? "NONE",
      requiresAuthentication: false,
      sessionId,
    };
  }

  // Sécurité : avant authentification, aucune donnée privée n'est jamais fournie, même sur la page d'accueil.
  if (includesAny(normalized, PRIVATE_KEYWORDS.map(normalize))) {
    return {
      message: PERSONAL_DATA_MESSAGE,
      action: "REDIRECT_LOGIN",
      requiresAuthentication: true,
      sessionId,
      pendingQuestion: message,
    };
  }

  return {
    message:
      "Je peux vous renseigner sur nos offres et l'ouverture de compte. Pour toute question concernant un compte existant, connectez-vous pour continuer.",
    action: "NONE",
    requiresAuthentication: false,
    sessionId,
  };
}

function mockAuthenticatedResponse(message: string, sessionId: string): ChatResponse {
  const normalized = normalize(message);

  if (includesAny(normalized, ["virement", "transferer", "transférer"])) {
    return {
      message:
        "Je peux préparer votre virement, mais une confirmation sécurisée sera nécessaire avant tout envoi réel (cette démonstration ne déclenche aucune opération).",
      action: "NONE",
      requiresAuthentication: false,
      sessionId,
    };
  }

  if (includesAny(normalized, ["solde"])) {
    return {
      message:
        "Cette réponse est une démonstration : l'assistant n'est pas encore connecté à vos données réelles. Une fois le service branché, votre solde s'affichera ici en direct. En attendant, consultez la page « Comptes ».",
      action: "NONE",
      requiresAuthentication: false,
      sessionId,
    };
  }

  if (includesAny(normalized, ["salaire"])) {
    return {
      message:
        "Démonstration : je ne peux pas encore lire vos virements reçus. Vous pouvez vérifier vos derniers mouvements depuis la page « Virements ».",
      action: "NONE",
      requiresAuthentication: false,
      sessionId,
    };
  }

  if (includesAny(normalized, ["depense", "dépense"])) {
    return {
      message:
        "Démonstration : le calcul de vos dépenses du mois n'est pas encore disponible ici. Cette fonctionnalité arrivera avec la connexion au service de conversation.",
      action: "NONE",
      requiresAuthentication: false,
      sessionId,
    };
  }

  if (includesAny(normalized, ["plafond"])) {
    return {
      message:
        "Démonstration : les plafonds réels de vos cartes ne sont pas encore branchés sur l'assistant. Retrouvez-les dès maintenant sur la page « Cartes ».",
      action: "NONE",
      requiresAuthentication: false,
      sessionId,
    };
  }

  return {
    message:
      "Je suis un assistant de démonstration : mes réponses ne sont pas encore connectées à vos données réelles. N'hésitez pas à choisir une des suggestions ci-dessous.",
    action: "NONE",
    requiresAuthentication: false,
    sessionId,
  };
}

/** Simule une latence réseau raisonnable pour que l'indicateur "L'assistant écrit…" ait un sens. */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function mockChatResponse({ message, sessionId, context }: MockRequest): Promise<ChatResponse> {
  await delay(500 + Math.random() * 400);
  if (context === "authenticated") return mockAuthenticatedResponse(message, sessionId);
  if (context === "login") return mockLoginResponse(message, sessionId);
  return mockLandingResponse(message, sessionId);
}
