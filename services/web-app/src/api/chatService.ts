import { apiClient } from "./client";
import { mockChatResponse } from "./chatMock";

export type ChatAction =
  | "NONE"
  | "REDIRECT_LOGIN"
  | "GO_TO_LOGIN"
  | "OPEN_ACCOUNT"
  | "CONFIRM_PAYMENT";

export type ChatbotContext = "landing" | "login" | "authenticated";

export interface ChatRequestPayload {
  message: string;
  sessionId: string;
  context: ChatbotContext;
}

export interface ChatResponse {
  message: string;
  action: ChatAction;
  requiresAuthentication: boolean;
  sessionId: string;
  pendingQuestion?: string;
}

interface SendChatMessageArgs {
  message: string;
  sessionId: string;
  context: ChatbotContext;
}

interface N8nChatResponse {
  message: string;
  sessionId: string;
  intent: string;
  status: string;
  requiresAuthentication: boolean;
  action: {
    type?: string;
    label?: string;
  } | null;
  data: unknown;
  errorCode: string | null;
}

export const CHAT_ENDPOINT =
  "http://localhost:5678/webhook/banking-chat";

export const CHAT_CONFIG = {
  useMock: false,
};

export async function sendChatMessage({
  message,
  sessionId,
  context,
}: SendChatMessageArgs): Promise<ChatResponse> {
  if (CHAT_CONFIG.useMock) {
    return mockChatResponse({ message, sessionId, context });
  }

  const payload: ChatRequestPayload = {
    message,
    sessionId,
    context,
  };

  const { data } = await apiClient.post<N8nChatResponse>(
    CHAT_ENDPOINT,
    payload
  );

  let action = (data.action?.type || "NONE") as ChatAction;

  // Conserve le comportement existant du frontend :
  // reprendre la question après la connexion.
  if (data.requiresAuthentication && action === "GO_TO_LOGIN") {
    action = "REDIRECT_LOGIN";
  }

  return {
    message: data.message,
    action,
    requiresAuthentication: data.requiresAuthentication,
    sessionId: data.sessionId || sessionId,
    pendingQuestion: data.requiresAuthentication ? message : undefined,
  };
}