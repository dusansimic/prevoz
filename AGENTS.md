# Prevoz — Coding Conventions

SPA for searching the Serbian railway (Srbija Voz) timetable: direct trains and
one-transfer journeys. `CLAUDE.md` is a symlink to this file.

## Stack

- **Framework:** React 19 + TypeScript (strict)
- **Build/dev:** Vite 8
- **Toolchain and tasks:** mise (Node 26, pnpm 10.33.0, all tasks)
- **Package manager:** pnpm
- **Router:** React Router 7 (`react-router-dom`)
- **UI:** shadcn/ui-style components + Tailwind CSS v4 (`@tailwindcss/vite`)
- **Forms:** TanStack Form (`SearchForm`, `SettingsPage`)
- **Dates:** date-fns (`lib/datetime.ts`)
- **Tests:** Vitest (unit + integration, run with `TZ=Europe/Belgrade`),
  Testing Library + jsdom + MSW (integration), Playwright (e2e). See § Testing
- **Lint/format:** Biome 2
- **Deploy:** wrangler (dev dependency)
- **Data SDK:** `@dusansimic/srbijavoz-sdk`, vendored under `src/lib/srbijavoz-sdk`
  (see § SDK)

## Commands

Run `mise install` first. It installs Node and pnpm. Then run `mise run install`.

- `mise run install` — install dependencies from the lockfile
- `mise run dev` — dev server (with the upstream proxy, see § Networking)
- `mise run build` — typecheck + `vite build`
- `mise run preview` — preview the production build
- `mise run check` — Biome format + lint + import sort, with `--write`
- `mise run lint` — lint only
- `mise run format` — format only
- `mise run typecheck` — `tsc` for the app, the tests (`tsconfig.test.json`) and the Worker
- `mise run test` — Vitest unit and integration tests
- `mise run test:unit` — unit tests only (node)
- `mise run test:integration` — integration tests only (jsdom + MSW)
- `mise run test:coverage` — unit and integration tests with coverage (`coverage/`)
- `mise run e2e:install` — install Playwright Chromium and its system deps
- `mise run test:e2e` — Playwright e2e tests with mocked upstream
- `mise run test:e2e:live` — Playwright smoke tests against the real upstream
- `mise run test:e2e:prod` — live smoke tests against production (`E2E_BASE_URL`)
- `mise run worker:dev` — build, then run the Worker locally
- `mise run deploy` — build, then deploy the Worker
- `mise run ci:static` — Biome CI, typecheck, `vite build` (no file writes)
- `mise run ci` — `ci:static`, then unit and integration tests (no file writes)

The `package.json` scripts are the single source of commands. The mise tasks
call them. Do not duplicate command logic in `mise.toml`.

Run `mise run check` and `mise run ci` before every commit.

## Ports and worktrees

`scripts/dev-ports.sh` is sourced by mise (`[env]` in `mise.toml`). It hashes the
repo root path with `cksum`. It exports `VITE_PORT`, `WRANGLER_PORT` and
`E2E_PORT`. Each worktree gets its own ports, so parallel worktrees do not
collide. `vite.config.ts` reads `VITE_PORT`. `playwright.config.ts` reads
`E2E_PORT` (the `vite preview` server for e2e). Do not hard-code ports.

## Project structure

```
src/
├── components/
│   ├── ui/         # shadcn/ui-style primitives (button, card, command, dialog, …)
│   ├── features/   # StationCombobox, SearchForm, RailScene, results, train details
│   └── theme-toggle.tsx
├── hooks/          # use-theme, use-stations, use-train-search, use-media-query, …
├── lib/
│   ├── srbijavoz-sdk/  # VENDORED SDK (third-party; excluded from lint)
│   ├── timetable/  # TimetableSource interface + the Srbija Voz implementation
│   ├── limiter.ts  # request limiter (concurrency and spacing)
│   ├── transfers.ts    # one-transfer journey planner
│   ├── datetime.ts, types.ts, utils.ts
├── pages/          # route pages (SearchPage, SettingsPage)
├── stores/         # zustand stores (settings — persisted to localStorage)
├── services/       # train-service.ts — the only module UI calls for data
├── App.tsx         # providers + router + layout
└── main.tsx        # entry (#root)
worker/             # Cloudflare Worker (index.ts), upstream.ts (upstream hosts, UA,
                    # cache times; shared with vite.config.ts), own tsconfig.json
test/
├── fixtures/       # upstream responses + routeUpstream() (shared by MSW and e2e)
├── msw/            # MSW server and handlers (integration tests)
└── setup/          # integration setup (jest-dom, jsdom polyfills, MSW)
e2e/                # Playwright specs, fixtures.ts (mocked upstream), live/
scripts/            # dev-ports.sh (per-worktree ports, sourced by mise)
.github/workflows/  # ci.yml (static, test, e2e, deploy, smoke jobs), e2e-live.yml (scheduled)
mise.toml           # tool versions, env, tasks
.nvmrc              # Node version hint (keep in sync with mise.toml)
```

