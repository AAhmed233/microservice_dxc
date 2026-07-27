import { apiClient } from "./client";

export interface Beneficiary {
  id: number;
  ownerUsername: string;
  label: string;
  iban: string;
  accountId: number;
}

export async function listBeneficiaries(): Promise<Beneficiary[]> {
  const { data } = await apiClient.get<Beneficiary[]>("/beneficiaries");
  return data;
}

export async function createBeneficiary(label: string, iban: string): Promise<Beneficiary> {
  const { data } = await apiClient.post<Beneficiary>("/beneficiaries", { label, iban });
  return data;
}

export async function deleteBeneficiary(id: number | string): Promise<void> {
  await apiClient.delete(`/beneficiaries/${id}`);
}
