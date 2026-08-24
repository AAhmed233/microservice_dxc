import { forwardRef } from "react";
import { RobotIcon } from "./chatIcons";

interface ChatbotLauncherProps {
  isOpen: boolean;
  onClick: () => void;
}

export const ChatbotLauncher = forwardRef<HTMLButtonElement, ChatbotLauncherProps>(function ChatbotLauncher(
  { isOpen, onClick },
  ref
) {
  return (
    <button
      ref={ref}
      type="button"
      className="chatbot-launcher"
      onClick={onClick}
      aria-label={isOpen ? "Fermer l'assistant bancaire" : "Ouvrir l'assistant bancaire"}
      aria-expanded={isOpen}
      aria-controls="banking-chatbot-panel"
    >
      <RobotIcon className="chatbot-launcher-icon" aria-hidden="true" />
    </button>
  );
});
