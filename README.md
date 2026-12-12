# Richtime

Arabic RTL product catalog with a single-admin dashboard, external Amazon/Jumia purchase links and WhatsApp inquiries. No on-site transactions.

## Status

The local Convex backend implements public catalog, Arabic search and favorites lookup queries. The storefront still uses its Phase 03 shell and Arabic route placeholders; connecting those queries to the UI is pending. Navigation exposes six real categories and a virtual offers section. The planning estimate is 5,000 manually entered products averaging three Cloudinary images (about 15,000 images). See the [roadmap](docs/TASKS.md) for validation evidence.

Phase 04.5B integrates compact public cards in the application. `products` still owns all business data and serves product details. A new installation serves no catalog data until its internal consistency audit passes and an operator activates it. Phase 04.6 verified the linked local deployment for `rich-time/richtime` and activated compact reads on an empty catalog. Phase 05 awaits approval.

## Stack

The frontend uses React 19.3.1, Vite 8.4.2, strict TypeScript 6.0.3, Tailwind CSS and its Vite plugin 4.3.5, shadcn CLI 4.24.1 with Radix UI 1.8.4, React Router 8.5.3 in Declarative Mode, Lucide React 1.89.0, and Cairo Variable 5.3.1.

The shadcn registry components use `cn` 0.5.2, `class-variance-authority` 0.7.1, and `tw-animate-css` 1.4.0. Browser tests use Playwright 1.65.2. Exact resolved versions are in `package-lock.json`.

The local backend uses Convex 1.51.2. The later-phase stack includes Convex Auth, Cloudinary, React Hook Form, Zod, Motion, Cloudflare Pages, and GitHub. Cloudinary will serve product, category, and banner images. Cloudflare Pages will host the frontend.

## Start here

1. Read `AGENTS.md`.
2. Read the [current handoff](docs/HANDOFF.md) and the documents in `docs/`.
3. Follow `docs/TASKS.md` in order and obtain owner approval at each phase boundary.

## Local development

Use Node.js 24 LTS, npm 11 or later, and Git. The storefront shell runs without environment variables or external service credentials. On Windows PowerShell, use `npm.cmd` in place of `npm` if the execution policy blocks the PowerShell shim.

```sh
npm ci
npm run dev
```

Open `http://localhost:5173` or the URL Vite prints.

## Build and preview

```sh
npm run build
npm run preview
```

The build writes to `dist/`. Open `http://localhost:4173` or the URL Vite prints to check the built site locally.

## Scripts

| Command                | Purpose                                    |
| ---------------------- | ------------------------------------------ |
| `npm run dev`          | Start the local development server.        |
| `npm run build`        | Typecheck and build the site to `dist/`.   |
| `npm run preview`      | Serve the production build locally.        |
| `npm run lint`         | Run ESLint.                                |
| `npm run typecheck`    | Check strict TypeScript without emit.      |
| `npm run format`       | Apply Prettier formatting.                 |
| `npm run format:check` | Check formatting without writing.          |
| `npm run test:e2e`     | Run the frontend foundation browser suite. |

## Browser tests

Install Playwright Chromium with `npx playwright install chromium`, or set `PLAYWRIGHT_CHANNEL=msedge` to use an existing Microsoft Edge installation. The default test run starts the Vite dev server when needed. To test the production preview, run the build first and set `RICHTIME_PREVIEW=1` before running the same test script. In PowerShell, set environment variables with `$env:PLAYWRIGHT_CHANNEL = "msedge"` and `$env:RICHTIME_PREVIEW = "1"`.

## Frontend structure

`src/app/` holds the router and the Phase 03 section navigation. `src/components/` contains the public layout, shared content states, and shadcn primitives. `src/pages/` contains the homepage and other route placeholders. `src/providers/` owns the theme, `src/styles/` holds design tokens, and `src/lib/` includes Egyptian-pound formatting. See the [architecture](docs/ARCHITECTURE.md) and [design system](docs/DESIGN_SYSTEM.md) for routes, RTL, and themes.

