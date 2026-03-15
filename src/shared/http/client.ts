/**
 * Browser-side API client helpers.
 */

import { generateId } from "@/shared/utils/id";

// Define unified API envelope shape expected from route handlers.
interface Envelope<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

// Read role value from local storage to support demo role switching.
function getRoleHeader(): string {
  // Access local storage only in browser execution context.
  if (typeof window === "undefined") {
    return "Admin";
  }

  return localStorage.getItem("influx-role") ?? "Admin";
}

// Read auth bearer token from local storage when available.
function getAuthToken(): string | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }

  const token = localStorage.getItem("influx-access-token");
  return token || undefined;
}

// Perform JSON GET request with tenant and role headers.
export async function apiGet<T>(url: string): Promise<T> {
  const token = getAuthToken();
  const response = await fetch(url, {
    method: "GET",
    cache: "no-store",
    headers: {
      "x-tenant-id": "tenant-demo",
      "x-role": getRoleHeader(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const body = (await response.json()) as Envelope<T>;
  if (!response.ok || !body.ok || !body.data) {
    throw new Error(body.error?.message ?? "Request failed.");
  }

  return body.data;
}

// Perform JSON mutation request with idempotency protection headers.
export async function apiPost<T>(url: string, payload?: unknown): Promise<T> {
  const token = getAuthToken();
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-tenant-id": "tenant-demo",
      "x-role": getRoleHeader(),
      "Idempotency-Key": generateId("idem"),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: payload ? JSON.stringify(payload) : undefined,
  });

  const body = (await response.json()) as Envelope<T>;
  if (!response.ok || !body.ok || !body.data) {
    throw new Error(body.error?.message ?? "Request failed.");
  }

  return body.data;
}
