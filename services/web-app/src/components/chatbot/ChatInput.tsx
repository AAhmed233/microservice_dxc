import { useState, type KeyboardEvent } from "react";
import { SendIcon } from "./chatIcons";

interface ChatInputProps {
  disabled: boolean;
  onSend: (text: string) => void;
  inputRef?: React.Ref<HTMLTextAreaElement>;
}

export function ChatInput({ disabled, onSend, inputRef }: ChatInputProps) {
  const [value, setValue] = useState("");

  function submit() {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue("");
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
    // Shift+Entrée : comportement natif du textarea (nouvelle ligne), rien à faire.
  }

  const canSend = value.trim().length > 0 && !disabled;

  return (
    <div className="chatbot-input-row">
      <textarea
        ref={inputRef}
        className="chatbot-input"
        placeholder="Écrivez votre message..."
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        rows={1}
        aria-label="Votre message"
        disabled={disabled}
      />
      <button
        type="button"
        className="chatbot-send-btn"
        onClick={submit}
        disabled={!canSend}
        aria-label="Envoyer le message"
      >
        <SendIcon width={18} height={18} aria-hidden="true" />
      </button>
    </div>
  );
}
