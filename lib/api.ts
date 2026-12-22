import type { User } from "firebase/auth";

export const closedPilot = process.env.NEXT_PUBLIC_KITCHENMUM_CLOSED_PILOT === "true";
export const publicSignup = process.env.NEXT_PUBLIC_KITCHENMUM_PUBLIC_SIGNUP === "true";
export const pilotAi = closedPilot && process.env.NEXT_PUBLIC_KITCHENMUM_PILOT_AI_ENABLED === "true";

export async function closePilotSession(user: User | null) {
  if (closedPilot && user) await apiRequest(user, "v1/pilot/session", { method: "DELETE" });
}

export async function apiRequest<T>(user: User, path: string, init: RequestInit = {}): Promise<T> {
  const token = await user.getIdToken();
  const response = await fetch(`/api/${path.replace(/^\//, "")}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { detail?: unknown } | null;
    if (typeof payload?.detail === "string" && payload.detail) {
      throw new Error(payload.detail);
    }
    throw new Error(response.status === 422
      ? "Bitte prüfe die eingegebenen Daten."
      : "Die Anfrage konnte nicht verarbeitet werden.");
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
