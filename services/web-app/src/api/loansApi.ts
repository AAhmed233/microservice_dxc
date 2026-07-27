import { apiClient } from "./client";

export interface Loan {
  id: number;
  accountId: number;
  principal: number;
  annualInterestRate: number;
  termMonths: number;
  monthlyPayment: number;
}

export async function listLoans(accountId?: number | string): Promise<Loan[]> {
  const { data } = await apiClient.get<Loan[]>("/loans", {
    params: accountId ? { accountId } : undefined,
  });
  return data;
}

export async function getLoan(id: number | string): Promise<Loan> {
  const { data } = await apiClient.get<Loan>(`/loans/${id}`);
  return data;
}

export async function createLoan(
  accountId: number,
  principal: number,
  annualInterestRate: number,
  termMonths: number
): Promise<Loan> {
  const { data } = await apiClient.post<Loan>("/loans", {
    accountId,
    principal,
    annualInterestRate,
    termMonths,
  });
  return data;
}

export function estimateMonthlyPayment(
  principal: number,
  annualInterestRate: number,
  termMonths: number
): number {
  const monthlyRate = annualInterestRate / 100 / 12;
  if (monthlyRate === 0) return principal / termMonths;
  const factor = Math.pow(1 + monthlyRate, termMonths);
  return (principal * monthlyRate * factor) / (factor - 1);
}
