import { apiClient } from "./client";

export interface LoanApplication {
  id: number;
  ownerUsername: string;
  accountId: number;
  principal: number;
  termMonths: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  resultingLoanId: number | null;
  requestedAt: string;
}

export async function createLoanRequest(
  accountId: number,
  principal: number,
  termMonths: number
): Promise<LoanApplication> {
  const { data } = await apiClient.post<LoanApplication>("/loan-requests", { accountId, principal, termMonths });
  return data;
}

export async function listMyLoanRequests(): Promise<LoanApplication[]> {
  const { data } = await apiClient.get<LoanApplication[]>("/loan-requests/mine");
  return data;
}

export async function listAllLoanRequests(): Promise<LoanApplication[]> {
  const { data } = await apiClient.get<LoanApplication[]>("/loan-requests");
  return data;
}

export async function approveLoanRequest(id: number | string, annualInterestRate: number): Promise<LoanApplication> {
  const { data } = await apiClient.post<LoanApplication>(`/loan-requests/${id}/approve`, { annualInterestRate });
  return data;
}

export async function rejectLoanRequest(id: number | string): Promise<LoanApplication> {
  const { data } = await apiClient.post<LoanApplication>(`/loan-requests/${id}/reject`);
  return data;
}
