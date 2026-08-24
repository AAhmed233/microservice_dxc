import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { sendChatMessage, type ChatAction, type ChatbotContext } from "../../api/chatService";

export type { ChatbotContext };

export interface ChatMessageT {
  id: string;
  role: "user" | "assistant";
  text: string;
  action?: ChatAction;
  isError?: boolean;
  createdAt: number;
}

/** Clé sessionStorage utilisée pour reprendre une question privée après connexion. Jamais de JWT ici. */
const PENDING_QUESTION_KEY = "banking_chatbot_pending_question";

/**
 * Suggestions par contexte. Le contexte "authenticated" prévaut toujours dès que l'utilisateur est
 * réellement connecté (voir `resolveContext` ci-dessous), quelle que soit la page où le chatbot est monté.
 */
// Landing : seulement 4 suggestions visibles pour ne pas envahir la zone de conversation.
// Les 4 autres questions (délai, types de comptes, carte bancaire, sécurité des données) restent
// utilisables en tapant la question manuellement — leurs réponses restent définies dans `chatMock.ts`.
const CHAT_SUGGESTIONS: Record<ChatbotContext, string[]> = {
  landing: [
    "Comment ouvrir un compte ?",
    "Quels documents faut-il fournir ?",
    "L'ouverture du compte est-elle gratuite ?",
    "J'ai déjà un compte, comment me connecter ?",
  ],
  login: [
    "J'ai oublié mon mot de passe",
    "Mon compte est bloqué",
    "Je ne reçois pas mon code SMS",
    "Quels documents faut-il pour ouvrir un compte ?",
    "J'ai perdu ma carte",
  ],
  authenticated: [
    "Quel est mon solde ?",
    "Ai-je reçu mon salaire ?",
    "Combien ai-je dépensé ce mois-ci ?",
    "Quels sont les plafonds de ma carte ?",
    "Je veux effectuer un virement",
  ],
};

function makeId(): string {
  return typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

/**
 * Détecte le contexte public à partir de la route réelle (react-router), jamais à partir d'un texte
 * visible dans la page (détection fragile). `/login` → "login" ; toute autre route publique → "landing".
 */
function contextFromRoute(pathname: string): "landing" | "login" {
  return pathname === "/login" ? "login" : "landing";
}

/**
 * Résout le contexte effectif du chatbot : l'état d'authentification réel du projet (`useAuth`)
 * prévaut toujours — un utilisateur réellement connecté voit les suggestions "authenticated" même
 * si le composant est monté avec `context="landing"` ou `context="login"`. Ceci évite tout faux état.
 */
function resolveContext(explicit: ChatbotContext | undefined, pathname: string, isAuthenticated: boolean): ChatbotContext {
  if (isAuthenticated) return "authenticated";
  return explicit ?? contextFromRoute(pathname);
}

export function useChatbot(explicitContext?: ChatbotContext) {
  // État d'authentification réel du projet (AuthContext) — jamais de faux état local.
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const context = resolveContext(explicitContext, location.pathname, isAuthenticated);

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessageT[]>([]);
  const [isSending, setIsSending] = useState(false);

  const sessionIdRef = useRef(makeId());
  const consumedPendingRef = useRef(false);

  const suggestions = CHAT_SUGGESTIONS[context];

  const pushMessage = useCallback((message: Omit<ChatMessageT, "id" | "createdAt">) => {
    setMessages((prev) => [...prev, { ...message, id: makeId(), createdAt: Date.now() }]);
  }, []);

  const submitToAssistant = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isSending) return;

      pushMessage({ role: "user", text: trimmed });
      setIsSending(true);

      try {
        const response = await sendChatMessage({
          message: trimmed,
          sessionId: sessionIdRef.current,
          context,
        });

        pushMessage({ role: "assistant", text: response.message, action: response.action });

        // Seule une redirection liée à une donnée privée (REDIRECT_LOGIN) mémorise la question à
        // reprendre après connexion. GO_TO_LOGIN est une simple navigation, sans question à reprendre.
        if (response.action === "REDIRECT_LOGIN" || response.requiresAuthentication) {
          sessionStorage.setItem(PENDING_QUESTION_KEY, response.pendingQuestion ?? trimmed);
        }
      } catch {
        pushMessage({
          role: "assistant",
          text: "Une erreur est survenue. Veuillez réessayer dans un instant.",
          isError: true,
        });
      } finally {
        setIsSending(false);
      }
    },
    [context, isSending, pushMessage]
  );

  function open() {
    setIsOpen(true);
    if (messages.length === 0) {
      pushMessage({ role: "assistant", text: "Posez une question, ou choisissez une suggestion ci-dessous." });
    }
  }

  function close() {
    setIsOpen(false);
  }

  function toggle() {
    if (isOpen) {
      close();
    } else {
      open();
    }
  }

  function goToLogin() {
    navigate("/login");
  }

  // Réutilise la route existante du bouton "Ouvrir un compte" de la page d'accueil (`/register`).
  function goToRegister() {
    navigate("/register");
  }

  // Reprend automatiquement, une fois connecté(e), la question laissée en attente avant login.
  useEffect(() => {
    if (!isAuthenticated || consumedPendingRef.current) return;
    const pending = sessionStorage.getItem(PENDING_QUESTION_KEY);
    if (!pending) return;

    consumedPendingRef.current = true;
    sessionStorage.removeItem(PENDING_QUESTION_KEY);

    setIsOpen(true);
    pushMessage({ role: "assistant", text: "Posez une question, ou choisissez une suggestion ci-dessous." });
    pushMessage({ role: "assistant", text: "Vous êtes maintenant connecté(e) — voici la suite de votre question :" });
    void submitToAssistant(pending);
    // On ne veut exécuter cette reprise qu'une seule fois, quand l'authentification devient vraie.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  return {
    isOpen,
    open,
    close,
    toggle,
    messages,
    isSending,
    suggestions,
    context,
    isAuthenticated,
    sendMessage: submitToAssistant,
    goToLogin,
    goToRegister,
  };
}
