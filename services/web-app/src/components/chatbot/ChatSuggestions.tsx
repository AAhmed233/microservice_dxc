interface ChatSuggestionsProps {
  suggestions: string[];
  disabled: boolean;
  onSelect: (suggestion: string) => void;
}

export function ChatSuggestions({ suggestions, disabled, onSelect }: ChatSuggestionsProps) {
  if (suggestions.length === 0) return null;

  return (
    <div className="chatbot-suggestions" role="group" aria-label="Suggestions de questions">
      {suggestions.map((suggestion) => (
        <button
          key={suggestion}
          type="button"
          className="chatbot-suggestion-chip"
          onClick={() => onSelect(suggestion)}
          disabled={disabled}
        >
          {suggestion}
        </button>
      ))}
    </div>
  );
}
