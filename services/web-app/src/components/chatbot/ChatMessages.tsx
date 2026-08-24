import { useEffect, useRef } from "react";
import { ChatMessage } from "./ChatMessage";
import type { ChatMessageT } from "./useChatbot";

interface ChatMessagesProps {
  messages: ChatMessageT[];
  isSending: boolean;
  onLoginClick: () => void;
  onOpenAccountClick: () => void;
}

export function ChatMessages({ messages, isSending, onLoginClick, onOpenAccountClick }: ChatMessagesProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isSending]);

  return (
    <div className="chatbot-messages" role="log" aria-live="polite" aria-label="Conversation avec l'assistant">
      {messages.map((message) => (
        <ChatMessage key={message.id} message={message} onLoginClick={onLoginClick} onOpenAccountClick={onOpenAccountClick} />
      ))}

      {isSending && (
        <div className="chatbot-message-row from-assistant">
          <div className="chatbot-bubble assistant chatbot-typing" aria-live="polite">
            <span className="chatbot-typing-label">L'assistant écrit</span>
            <span className="chatbot-typing-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
