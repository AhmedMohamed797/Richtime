# Richtime — Codex instructions

Every coding agent must read this file and `docs/HANDOFF.md` before implementation, and consult `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/DESIGN_SYSTEM.md`, and `docs/TASKS.md` when relevant.

- Do not assume a particular coding agent, AI model, IDE, provider, or tool-specific conversation context. Repository documentation, source code, and Git history are the persistent project context.
- Inspect the current Git state before making changes. Preserve existing work, including uncommitted work and work left by previous agents. Do not rely on conversation history or overwrite tool-owned settings.
- Do not duplicate project instructions across tool-specific files unnecessarily. Keep existing `.vscode`, `.kilo`, Copilot, Codex, or other user-owned AI tool settings unchanged.
- Update `docs/HANDOFF.md` after every implementation phase with the actual checkpoint, changed files, verified results, unresolved issues, remaining owner actions, and next authorized phase. Keep handoff documentation concise.
- Record completed tasks and actual command results in `docs/TASKS.md` only after verification.
- Never include credentials, tokens, OAuth secrets, ID tokens, access tokens, or real identities in documentation or conversations.

- Work on one approved phase at a time. Do not start the next phase without user approval. Report changed files, commands, test results, blockers and decisions; update TASKS.md only for verified work.
- Use React, Vite, strict TypeScript, Convex, Convex Auth, Cloudinary, Tailwind CSS, shadcn/ui, React Router, React Hook Form, Zod, Motion and Lucide. Use Cloudflare Pages for the frontend and GitHub for source hosting. Verify current official documentation and compatible versions before installing. Do not silently replace the stack.
- Arabic RTL user interface; English code and technical documentation. No checkout, cart, customer accounts, payments or order management.
- Target zero mandatory monthly subscriptions, excluding domain registration and renewal. No paid plans, billing activation or paid dependencies without explicit approval. On 2026-12-12 Convex support confirmed that Richtime can launch commercially on Free. The owner chose Free. No mandatory monthly fee, credit card or automatic overage charges apply. Hard caps can cause writes and function calls to fail if usage stays over the limits. Monitor usage, optimize queries and keep billing disabled. Any upgrade requires explicit owner approval. Recheck provider terms and usage limits before production deployment. Free quotas are not availability guarantees. Do not create external accounts or deploy without approval.
- Never commit secrets, tokens or real credentials. Never expose Cloudinary API secret in client bundles or VITE_* variables. Use .env.example with placeholders; ignore local env files. Keep generated lockfile in Git.
- Enforce single-admin authorization server-side on every protected query, mutation, action and image operation. Do not rely on route guards, client roles or hidden UI. Disable public registration; verify chosen auth provider actually enforces this. Use server-side allowlist tied to a provisioned identity; never trust client-supplied identity or email.
- Validate all backend inputs, prices, stock, URLs, images and references. Use indexed, bounded queries and pagination. Never use unbounded collect for product listings. Keep public reads limited to published data.
- Use signed Cloudinary uploads with short-lived authorization, restricted parameters and server verification of upload results; do not trust arbitrary client URLs or public IDs. Handle orphan cleanup and retryable deletions safely.
- Do not invent requirements, credentials, business claims, contact details or real product data. Fixtures must be clearly separated from production.
- Before completing a coding phase, run applicable lint, typecheck, tests and build. Report failures honestly. Never claim tests passed without running them. Do not overwrite unrelated changes or perform destructive actions without approval.
- Plan for 5,000 manually entered products and about 15,000 Cloudinary images. Bulk and Excel import are out of scope. Prefer small, maintainable modules and accessible UI. Keep documentation synchronized. Record unresolved decisions explicitly.
- Require a manual backup and verified restoration of the database and Cloudinary images before production launch.