## Operating budget

The development budget is EGP 10,000. The operating target is zero mandatory monthly subscriptions, excluding domain registration and renewal. Recheck provider terms and usage limits before production deployment. On 2026-12-12 Convex support confirmed that Richtime can launch commercially on Free. The owner chose Free. No mandatory monthly fee, credit card or automatic overage charges apply. Hard caps can cause writes and function calls to fail if usage stays over the limits. Monitor [resource limits](https://docs.convex.dev/production/state/limits). Upgrades and billing require explicit owner approval. Verify manual backup and restoration of the database and Cloudinary images before launch.

## Local Convex development

**Fresh, intentionally anonymous checkout only:** after `npm ci`, set `$env:CONVEX_AGENT_MODE = "anonymous"` in PowerShell, then run `npm run dev:backend`. In a second terminal run `npm run dev:frontend`. The CLI writes `VITE_CONVEX_URL` in ignored `.env.local`; restart Vite after configuration. Without a client URL the standalone frontend still works. The CLI can download a backend binary on first use.

**Existing development catalog:** reuse the linked backend at `http://127.0.0.1:3210`. Keep anonymous mode unset. Verify the saved local selector and live instance before maintenance. Run only `npm run dev:frontend` when the backend is already running. See the [local checkpoint](docs/HANDOFF.md#phase-046-verification).

Commit the official files under `convex/_generated/` with schema changes. Keep `.convex/` (local database and deployment state) and actual environment files private. `convex dev` watches and applies local backend changes: do not start it on a catalog you intend to preserve unchanged. The constant connectivity check, `health.ping`, remains available during maintenance. `npm run test:backend` starts its **own** backend, Vite fixture and browser smoke test; no running development server is required. Both browser suites support `PLAYWRIGHT_CHANNEL`.

## Backend domain checks

Run `npm run test:domain` for isolated Vitest and convex-test coverage and `npm run test:backend` to check React connectivity and anonymous denial of the internal functions. A card cannot grant itself publication: a valid permit, its exact summary and a settled active category must agree. Use the [migration and recovery runbook](docs/DATABASE.md#migration-and-recovery) for a new catalog, consistency check, interrupted rebuild or source rollback. Never edit/import catalog rows directly while serving.

## Authentication foundation

Phase 05.1 uses Convex Auth v2.1.0, not the legacy v1 API. Google OAuth is the preferred and currently mounted provider. Exactly one administrator is bound to the Google OIDC `sub` claim returned by the validated ID token. Authorization fails closed if configuration is absent and the callback rejects unauthorized identities before creating a `users` row.

Set these values only through the Convex deployment environment, never in `VITE_*` variables:

```sh
npx convex env set AUTH_GOOGLE_CLIENT_ID "<google-oauth-client-id>"
npx convex env set AUTH_GOOGLE_CLIENT_SECRET "<google-oauth-client-secret>"
npx convex env set RICHTIME_ADMIN_GOOGLE_SUB "<owner-google-sub>"
npx convex env set SITE_URL "http://localhost:5173"
```

Create a Google OAuth 2.0 Web application. Add the exact callback from `npx convex env get CONVEX_SITE_URL` plus `/oauth/google/callback`. For the currently linked local deployment, the recorded callback is `http://127.0.0.1:3211/oauth/google/callback`; re-run the environment command after reconnecting because the local port or deployment host can change. Configure the redirect origin to the Vite frontend origin. Restrict sign-in to Google accounts with verified identities in application code and keep OAuth secrets server-side. Do not use the Convex dashboard account as the administrator identity.

Google account bootstrap and recovery:

1. In Google Cloud Console, create a project and a **Web application** OAuth 2.0 client. Configure the OAuth consent screen, set the app name/support details, and add the intended owner Google account as a test user while the app is in Testing. Keep the client secret private.
2. Obtain `CONVEX_SITE_URL` with `npx convex env get CONVEX_SITE_URL`. Add the exact deployment callback `<CONVEX_SITE_URL>/oauth/google/callback` as an Authorized redirect URI. For the current linked local deployment it is `http://127.0.0.1:3211/oauth/google/callback`. For each cloud, tunnel or new local deployment, repeat this step with that deployment's exact URL.
3. Set only these deployment values with `npx convex env set`; never place secrets in `VITE_*` variables or documentation:
   ```sh
   npx convex env set AUTH_GOOGLE_CLIENT_ID "<Google OAuth web client ID>"
   npx convex env set AUTH_GOOGLE_CLIENT_SECRET "<Google OAuth web client secret>"
   npx convex env set SITE_URL "http://localhost:5173"
   ```
4. Securely obtain `sub` from the owner's verified Google OIDC account. Use Google's official OAuth 2.0/OIDC flow or OAuth 2.0 Playground, save the ID token only in a local temporary file, and verify it locally with `scripts/verify-google-oidc.mjs`. The script verifies the RS256 signature against Google's official JWKS, issuer, audience, expiration, verified-email claim and non-empty subject. It prints only `sub` and never prints the ID token.
   ```sh
   node scripts/verify-google-oidc.mjs --audience "<Google-Web-Client-ID>" --token-file "<local-id-token-file>"
   ```
   Keep the token and the verification file on the owner's machine. Delete the temporary token file after copying the returned subject.
5. Set exactly one owner subject only after confirming that the returned value belongs to the owner:
   ```sh
   npx convex env set RICHTIME_ADMIN_GOOGLE_SUB "<owner-verified-sub>"
   ```
6. Sign-in through the future approved UI only; `createUserGoogle` verifies `email_verified === true` and matches `sub` before creating the only application user. There is no public bootstrap, claim-exposure endpoint or arbitrary-account promotion path.
7. To recover, restore the original `sub` and rotate OAuth credentials if compromised. Remove stale sessions only after owner review. Never infer the subject from the Convex dashboard account or an email address.

Phase 05.2 implements `/admin/login` and `/admin`; these routes use the real Google OAuth flow but require the owner-provided credentials and verified subject. No public administrative write endpoint exists. Google callback success and provider restrictions still require real credentials supplied and approved by the owner.

## Authorization and session security

Richtime uses Convex Auth v2.1.0 with Google OIDC and one server-authorized
administrator. The public catalog remains anonymous, no public maintenance
operation or user-record endpoint is exposed, and the protected `/admin` route
uses `requireAdmin` on the server. Convex Auth defaults provide 60-second
access tokens and 30-day session limits. Browser sessions use namespaced
`localStorage`; logout revokes the server session. Administrator replacement,
OAuth-secret compromise recovery and handover procedures are documented in
[SECURITY.md](SECURITY.md).

## Public API verification

Run `npm run test:public-local` for the actual Arabic search engine, cursor continuation and invalid arguments. The runner creates a disposable anonymous project under `.convex/` on unused loopback ports, verifies its identity and empty tables before seeding, activates the real model, and removes the test directory. See the [public contracts](docs/DATABASE.md#public-read-contracts) before integrating the storefront.

## Local performance test

`npm run test:performance` compares the Git-pinned source implementation at `71674a0` with the current, **unmodified application modules** on two disposable native databases. It requires the locally cached native release `precompiled-2026-11-30-e48d3c8`. Both arms use the same 5,000 fictional products and 15,000 image references. The integrated arm starts with legacy source rows and no derived data. The measured saving across eight first pages was **68.99%**, below the prototype's 71.63%. The runner removes its databases and retains ignored `.convex/catalog-045b-<pair>-*.json` evidence; `npm run test:performance -- --resume <pair>` validates matching fingerprints before reusing it. The original prototype and its command remain reproducible at `71674a0`. Do not deploy the fixtures. See the [integrated measurements](docs/PERFORMANCE.md#045b-integrated-measurements).
