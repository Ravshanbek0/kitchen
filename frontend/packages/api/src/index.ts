/**
 * Qozon API client.
 *
 * Phase 00 ships a minimal, hand-written `getHealth()` plus the WebSocket
 * helper. From phase 04 the typed client is generated from the backend
 * OpenAPI schema (`pnpm --filter @qozon/api generate`) into `schema.d.ts`
 * and consumed through `openapi-fetch`.
 */

export interface Health {
  status: string;
  db: boolean;
  redis: boolean;
}

/** Base path; requests go through the Vite dev proxy (`/api` -> backend). */
export const API_BASE = "/api/v1";

export async function getHealth(baseUrl: string = API_BASE): Promise<Health> {
  const res = await fetch(`${baseUrl}/health/`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok && res.status !== 503) {
    throw new Error(`Health request failed: ${res.status}`);
  }
  return (await res.json()) as Health;
}

/** Open a WebSocket to a backend channel via the dev proxy (`/ws/...`). */
export function openSocket(path: string): WebSocket {
  const proto = window.location.protocol === "https:" ? "wss" : "ws";
  const url = `${proto}://${window.location.host}${path}`;
  return new WebSocket(url);
}
