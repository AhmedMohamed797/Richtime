# Implementation roadmap

Status legend: [ ] pending; [x] verified. Owner approval is required before moving to next phase. Update this file with evidence, changed files and unresolved issues after each phase.

## 01 — Planning

- [x] Draft AGENTS, README, PRD, architecture, database and design system, roadmap.
- [x] Owner reviewed the scope and approved the Phase 01 baseline and Phase 02.

## 02 — Environment setup

- [x] Inspected the workspace and Node, npm, and Git. Verified current Vite, Cloudflare Pages, and lint tooling compatibility.
- [x] Created the Arabic RTL Vite starter in the workspace root and preserved the planning documents. Configured strict TypeScript, ESLint, Prettier, EditorConfig, Node requirements, Git ignore, and the npm lockfile.
- [x] Installed the Phase 02 dependencies with strict peer and engine checks. Initialized the local Git repository on `main`.
- [x] Verified lint, typecheck, formatting, production build, and both local servers. Headless Edge rendered the placeholder with Arabic RTL in development and production preview.

## 03 — Frontend foundation

- [ ] Tailwind/shadcn, RTL, Cairo, design tokens, theme, routing, responsive shell and accessible states. Clearly labeled temporary fixtures only if needed. Gate: mobile/desktop layout and theme checked.

## 04 — Convex database/backend

- [ ] Before Phase 04, confirm that Convex Free permits the intended public commercial production use. Convex approval remains provisional until confirmed.
- [ ] With owner approval, set up the free Convex project and development deployment. Implement the schema, bounded indexed public reads, effective publication visibility, server-side cursor pagination, and normalized Arabic name search. Seed four real categories. Keep protected writes unavailable until auth. Gate: schema, visibility, pagination, and search tests.

## 05 — Auth/security

- [ ] Review GitHub OAuth as a candidate. Obtain owner approval for the Convex Auth method, admin provisioning, and account recovery. Block public registration, protect all private operations, and test anonymous, authenticated non-admin, and admin direct calls. Gate: security tests pass.

## 06 — Cloudinary

- [ ] With owner approval, configure Cloudinary for all product, category, and banner images. Implement restricted signed uploads with short-lived, single-use authorization, server verification of asset metadata, bounded transformations, and safe orphan cleanup and retries. Gate: verify authorization and failure handling, including replay, expiry, invalid metadata, and retained references.

## 07 — Admin dashboard

- [ ] Product/category CRUD; prices/stock/colors; multiple images/primary; offers/publication; banner/contact settings. Gate: validated CRUD and failure cases tested.

## 08 — Storefront

- [ ] Home, category images and descriptions, virtual offers, paginated product grids, product details, gallery, marketplace links, WhatsApp, stock, footer, and basic SEO. Hide marketplace buttons at zero stock and keep configured WhatsApp inquiries available. Gate: public navigation and content visibility work.

## 09 — Additional features

- [ ] Connect the paginated Arabic search UI to the Phase 04 queries. Add simple related products, browser `localStorage` favorites, and native sharing with a copy fallback. Verify both themes across the completed screens. Gate: all approved launch features tested.

## 10 — Testing/optimization

- [ ] Unit/integration/security tests; responsive, RTL, accessibility, performance, quota estimates; remove fixtures. Gate: lint/typecheck/tests/build pass; limitations documented.

## 11 — Production deployment

- [ ] Before production launch, complete a manual database and Cloudinary image backup and verify restoration.
- [ ] With owner deployment approval, recheck provider terms, usage limits, and billing behavior. Provision production configuration, deploy Convex and Cloudflare Pages, connect domain/TLS, and smoke test direct URLs and admin. Gate: live URL verified and no paid activation.

## 12 — Handover

- [ ] Hand over the verified database and image recovery procedure, owner access and credentials securely, maintenance and quota guide, and final acceptance. Gate: owner sign-off.

## Pending decisions

- Convex Free eligibility for this public commercial catalog before Phase 04.
- Final admin authentication, account recovery, and provisioning in Phase 05. GitHub OAuth is a candidate.
- Exact image upload limits and app authorization expiry in Phase 06.
- Owner-provided logo, banner copy, contact details, domain, and responsibility for preparing and entering the launch catalog. Bulk product import is deferred pending owner approval.
- Price sorting, dashboard analytics and summary counts, Excel export, advanced SEO, and dynamic social previews are deferred.

## Current evidence

Phase 02 completed on 2026-12-09. Workspace: `D:\richtime`. Verified with Node.js 24.20.0, npm 12.0.2, and Git 2.54.0.windows.1.

- Created `src/main.tsx`, `index.html`, `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `.editorconfig`, `.gitignore`, `.node-version`, `.prettierrc.json`, and `.prettierignore`. Updated `AGENTS.md`, `README.md`, and all five planning documents under `docs/`.
- `npm install` succeeded with strict peer and engine checks. `npm ls --depth=0` verified the installed React, Vite, TypeScript, lint, and formatting dependencies.
- `npm run lint`, `npm run typecheck`, `npm run format:check`, and `npm run build` passed. The build generated `dist/index.html` and a JavaScript bundle under `dist/assets/`.
- `npm run dev` on port 5173 and `npm run preview` on port 4173 both returned HTTP 200 for the page and JavaScript entry. Headless Edge verified the rendered Richtime heading, Arabic placeholder message, `lang="ar"`, and `dir="rtl"` in both modes.
- Git is local on `main` with no commits or remotes. The npm lockfile is eligible for tracking. Phase 03 awaits owner approval.
