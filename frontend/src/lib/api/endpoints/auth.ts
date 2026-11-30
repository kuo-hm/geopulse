import { http } from "../client";
import type { AuthResponse } from "../types";

export const authApi = {
  login: (email: string, password: string) =>
    http.post<AuthResponse>("/auth/login", { email, password }),

  register: (email: string, password: string, name: string) =>
    http.post<AuthResponse>("/auth/register", { email, password, name }),

  logout: (refreshToken: string) =>
    http.post<void>("/auth/logout", { refreshToken }),

  getGoogleAuthUrl: () => http.get<{ url: string }>("/auth/google"),

  verifyEmail: (token: string) =>
    http.post<{ verified: boolean }>("/auth/verify-email", { token }),
};
