# Richtime

Arabic RTL product catalog with a single-admin dashboard, external Amazon/Jumia purchase links and WhatsApp inquiries. No on-site transactions.

## Status

Phase 02 is accepted. Phase 03 implements the local storefront shell and Arabic route placeholders and is ready for owner review. Navigation exposes six real categories and a virtual offers section. The planning estimate is 1,200 products at 200 per real category. The catalog, search, and favorites data features are scheduled for later phases. See the [roadmap](docs/TASKS.md) for validation evidence.

## Stack

The frontend uses React 19.3.1, Vite 8.4.2, strict TypeScript 6.0.3, Tailwind CSS and its Vite plugin 4.3.5, shadcn CLI 4.24.1 with Radix UI 1.8.4, React Router 8.5.3 in Declarative Mode, Lucide React 1.89.0, and Cairo Variable 5.3.1.

The shadcn registry components use `cn` 0.5.2, `class-variance-authority` 0.7.1, and `tw-animate-css` 1.4.0. Browser tests use Playwright 1.65.2. Exact resolved versions are in `package-lock.json`.

The approved later-phase stack includes Convex and Convex Auth, Cloudinary, React Hook Form, Zod, Motion, Cloudflare Pages, and GitHub. Confirm the intended public commercial use on Convex Free before Phase 04. Cloudinary will serve product, category, and banner images. Cloudflare Pages will host the frontend.

## Start here

1. Read `AGENTS.md`.
2. Review the documents in `docs/`.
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
