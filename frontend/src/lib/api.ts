import { auth } from "./firebase";

const API = import.meta.env.VITE_API_BASE_URL;

type ApiMethod = "GET" | "POST";

export async function apiRequest<T>(path: string, method: ApiMethod = "POST", body?: unknown): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  const resp = await fetch(`${API}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!resp.ok) {
    const error = await resp.json().catch(() => ({ error: "API error" }));
    throw new Error(error.error || "API error");
  }

  return resp.json() as Promise<T>;
}
