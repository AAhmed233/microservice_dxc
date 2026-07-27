import { apiClient } from "./client";

export interface CardApplication {
  id: number;
  ownerUsername: string;
  accountId: number;
  requestedDailyLimit: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  resultingCardId: number | null;
  requestedAt: string;
}

export async function createCardRequest(accountId: number, dailyLimit: number): Promise<CardApplication> {
  const { data } = await apiClient.post<CardApplication>("/card-requests", { accountId, dailyLimit });
  return data;
}

export async function listMyCardRequests(): Promise<CardApplication[]> {
  const { data } = await apiClient.get<CardApplication[]>("/card-requests/mine");
  return data;
}

export async function listAllCardRequests(): Promise<CardApplication[]> {
  const { data } = await apiClient.get<CardApplication[]>("/card-requests");
  return data;
}

export async function approveCardRequest(id: number | string, dailyLimit: number): Promise<CardApplication> {
  const { data } = await apiClient.post<CardApplication>(`/card-requests/${id}/approve`, { dailyLimit });
  return data;
}

export async function rejectCardRequest(id: number | string): Promise<CardApplication> {
  const { data } = await apiClient.post<CardApplication>(`/card-requests/${id}/reject`);
  return data;
}
