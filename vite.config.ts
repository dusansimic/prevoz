import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import {
  EKARTA_UPSTREAM,
  TIMETABLE_UPSTREAM,
  toEkartaPath,
  USER_AGENT,
} from "./worker/upstream";

// The Srbija Voz sites send no CORS headers, so the browser cannot call them
// directly. Proxy `/redvoznje` (timetable) and `/ekarta` (ticket shop) to them.
// The Worker does the same in production (worker/index.ts).
const headers = { "User-Agent": USER_AGENT };
const proxy = {
  "/redvoznje": { target: TIMETABLE_UPSTREAM, changeOrigin: true, headers },
  "/ekarta": {
    target: EKARTA_UPSTREAM,
    changeOrigin: true,
    headers,
    rewrite: toEkartaPath,
  },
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
