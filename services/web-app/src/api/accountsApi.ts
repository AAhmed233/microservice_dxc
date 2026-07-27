import { apiClient } from "./client";

export interface Account {
  id: number;
  iban: string;
  balance: number;
}

export async function listAccounts(): Promise<Account[]> {
  const { data } = await apiClient.get<Account[]>("/accounts");
  return data;
}

export async function getAccount(id: number | string): Promise<Account> {
  const { data } = await apiClient.get<Account>(`/accounts/${id}`);
  return data;
}

export async function createAccount(iban: string, balance: number): Promise<Account> {
  const { data } = await apiClient.post<Account>("/accounts", { iban, balance });
  return data;
}
