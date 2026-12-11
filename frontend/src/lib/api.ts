import { API_URL } from "@/lib/config";

export type UserRole = "farmer" | "worker" | "owner" | "admin";

export const TOKEN_STORAGE_KEY = "krishisetu_access_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function getRoleHomePath(role: UserRole): string {
  if (role === "worker") return "/worker-dashboard";
  if (role === "admin") return "/admin";
  if (role === "owner") return "/rental";
  return "/";
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = getStoredToken();
  const headers = new Headers(init.headers || {});
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const url = path.startsWith("http") ? path : `${API_URL}${path}`;
  const res = await fetch(url, { ...init, headers });

  if (res.status === 401 && token && typeof window !== "undefined") {
    setStoredToken(null);
    window.dispatchEvent(new CustomEvent("krishisetu:session-expired"));
  }
  return res;
}

