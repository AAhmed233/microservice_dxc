import { apiClient } from "./client";

export interface AccountRequest {
  id: number;
  username: string;
  initialDeposit: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  resultingAccountId: number | null;
  requestedAt: string;
}

export async function createAccountRequest(initialDeposit: number): Promise<AccountRequest> {
  const { data } = await apiClient.post<AccountRequest>("/account-requests", { initialDeposit });
  return data;
}

export async function listMyAccountRequests(): Promise<AccountRequest[]> {
  const { data } = await apiClient.get<AccountRequest[]>("/account-requests/mine");
  return data;
}

export async function listAllAccountRequests(): Promise<AccountRequest[]> {
  const { data } = await apiClient.get<AccountRequest[]>("/account-requests");
  return data;
}

export async function approveAccountRequest(id: number | string): Promise<AccountRequest> {
  const { data } = await apiClient.post<AccountRequest>(`/account-requests/${id}/approve`);
  return data;
}

export async function rejectAccountRequest(id: number | string): Promise<AccountRequest> {
  const { data } = await apiClient.post<AccountRequest>(`/account-requests/${id}/reject`);
  return data;
}
