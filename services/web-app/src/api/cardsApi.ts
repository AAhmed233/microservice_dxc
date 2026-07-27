import { apiClient } from "./client";

export interface Card {
  id: number;
  accountId: number;
  maskedNumber: string;
  dailyLimit: number;
  status: "ACTIVE" | "BLOCKED";
}

export async function listCards(accountId?: number | string): Promise<Card[]> {
  const { data } = await apiClient.get<Card[]>("/cards", {
    params: accountId ? { accountId } : undefined,
  });
  return data;
}

export async function getCard(id: number | string): Promise<Card> {
  const { data } = await apiClient.get<Card>(`/cards/${id}`);
  return data;
}

export async function createCard(accountId: number, dailyLimit: number): Promise<Card> {
  const { data } = await apiClient.post<Card>("/cards", { accountId, dailyLimit });
  return data;
}

export async function blockCard(id: number | string): Promise<Card> {
  const { data } = await apiClient.post<Card>(`/cards/${id}/block`);
  return data;
}
