import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type ProxyOptions } from "vite";
import {
  cacheControl,
  EKARTA_UPSTREAM,
  TIMETABLE_UPSTREAM,
  toEkartaPath,
  USER_AGENT,
} from "./worker/upstream";

// The Srbija Voz sites send no CORS headers, so the browser cannot call them
// directly. Proxy `/redvoznje` (timetable) and `/ekarta` (ticket shop) to them.
// The Worker does the same in production (worker/index.ts).
const shared: ProxyOptions = {
  changeOrigin: true,
  headers: { "User-Agent": USER_AGENT },
  configure: (server) => {
    server.on("proxyRes", (res, req) => {
      const ok = res.statusCode === 200;
      // `originalUrl` is the path before `rewrite`.
      const { originalUrl = "" } = req as typeof req & { originalUrl?: string };
      res.headers["cache-control"] = cacheControl(originalUrl, ok);
    });
  },
};
const proxy: Record<string, ProxyOptions> = {
  "/redvoznje": { ...shared, target: TIMETABLE_UPSTREAM },
  "/ekarta": { ...shared, target: EKARTA_UPSTREAM, rewrite: toEkartaPath },
};

// Per-worktree ports come from scripts/dev-ports.sh via mise. Unset → Vite default.
const port = process.env.VITE_PORT ? Number(process.env.VITE_PORT) : undefined;

export default defineConfig({
  // Public base path. Root by default; a project GitHub Pages site is served
  // under `/<repo>/`, so the deploy workflow sets `VITE_BASE=/<repo>/`.
  base: process.env.VITE_BASE || "/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: { port, strictPort: false, proxy },
  preview: { port, strictPort: false, proxy },
});
