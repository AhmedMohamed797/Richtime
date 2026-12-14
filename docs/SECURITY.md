# Richtime authentication and session security

## Authentication architecture

Richtime uses Convex Auth v2.1.0 and its Google OIDC provider. Password,
registration, magic-link, passkey, anonymous, GitHub and customer-account
methods are not mounted. There is exactly one application administrator.

The administrator is provisioned only through:

- `AUTH_GOOGLE_CLIENT_ID`
- `AUTH_GOOGLE_CLIENT_SECRET`
- `RICHTIME_ADMIN_GOOGLE_SUB`
- `SITE_URL`

These are Convex deployment environment values. They must not be placed in
`VITE_*` variables or source files. `RICHTIME_ADMIN_GOOGLE_SUB` is the stable
Google `sub` claim from a verified ID token, not an email address or a
Convex dashboard identity.

All protected authorization calls use `requireAdmin`. It fails closed when the
subject is missing, when no live authenticated user exists, or when the stored
Google subject or verified-email state does not match the configured subject.
Google callback creation and sign-in callbacks repeat this check before they
create or accept an application user.

## Public and protected boundaries

The catalog category, product and public-settings queries remain anonymous.
The maintenance mutations and catalog writer exports remain internal where
required. The public administrative status query returns only fixed status
labels. There is no public registration endpoint, public user-record endpoint,
catalog-maintenance endpoint or unauthenticated administrative write endpoint.
Phase 07.2 category writes are protected mutations, not public registration or
unrestricted catalog endpoints.

The public `getAdminStatus` query is intentionally the only status surface used
by the protected routes. It does not expose the configured subject, email,
application user ID or authentication-record contents.

Administrative category list, initialization, edit, reorder and delete
operations call `requireAdmin` before any catalog write. Initialization is
owner-triggered and bounded to the six approved slugs. Deletion is
reference-checked and never cascades products. Category visibility is
transactionally immediate for public reads, while the existing bounded worker
synchronizes summaries and publication permits.

The public catalog remains independent from authentication. The protected route
waits for auth and status loading, redirects anonymous visitors to
`/admin/login`, denies missing configuration or unauthorized identities, and
renders the placeholder dashboard only after `requireAdmin` returns `ADMIN`.

## Convex Auth session behavior

The installed Convex Auth v2.1.0 implementation uses an access JWT and a
rotating refresh token. The defaults are:

- access token TTL: 60 seconds
- refresh inactivity timeout: 30 days
- absolute session lifetime: 30 days

A session ends at the earlier inactivity or absolute deadline. The client
refreshes and persists the token bundle, while the server validates JWT
signatures and reads the live session on `isAuthenticated`. A server-side
session deletion makes `isAuthenticated` return false reactively and the
client clears its local session.

In this React SPA, the access and refresh tokens are stored in browser
`localStorage` under namespaced Convex Auth keys. A successful logout calls the
official `signOut` mutation, invalidates the server session and clears the
client. This storage model is exposed to JavaScript and therefore depends on
the normal protections against script injection and malicious browser
extensions. It is the supported Convex Auth SPA behavior; this project does
not implement a separate token or session system.

The OAuth implementation validates the Google ID token signature and claims,
uses the deployment callback at
`<CONVEX_SITE_URL>/oauth/google/callback`, and checks OAuth state and redirect
origins. The application sets `allowedRedirectOrigins` from `SITE_URL`, falling
back to `http://localhost:5173` only for local development. The sign-in page
redirects authorized sessions to `/admin` and protected routes perform
server-side authorization again.

## Administrator replacement and session limitation

Changing `RICHTIME_ADMIN_GOOGLE_SUB` changes the allowlist on the next
authorization check. The previous account's old application session remains a
live Convex session until logout, expiry or server-side deletion, but every
Richtime protected check rejects it because `googleId` no longer matches.
Consequently, replacing the subject immediately removes administrator access
to protected application behavior even if the old session row has not yet
expired.

Signing in with the replacement identity creates a new application user only
if the callback profile verifies `email_verified` and `sub` exactly. It does
not automatically promote or create an additional administrator. Old application
records are not promoted or deleted by callback logic.

For this architecture, an administrator replacement procedure is:

1. Verify the replacement Google account locally using the OIDC script.
2. Confirm the returned subject belongs to the intended replacement owner.
3. Set the new `AUTH_GOOGLE_CLIENT_ID`, client secret and subject as separate
   deployment values in the chosen environment.
4. Use `/admin/login` to verify replacement access.
5. Ask the previous administrator to use the existing logout control, or
   separately revoke its Convex/Auth session through an owner-approved
   Convex maintenance procedure.
