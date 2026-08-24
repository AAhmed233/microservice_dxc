import { RobotIcon, CloseIcon } from "./chatIcons";

interface ChatHeaderProps {
  onClose: () => void;
  closeButtonRef?: React.Ref<HTMLButtonElement>;
}

export function ChatHeader({ onClose, closeButtonRef }: ChatHeaderProps) {
  return (
    <div className="chatbot-header">
      <div className="chatbot-header-identity">
        <span className="chatbot-avatar" aria-hidden="true">
          <RobotIcon />
        </span>
        <div>
          <div className="chatbot-title">Assistant bancaire</div>
          <div className="chatbot-status">
            <span className="chatbot-status-dot" aria-hidden="true" />
            En ligne
          </div>
        </div>
      </div>
      <button
        ref={closeButtonRef}
        type="button"
        className="chatbot-close-btn"
        onClick={onClose}
        aria-label="Fermer l'assistant"
      >
        Fermer
        <CloseIcon width={16} height={16} aria-hidden="true" />
      </button>
    </div>
  );
}
