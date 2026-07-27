import { apiClient } from "./client";

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
}

export async function login(username: string, password: string): Promise<LoginResponse> {
  const { data } = await apiClient.post<LoginResponse>("/auth/login", { username, password });
  return data;
}

export async function register(username: string, password: string): Promise<void> {
  await apiClient.post("/auth/register", { username, password });
}