6. Verify the previous identity receives an unauthorized status and cannot
   reach protected behavior.

Do not remove or replace the active subject merely to test rejection while
ownership is uncertain.

## OAuth secret compromise recovery

1. Stop distribution of the compromised client secret and do not print or store
   it in source, documentation or chat.
2. Create or rotate a Google OAuth client secret under owner control.
3. Update the Convex deployment's `AUTH_GOOGLE_CLIENT_SECRET` only.
4. Update callback and allowed frontend origin settings for the exact
   deployment before testing.
5. Revoke old Google refresh/session credentials where appropriate.
6. Re-authenticate with the unchanged or confirmed administrator subject.
7. Verify anonymous redirects, unauthorized rejection and owner access.

Rotating a Google client secret does not change `RICHTIME_ADMIN_GOOGLE_SUB`
unless the administrator itself is intentionally replaced.

## Development and production separation

Use distinct Google OAuth Web clients and separate Convex deployments for
development and production. Never reuse real production secrets in disposable
deployments or fixtures. Development callback hosts must use their exact
`CONVEX_SITE_URL` and `SITE_URL`, and production callbacks must use the
production HTTPS origin. Local `.env.local`, `.convex/` database state and OAuth
tokens are ignored and must remain untracked.

At handover, transfer ownership of:

- the Google Cloud project or approved OAuth client,
- the Convex production project,
- the production Convex environment values,
- the domain and Cloudflare account where approved,
- the database/image backup and restore procedures.

The owner should configure the values directly. Do not send secrets or
identity values to an agent or chat.

## Known limitations

- Changing the subject removes application authorization but does not by itself
  delete every existing Convex session row; protected behavior remains
  fail-closed.
- Convex Auth SPA sessions rely on browser `localStorage`; in-memory storage
  fallback cannot survive reload and is not a supported production session
  guarantee.
- Automated tests validate synthetic and anonymous behavior. Owner-confirmed
  real Google login, logout and unauthorized-account rejection are not
  reproducible in the automated suite.
- No Cloudflare deployment or production deployment is authorized in this
  phase.
- Cloudinary upload authorization and asset lifecycle primitives exist. The
  complete catalog dashboard, dashboard media UI and production deployment
  remain deferred.
- Phase 06.2 cleanup and lifecycle review is complete. The owner-confirmed
  live development smoke preserved the audit records, reached provider lookup
  404 and completed Convex deletion. Internal scheduled lifecycle actions now
  authenticate as internal actions rather than browser owner sessions.
- Early Cloudinary 404 responses remain tracked and reconcile late uploads.
  Arbitrary public-ID deletion is denied unless the asset is owned and belongs
  to the configured namespace.

## XSS and browser security prerequisites

The React UI must continue to render owner and catalog text through escaped
React text nodes. Do not introduce `dangerouslySetInnerHTML`, raw HTML parsing,
untrusted SVG insertion or `javascript:` URLs. External URLs must remain
server-validated HTTPS URLs with allowlisted hosts where a host allowlist is
the security boundary.

Before production, configure a restrictive Content Security Policy, keep inline
script use out of the application entry, disallow `unsafe-eval`, and do not
enable `unsafe-inline` for scripts unless a separately reviewed nonce or hash
model requires it. Deploy CSP as an HTTP header, not only as a meta tag, and
test Google OAuth callback, Convex realtime/API endpoints and static assets
against the final policy.

Local storage is not a secure substitute for safe rendering. Sanitizing HTML
is insufficient for the current threat model; values should be treated as
plain text unless a narrowly designed rich-text feature is explicitly
approved. CSP, escape-by-default rendering and server-side URL validation are
required production prerequisites.

## 06.3 image delivery boundary

The browser compression utility accepts only JPEG, PNG and WebP inputs, checks
size and decoded dimensions and re-encodes pixels. It is not authoritative:
the server verifies Cloudinary resource metadata, formats, bytes, dimensions,
folder, public ID, version and secure URL before attachment.

`ProductImage` accepts only HTTPS `res.cloudinary.com` original delivery URLs
for the configured cloud and rejects queries, fragments, mismatched hosts,
HTTP URLs and transformation segments. It never executes HTML or treats the
alt string as markup. Missing or invalid assets use an accessible icon fallback.

Signed upload parameters remain server-derived and short-lived. The component
does not expose API secrets, receive signed upload parameters or supply
arbitrary public IDs. A future thumbnail variant must come from a fixed
allowlist; no arbitrary Cloudinary transformation string is accepted from
product records or the browser.
