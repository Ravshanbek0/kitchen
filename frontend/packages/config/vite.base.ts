/**
 * Shared Vite config factory for the four Qozon apps.
 *
 * Each app passes its dev `port`; `/api` and `/ws` are proxied to the Django
 * backend (overridable with VITE_API_TARGET for Docker/remote setups).
 */
import react from "@vitejs/plugin-react";
import { defineConfig, type UserConfig } from "vite";

export interface AppConfigOptions {
  /** Dev server port (customer 5173, courier 5174, pos 5175, admin 5176). */
  port: number;
}

export function defineAppConfig({ port }: AppConfigOptions): UserConfig {
  const apiTarget = process.env.VITE_API_TARGET ?? "http://localhost:8000";
  const wsTarget = apiTarget.replace(/^http/, "ws");

  return defineConfig({
    plugins: [react()],
    server: {
      port,
      strictPort: true,
      proxy: {
        "/api": { target: apiTarget, changeOrigin: true },
        "/ws": { target: wsTarget, ws: true, changeOrigin: true },
      },
    },
    preview: { port },
    build: { sourcemap: true },
  }) as UserConfig;
}
