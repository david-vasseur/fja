import "server-only";
import { cookies, headers } from "next/headers";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:4002";
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || "";

export const SESSION_COOKIE = "fja_session";

export async function backendFetch<T>(
  path: string,
  options: RequestInit & { clientFp: string; skipSession?: boolean }
): Promise<T> {
  const { clientFp, skipSession, headers: customHeaders, ...fetchOptions } =
    options;

  const cookieStore = await cookies();
  const headerList = await headers();

  const sessionToken = cookieStore.get(SESSION_COOKIE)?.value || "";
  const userAgent = headerList.get("user-agent") || "";
  const realIp = headerList.get("x-real-ip") || "";
  const forwardedFor = headerList.get("x-forwarded-for") || "";

  const reqHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...(customHeaders as Record<string, string>),
    "x-internal-api-key": INTERNAL_API_KEY,
    "x-client-fingerprint": clientFp,
    "x-forwarded-user-agent": userAgent,
    ...(realIp ? { "x-real-ip": realIp } : {}),
    ...(forwardedFor ? { "x-forwarded-for": forwardedFor } : {}),
  };

  if (!skipSession && sessionToken) {
    reqHeaders["x-session-token"] = sessionToken;
  }

  const res = await fetch(`${BACKEND_URL}${path}`, {
    ...fetchOptions,
    headers: reqHeaders,
    cache: "no-store",
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const message = Array.isArray(errBody.message)
      ? errBody.message.join(", ")
      : errBody.message || `Erreur backend (${res.status})`;
    const err = new Error(message);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }

  return res.json() as Promise<T>;
}
