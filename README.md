# Richtime

Arabic RTL product catalog with a single-admin dashboard, external Amazon/Jumia purchase links and WhatsApp inquiries. No on-site transactions.

## Status

Phase 01 is approved and Phase 02 is complete. The local Arabic RTL placeholder and toolchain passed validation. Phase 03 awaits owner approval. See the [roadmap](docs/TASKS.md) for the validation evidence.

## Stack

React, Vite, and strict TypeScript. The approved stack also includes Convex and Convex Auth, Cloudinary, Tailwind CSS, shadcn/ui, React Router, React Hook Form, Zod, Motion, Lucide, Cloudflare Pages, and GitHub. Convex is provisionally approved pending confirmation of the intended public commercial use on Convex Free before Phase 04. Cloudinary will serve product, category, and banner images. Cloudflare Pages will host the frontend.

## Start here

1. Read `AGENTS.md`.
2. Review the documents in `docs/`.
3. Follow `docs/TASKS.md` in order and obtain owner approval at each phase boundary.

## Local development

Use Node.js 24 LTS, npm 11 or later, and Git. The starter runs without environment variables or external service credentials. On Windows PowerShell, use `npm.cmd` in place of `npm` if the execution policy blocks the PowerShell shim.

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

| Command                | Purpose                                  |
| ---------------------- | ---------------------------------------- |
| `npm run dev`          | Start the local development server.      |
| `npm run build`        | Typecheck and build the site to `dist/`. |
| `npm run preview`      | Serve the production build locally.      |
| `npm run lint`         | Run ESLint.                              |
| `npm run typecheck`    | Check strict TypeScript without emit.    |
| `npm run format`       | Apply Prettier formatting.               |
| `npm run format:check` | Check formatting without writing.        |

## Operating budget

The development budget is EGP 10,000. The operating target is zero mandatory monthly subscriptions, excluding domain registration and renewal. Recheck provider terms and usage limits before production deployment. Free plans may change or hit limits.
