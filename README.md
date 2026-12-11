# Richtime

Arabic RTL product catalog with a single-admin dashboard, external Amazon/Jumia purchase links and WhatsApp inquiries. No on-site transactions.

## Status

The local Convex backend implements public catalog, Arabic search and favorites lookup queries. The storefront still uses its Phase 03 shell and Arabic route placeholders; connecting those queries to the UI is pending. Navigation exposes six real categories and a virtual offers section. The planning estimate is 5,000 manually entered products averaging three Cloudinary images (about 15,000 images). See the [roadmap](docs/TASKS.md) for validation evidence.

## Stack

The frontend uses React 19.3.1, Vite 8.4.2, strict TypeScript 6.0.3, Tailwind CSS and its Vite plugin 4.3.5, shadcn CLI 4.24.1 with Radix UI 1.8.4, React Router 8.5.3 in Declarative Mode, Lucide React 1.89.0, and Cairo Variable 5.3.1.

The shadcn registry components use `cn` 0.5.2, `class-variance-authority` 0.7.1, and `tw-animate-css` 1.4.0. Browser tests use Playwright 1.65.2. Exact resolved versions are in `package-lock.json`.

The local backend uses Convex 1.51.2. The later-phase stack includes Convex Auth, Cloudinary, React Hook Form, Zod, Motion, Cloudflare Pages, and GitHub. Commercial Free-plan eligibility is unconfirmed. The owner accepts local development pending support confirmation. Cloudinary will serve product, category, and banner images. Cloudflare Pages will host the frontend.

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

The development budget is EGP 10,000. The operating target is zero mandatory monthly subscriptions, excluding domain registration and renewal. Recheck provider terms and usage limits before production deployment. Free plans may change or hit limits.

## Local Convex development

After `npm ci`, start the backend in PowerShell with `$env:CONVEX_AGENT_MODE = "anonymous"` followed by `npm run dev:backend`. This selects account-free local development for a fresh checkout. Keep that terminal open. In a second terminal run `npm run dev:frontend`. The CLI writes the public loopback client URL to `VITE_CONVEX_URL` in ignored `.env.local`; start or restart Vite after configuration. With the variable unset the standalone frontend still works. The example file contains only a loopback URL. The CLI downloads its backend binary on first use.

Commit the official files under `convex/_generated/` with schema changes. Keep `.convex/` (local database and deployment state) and actual environment files private. The one read-only smoke function returns a constant and reads no catalog data. With the backend running, run `npm run test:backend` for the React integration test. Its HTML fixture is served by Vite dev and excluded from the production bundle. `npm run test:e2e` remains the independent storefront suite. Both tests support the existing `PLAYWRIGHT_CHANNEL` setting.

## Backend domain checks

Run `npm run test:domain` for isolated Vitest and convex-test coverage. Run `npm run test:backend` against the local backend to check React connectivity and internal-only visibility. The domain contract, indexes, error codes and recovery procedure are in [DATABASE.md](docs/DATABASE.md). The client will provide the production domain during deployment.

## Public API verification

Run `npm run test:domain` for simulated visibility and DTO checks. Run `npm run test:public-local` for the actual Arabic search engine, cursor continuation and invalid arguments. The second command creates a disposable anonymous project under .convex, uses dedicated loopback ports 33210/33211, runs its internal fixture and probe there, then removes the test directory. It requires the local Convex binary and available ports. The development catalog is separate. See [public contracts](docs/DATABASE.md) before integrating the storefront.

## Local performance test

Run `npm run test:performance` separately from the regression suites. It creates a new anonymous project under `.convex/perf-test-*`, selects two available local ports, verifies the target, and tests 5,000 fictional products without touching the normal catalog or fetching any images. The CLI stops its own backend; the runner removes its temporary directory. Each successful run prints the path to a new, ignored `.convex/performance-results-*.json`. Do not deploy the fixture modules. See the [performance report](docs/PERFORMANCE.md) for methodology, results and quota assumptions.
