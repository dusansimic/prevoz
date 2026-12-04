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
mise run test:e2e:prod  # live smoke test against production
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

GitHub Actions deploys the Worker. The job `deploy` in `.github/workflows/ci.yml`
runs `mise run deploy`. It runs only on a push to `main`, after the jobs `static`,
`test` and `e2e` pass. Then the job `smoke` runs `mise run test:e2e:prod` against
https://prevoz.d4s4.xyz. Cloudflare Git integration (Workers Builds) is not used.

One-time setup:

1. In the GitHub repository, create the environment `production`
   (**Settings → Environments**).
2. Add these repository secrets (**Settings → Secrets and variables → Actions**):
   - `CLOUDFLARE_API_TOKEN` — a Cloudflare API token. Create it from the
     "Edit Cloudflare Workers" template.
   - `CLOUDFLARE_ACCOUNT_ID` — the ID of your Cloudflare account.
3. **Custom domain:** open the Worker → **Settings → Domains & Routes → Add →
   Custom domain** → enter your domain. If its DNS is on Cloudflare the records
   are wired automatically; SSL is issued automatically.

If `CLOUDFLARE_API_TOKEN` is not set, the job `deploy` skips the deploy with a
warning. To deploy by hand, run `mise run deploy` after `pnpm exec wrangler login`,
or with the same two variables set.

`mise run worker:dev` cannot reach the upstream on a local machine. The upstream
`w3.srbvoz.rs` offers only TLS 1.2 with the cipher `ECDHE-RSA-AES128-SHA256`. The
local `workerd` resets the handshake ("TLS handshake failed: Connection reset by
peer"). Production on the Cloudflare edge works.
