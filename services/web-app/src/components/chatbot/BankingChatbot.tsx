import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { ChatbotLauncher } from "./ChatbotLauncher";
import { ChatHeader } from "./ChatHeader";
import { ChatMessages } from "./ChatMessages";
import { ChatSuggestions } from "./ChatSuggestions";
import { ChatInput } from "./ChatInput";
import { useChatbot, type ChatbotContext } from "./useChatbot";
import "./BankingChatbot.css";

interface BankingChatbotProps {
  /**
   * Contexte explicite optionnel ("landing" | "login" | "authenticated"). Si omis, le contexte est
   * déterminé automatiquement à partir de la route actuelle. Dans tous les cas, l'état d'authentification
   * réel du projet (`useAuth`) prévaut toujours sur ce prop dès que l'utilisateur est réellement connecté —
   * ce composant ne simule jamais un faux état de connexion.
   */
  context?: ChatbotContext;
}

/**
 * Assistant bancaire flottant, réutilisable.
 *
 * Lit lui-même l'état d'authentification réel via `useAuth()` (à travers `useChatbot`), donc son
 * comportement (suggestions publiques/landing/authentifiées, redirection vers /login ou /register)
 * s'adapte automatiquement selon la page où il est monté — accueil publique, connexion (non authentifié),
 * ou tableau de bord (authentifié) — sans jamais simuler un faux état de connexion.
 */
export function BankingChatbot({ context }: BankingChatbotProps = {}) {
  const {
    isOpen,
    close,
    toggle,
    messages,
    isSending,
    suggestions,
    sendMessage,
    goToLogin,
    goToRegister,
  } = useChatbot(context);

  const launcherRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Échap referme le panneau depuis n'importe où à l'intérieur.
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        close();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Focus géré à l'ouverture (champ de saisie) et restitué au bouton flottant à la fermeture.
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    } else {
      launcherRef.current?.focus();
    }
  }, [isOpen]);

  function handleToggle() {
    toggle();
  }

  function handleSuggestionSelect(suggestion: string) {
    void sendMessage(suggestion);
  }

  return (
    <>
      {/* Le bouton flottant et le panneau ne sont jamais affichés en même temps. */}
      {!isOpen && <ChatbotLauncher ref={launcherRef} isOpen={isOpen} onClick={handleToggle} />}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="banking-chatbot-panel"
            className="chatbot-panel"
            role="dialog"
            aria-modal="false"
            aria-label="Assistant bancaire"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <ChatHeader onClose={close} closeButtonRef={closeButtonRef} />
            <ChatMessages
              messages={messages}
              isSending={isSending}
              onLoginClick={goToLogin}
              onOpenAccountClick={goToRegister}
            />
            <ChatSuggestions suggestions={suggestions} disabled={isSending} onSelect={handleSuggestionSelect} />
            <ChatInput inputRef={inputRef} disabled={isSending} onSend={sendMessage} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