## SDK

The SDK is published to **GitHub Packages**, which requires a token with
`read:packages`. The current environment's token lacks that scope, so the SDK
source is **vendored** under `src/lib/srbijavoz-sdk/` (imports made extensionless
for Vite). To switch to the published package:

1. In `.npmrc`, uncomment the `_authToken` line and export a `GITHUB_TOKEN`
   with `read:packages`.
2. `pnpm add @dusansimic/srbijavoz-sdk`
3. Delete `src/lib/srbijavoz-sdk/` and point the imports in
   `src/lib/timetable/srbijavoz-source.ts` and `src/lib/types.ts` at `@dusansimic/srbijavoz-sdk`.

Only `src/lib/timetable/srbijavoz-source.ts` and `src/lib/types.ts` import the SDK.

## Timetable source

`TimetableSource` (`src/lib/timetable/source.ts`) is the only way to get timetable
data. To change the upstream API, write a new implementation and select it in
`src/lib/timetable/index.ts`. Rules for an implementation:

- It rejects with `TimetableUnavailableError` for every failure (network, HTTP
  status, changed format). The UI shows its message as it is.
- It sends requests through `createLimiter` (`src/lib/limiter.ts`): at most 4 at
  the same time and at least 100 ms between two starts, for one visitor.

UI code always goes through `src/services/train-service.ts`; never import a source
from a component. `train-service` handles station caching, Belgrade-first ordering,
direct search, transfer planning, and details.

The upstream station search returns `[]` for an empty term, so the SDK's
`getStations()` does not work. The source calls `searchStations("%")`
(`ALL_STATIONS_TERM`). The upstream filters with SQL `LIKE`, so `%` matches all
stations.

## Networking (important)

The upstream sites (`w3.srbvoz.rs/redvoznje` and `webapi1.srbvoz.rs/eKarta`) send
**no CORS headers**, so the browser cannot call them directly.

- **Proxy:** `vite.config.ts` (`server` and `preview`) and the Cloudflare Worker
  (production, see § Deployment) serve `/redvoznje` and `/ekarta` on the same
  origin. Both use `worker/upstream.ts`. A plain static host alone will not work.
- **User-Agent:** the proxy identifies itself as `Prevoz/1.0`. Do not send a browser
  User-Agent and do not hide the origin of the requests. The terms of the new
  Srbija Voz timetable (`webapi1.srbvoz.rs/RedvoznjeSV/uslovi/sr`) forbid this, and
  they forbid API access without written consent. The old timetable site returned
  404 to a User-Agent that is not browser-like, so it can reject Prevoz until
  Srbija Voz allows it.
- **Cache:** `cacheControl()` in `worker/upstream.ts` sets how long an answer may be
  reused. The browser obeys it, and the Worker also keeps the answer in the
  Cloudflare edge cache for all visitors. Errors are not stored.
- **Bound fetch:** the SDK stores `fetch` as an instance field, so it must be
  passed a wrapper (`(i, init) => fetch(i, init)`) or the browser throws
  "Illegal invocation". Done in `srbijavoz-source.ts`.

## Deployment (Cloudflare Workers + static assets)

Deployed as a **Cloudflare Worker with static assets** — the Worker serves the
built SPA **and** proxies the `/redvoznje` API on the same origin, so there is no
CORS problem and **no `VITE_API_BASE` is needed**; the SDK's default `/redvoznje`
works in production exactly as in dev.

In-repo config (all committed, nothing to configure by hand):

- `worker/index.ts` — the Worker. Serves `dist` via the `ASSETS` binding and
  proxies `/redvoznje/*` and `/ekarta/*` to the upstreams. It is bundled by
  Wrangler, not by Vite. It is excluded from the app `tsc` build. It is
  type-checked by `worker/tsconfig.json` (`pnpm typecheck` = `tsc && tsc -p worker`).
