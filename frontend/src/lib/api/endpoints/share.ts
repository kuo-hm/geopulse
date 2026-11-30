import { http } from "../client";
import type { ApiPublicShare } from "../types";

export const shareApi = {
  getPublic: (token: string) => http.get<ApiPublicShare>(`/share/${token}`),
};
