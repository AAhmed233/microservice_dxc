import { apiClient } from "./client";

export interface Payment {
  id: number;
  fromAccountId: number;
  toAccountId: number;
  amount: number;
  status: "PENDING" | "SENT";
}

export async function listPayments(accountId?: number | string): Promise<Payment[]> {
  const { data } = await apiClient.get<Payment[]>("/payments", {
    params: accountId ? { accountId } : undefined,
  });
  return data;
}

export async function getPayment(id: number | string): Promise<Payment> {
  const { data } = await apiClient.get<Payment>(`/payments/${id}`);
  return data;
}

export async function createPayment(
  fromAccountId: number,
  beneficiaryId: number,
  amount: number
): Promise<Payment> {
  const { data } = await apiClient.post<Payment>("/payments", {
    fromAccountId,
    beneficiaryId,
    amount,
  });
  return data;
}