- `wrangler.toml` — `main = worker/index.ts`, `[assets] directory = "./dist"` with
  `not_found_handling = "single-page-application"` (SPA fallback).
- `mise.toml` pins Node 26 and pnpm. `package.json#packageManager` pins pnpm.
- `.nvmrc` (Node 26) is a Node version hint for other tools. Change it together
  with `mise.toml`.
- `wrangler` and `@cloudflare/workers-types` are dev dependencies. Use
  `pnpm exec wrangler …`, not `npx`.
- `VITE_BASE` stays `/` — served from a custom-domain root.

Cloudflare Git integration (Workers Builds) is not connected. GitHub Actions
deploys. In `ci.yml`, the job `deploy` runs `mise run deploy` (build, then
`wrangler deploy`). It runs only on a push to `main`, after `static`, `test` and
`e2e` pass. It uses the GitHub environment `production` and the repository secrets
`CLOUDFLARE_API_TOKEN` (token from the "Edit Cloudflare Workers" template) and
`CLOUDFLARE_ACCOUNT_ID`. Then the job `smoke` runs `mise run test:e2e:prod`
against production. If `CLOUDFLARE_API_TOKEN` is not set, `deploy` skips the
deploy with a warning and `smoke` still checks production. Custom domain + free
SSL are set on the Worker. See README.

`mise run worker:dev` cannot reach the upstream on a local machine. The upstream
`w3.srbvoz.rs` offers only TLS 1.2 with the cipher `ECDHE-RSA-AES128-SHA256`. Local
`workerd` resets the handshake ("TLS handshake failed: Connection reset by peer").
Production on the Cloudflare edge works.

## Features: search & transfers

- **Direct:** `searchDirect(from, to, dateIso)`.
- **Transfers (one change):** `planTransfers(...)` in `train-service` →
  `planOneTransfer` in `lib/transfers.ts`. Candidate transfer stations are tried
  **Belgrade stations first, then all others** (`scope: "belgrade" | "all"`; the
  UI defaults to `belgrade`, with a toggle for `all`). For each candidate it
  searches both legs and pairs each first leg with the earliest valid second leg
  (layover between `minTransferMinutes` and `maxTransferMinutes`). Concurrency is
  capped; a failing relation is skipped, and only a failure of all of them is an error. The min-transfer and
  max-layover bounds are user-configurable on the **Settings** page (`/settings`),
  persisted via the zustand store in `stores/settings.ts`; unset → the defaults
  in `lib/transfers.ts`. `use-train-search` reads them at search time. The planner
  returns all valid journeys. There is no result cap.
- Display order of transfer journeys is set on the Settings page
  (`sortJourneys` in `lib/transfers.ts`). The default is departure, then arrival.
- Station selectors filter the cached directory locally, accent-insensitive
  (`foldText`); typing does not hit the network.

## Layout

- **Phone and tablet (below 1024px):** home shows the scene and the search form at
  the bottom. After a search, a sticky route summary replaces the form. It opens
  the form in a bottom sheet ("Izmeni pretragu").
- **Desktop (1024px and up, `useIsWide`):** one centered panel before a search,
  then the form at the left and the results at the right.
- **Touch or narrow screens (`useIsMobile`) and dialogs:** the station picker is
  full screen and the date is a native input. Else both use a popover.
- `components/ui/dialog.tsx` wraps the native `<dialog>`. Render it only while it is
  open. A popover inside it is inert, so fields read `useInsideDialog()`.

## Conventions

- **Components:** PascalCase files. **Non-components:** kebab-case
  (`use-train-search.ts`, `train-service.ts`).
- **Types:** shared domain shapes live in `lib/types.ts` (SDK types re-exported
  there). Prefer interfaces for props; avoid `any` (`unknown` + narrowing).
- **Functional components + hooks** only; extract non-trivial logic into hooks.
- **Styling:** Tailwind utilities over the token set in `src/index.css`
  (`bg-background`, `bg-card`, `bg-sky`, `text-primary`, …), with light and dark
  values. Dark mode is the `.dark` class on `<html>`, driven by `ThemeProvider`.
  Navy is the identity, `gold` marks Search and Save only, `primary` blue marks
  selection and navigation, `running` (burgundy) marks trains in progress. No inline
  styles, no hard-coded colors in components.
