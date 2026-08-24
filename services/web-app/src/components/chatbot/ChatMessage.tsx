import type { ChatMessageT } from "./useChatbot";

interface ChatMessageProps {
  message: ChatMessageT;
  onLoginClick: () => void;
  onOpenAccountClick: () => void;
}

export function ChatMessage({ message, onLoginClick, onOpenAccountClick }: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div className={`chatbot-message-row ${isUser ? "from-user" : "from-assistant"}`}>
      <div className={`chatbot-bubble ${isUser ? "user" : "assistant"} ${message.isError ? "error" : ""}`}>
        {message.text}
      </div>
      {(message.action === "REDIRECT_LOGIN" || message.action === "GO_TO_LOGIN") && (
        <button type="button" className="chatbot-login-btn" onClick={onLoginClick}>
          Se connecter
        </button>
      )}
      {message.action === "OPEN_ACCOUNT" && (
        <button type="button" className="chatbot-login-btn" onClick={onOpenAccountClick}>
          Commencer l'ouverture
        </button>
      )}
    </div>
  );
}
