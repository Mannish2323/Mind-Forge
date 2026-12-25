# Rebuild evidence — Phase P1 candidate
Base: 38319cc16034602df9728006c0f046eef2ebee41 on Mannish2323/Mind-Forge.
Four initial v1 endpoints plus the due queue:
- GET /api/v1/jlpt/levels
- GET /api/v1/policies/current
- GET /api/v1/policies/status
- POST /api/v1/review/submissions
- GET /api/v1/review/due

Shared validators reject unknown mutation fields, unsupported content type, invalid UUIDs and body >64KiB. Caller identity derived from verified Supabase user, not supplied userId; cookie POST requires same origin; Android bearer auth supported at the source layer. Release requires actual web and Android authentication QA. Public current policy metadata is filtered; inactive draft policies not considered accepted. New protected route code fails closed if Redis REST or Supabase configuration is missing. No Redis server is provisioned; test mock verifies command shape and failures. Set RATE_LIMIT_STORE_URL/TOKEN and RATE_LIMIT_NAMESPACE in staging only after authorization; REST implementation is compatible with a Redis HTTP JSON command interface, such as documented Upstash REST. Do not use any existing app's credentials by assumption.

Review mutation calls existing migration 002's server-only atomic function. Read model migration 20261225055723 adds a read-only service_role-only due-card function with scoped filtering and stable cursor; inactive cards are excluded and total is before pagination. No hosted DB has been changed.

## Dependencies and verification
Commands: npm ci; npm run test:v1; npx tsc --noEmit --incremental false; npx eslint src/lib/api/v1 src/app/api/v1; npm run build.
PGlite is pinned as a dev dependency. The suite compiles independently, then runs six groups including real migrations in disposable PostgreSQL/WASM with minimal synthetic Supabase auth and storage schema substitutes. Supabase network/Auth service, API gateway, production RLS integration, Redis connectivity, real policy approvals and physical device behavior remain unverified. No production learner records or credentials used. Local auth cookie/token verification is tested through injected identity adapters, not a real token/session. Synthetic policy activation occurs only inside temporary database.

## Remaining
Full /api/v1 surface, consent UI/acceptance, content seeding, migration/cutover, production-grade DTO alignment, session/due-to-answer user experience, listening/speaking, native Android, and provider integrations remain incomplete. No UI changes in this slice; do not treat old placeholders as working. Next gate: catalog/item/session/history plus secure policy acceptance, then mobile-friendly daily path and real audio. Current repository legacy middleware uses deprecated convention; source-preserving migration to proxy and live auth tests are separate follow-up.

## Final executed results (2026-12-25)
- npm ci succeeded; Node 24.24.0, Next.js 16.3.4.
- npm run test:v1: six groups passed, zero failed. Actual PGlite fixture includes all three SQL migrations; one word review gives 7 XP, replay returns same event, conflicting payload rejected, second user isolated, unauthorized ledger/RPC access denied, service role succeeds. Due sort/pagination/filter tested with two active records and one retired record; wrong-scope cursor rejected.
- TypeScript no-emit and focused ESLint: passed.
- npm run build: passed, five v1 endpoints present in build route manifest; legacy middleware deprecation warning (already present).
- Actual Next production server local HTTP smoke: all five endpoints return structured 503 SERVICE_UNAVAILABLE without credentials, rather than pretending to succeed. No credentials or provider calls.
- Git diff check clean. No GitHub push, hosted migrations, deployments or live API calls. Vercel repo-ID query returned no linked project in the visible scope; other scopes/automatic preview behavior not established.