- **Font:** Sofia Sans, self-hosted (`@fontsource-variable/sofia-sans`). Use
  `tabular-nums` for times, dates, prices and train numbers.
- **Touch and access:** primary controls are 48px or more, inputs 16px or more. Do
  not truncate station names. The layout must work at 320px width.
- **UI text is in Serbian (Latin).**
- **Biome:** 2-space indent, double quotes, semicolons, trailing commas, ~90 col.
  The vendored SDK and `*.svg` are exempted via `biome.json` overrides.

## Deviations from owner defaults

The owner's default web-app stack is a Go backend, ConnectRPC with protobuf
(buf), Postgres (sqlc, goose, pgx) and connect-query. This project does not use
it on purpose:

- The app has no own data, no users and no database.
- The only server code is a small same-origin proxy Worker on Cloudflare Workers.
- A Go service needs another host. It adds no value here.
- There are no daemons, so there are no containers.

Revisit this if the app gets accounts or stored data.

## Testing

| Layer | Tool | Files | Network |
|---|---|---|---|
| Unit | Vitest, node | `src/**/*.test.ts`, `worker/**/*.test.ts`, `test/**/*.test.ts` | SDK, `fetch` mocked |
| Integration | Vitest, jsdom, Testing Library | `src/**/*.int.test.{ts,tsx}` | MSW serves fixtures |
| E2E | Playwright (Chromium, Pixel 7) | `e2e/*.spec.ts` | `page.route` serves fixtures |
| Live smoke | Playwright | `e2e/live/*.spec.ts` | real upstream |
| Prod smoke | Playwright | `e2e/live/*.spec.ts` | production site (`E2E_BASE_URL`) |

- `vitest.config.ts` defines the `unit` and `integration` projects.
  `tsconfig.test.json` type-checks all tests (the app `tsconfig.json` excludes
  them).
- `test/fixtures/` is the single source of fake upstream data. MSW
  (`test/msw/handlers.ts`) and Playwright (`e2e/fixtures.ts`) both call
  `routeUpstream()`. The fixtures act like the real upstream (for example, an
  empty station term returns `[]`). `test/fixtures/fixtures.test.ts` checks
  that all fixtures parse with the vendored SDK parsers.
- All fixture dates are `2026-06-15`. Tests fake only `Date` (not timers) to
  that day: `vi.useFakeTimers({ toFake: ["Date"] })` in integration tests,
  `page.clock.setFixedTime` in e2e (done by the `mockUpstream` auto fixture).
- E2E builds the app and runs `vite preview` on `E2E_PORT`. Use `mockUpstream`
  from `e2e/fixtures.ts` to override a route (for example `fail(pattern, 500)`).
- The live smoke runs only with `E2E_LIVE=1`. CI runs it weekly
  (`e2e-live.yml`, also manual). It does not gate pull requests.
- `mise run test:e2e:prod` runs the live specs against production. It sets
  `E2E_LIVE=1` and `E2E_BASE_URL` (default `https://prevoz.d4s4.xyz`). When
  `E2E_BASE_URL` is set, `playwright.config.ts` starts no local server.
- Locally, Vitest and Playwright leave two CPU cores free.
- Query the DOM by role, label and Serbian text. No snapshot tests.

CI (`ci.yml`) runs three parallel jobs on every pull request and push to
`main`: **static** (`mise run ci:static`), **test** (`mise run test:coverage`,
uploads `coverage`) and **e2e** (`mise run test:e2e`, caches the Playwright
browser, uploads the report when it fails). On a push to `main`, after these pass, **deploy**
(`mise run deploy`) and then **smoke** (`mise run test:e2e:prod`) run.

## Git & commits

- A subagent that runs the Haiku model generates the commit messages.
- Use **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`…).
- Do not add an "authored by" or `Co-Authored-By` trailer.
- **One feature / logical unit per commit.** Stage and commit related changes
  together, not the whole tree at once.
- Run `mise run check` and `mise run ci` before committing. When you change UI,
  also run `mise run test:e2e`.

## References

- **shadcn/ui:** https://ui.shadcn.com/llms.txt
- **Tailwind CSS v4:** https://tailwindcss.com/docs
- **React Router 7:** https://reactrouter.com/
- **Biome:** https://biomejs.dev/
- **SDK:** https://github.com/dusansimic/srbijavoz-sdk
