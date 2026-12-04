# Prevoz

Pretraga reda vožnje Srbija Voza — direktni vozovi i putovanja sa jednim
presedanjem. React + TypeScript + Vite SPA.

## Development

[mise](https://mise.jdx.dev) manages Node, pnpm and all tasks.

```sh
mise install        # install Node and pnpm
mise run install    # install dependencies
mise run dev        # dev server (proxies /redvoznje to the upstream site)
mise run build      # typecheck + production build to dist/
mise run check      # Biome format + lint (writes changes)
mise run test       # unit + integration tests (Vitest)
mise run test:e2e   # e2e tests (Playwright, mocked upstream)
mise run ci         # static checks + unit/integration tests, no file writes
```

Run `mise run e2e:install` once before the first e2e run. See `AGENTS.md`
§ Testing for the test layers.

Each git worktree gets its own dev port. See `AGENTS.md`.

See `AGENTS.md` for architecture and conventions.

## Deploying to Cloudflare (Workers + static assets)

Everything code-side is already in the repo — the Worker that serves the app and
proxies the API (`worker/index.ts`), `wrangler.toml`, and Node/pnpm pins. No
environment variables are required: the proxy is same-origin, so the app fetches
data with zero extra config.

Manual steps in the Cloudflare dashboard (one-time):

1. **Push this repo to GitHub** (if not already): `git push -u origin main`.
2. Cloudflare dashboard → **Workers & Pages → Create → Import a repository**.
   Authorize GitHub and select this repository.
3. **Build settings** (usually auto-detected from `wrangler.toml`):
   - Build command: `pnpm build`
   - Deploy command: `pnpm exec wrangler deploy`
   - Node version: read from `.nvmrc`.
   - Environment variables: **none needed.**
4. **Save and Deploy** and wait for the first build.
5. **Custom domain:** open the Worker → **Settings → Domains & Routes → Add →
   Custom domain** → enter your domain. If its DNS is on Cloudflare the records
   are wired automatically; SSL is issued automatically.

After this, every push to `main` auto-builds and deploys. Local check:
`mise run worker:dev`.
