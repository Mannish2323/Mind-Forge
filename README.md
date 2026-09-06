# MindForge

### Learn Japanese. The Fun Way! 🇯🇵

MindForge is a Japanese-learning platform for structured lessons, vocabulary, kanji,
grammar, JLPT preparation, spaced repetition, AI-assisted learning, gamification,
and progress tracking.

MindForge is presented under the **YampleLabs** project brand. A verified legal
operator must be added before launch.

> **Development status:** This repository contains an active Next.js web scaffold
> plus a locked v1 architecture, API contract, and forward PostgreSQL/RLS migration.
> The `/api/v1` handlers, Android client, consent UI/enforcement, provider adapters,
> and deletion worker are not yet implemented or claimed as production features.

## What Exists Today

The current repository includes:

- A Next.js 16 App Router application under `src/app`
- Login, signup, password recovery, and protected-page scaffolding
- Supabase browser, server, and admin client helpers
- Learning progress, review, and lesson-completion route handlers
- An SM-2-style spaced-repetition module
- AI tutor, explanation, and speaking route handlers with a provider abstraction
- Razorpay order, verification, and webhook route handlers
- XP, streak, achievement, leaderboard, and analytics route handlers
- A prototype PostgreSQL migration plus a coordinated v1 foundation migration
- Locked architecture, route-by-route API, schema, RLS, consent, and entitlement contracts
- Reusable UI, dashboard, learning, authentication, and gamification components

These files still require environment configuration, integration testing, production
hardening, and policy review before launch.

## Locked Foundation and Remaining Implementation

The architecture is locked in [`ARCHITECTURE_V1.md`](ARCHITECTURE_V1.md), every v1
route is specified in [`API_CONTRACT_V1.md`](API_CONTRACT_V1.md), and the target
database is defined in [`DATABASE_SCHEMA_V1.md`](DATABASE_SCHEMA_V1.md).

The following implementation work remains:

- An Android application using the same account and learning backend
- Implement the locked endpoints under `/api/v1/...`
- Apply and test the v1 migration with its server release
- Build server-enforced Terms and Privacy Policy version acceptance
- A complete in-app and external-web account deletion flow
- Backend verification of Google Play purchases
- Cross-platform premium entitlement synchronization
- Final privacy, data-safety, retention, age, payment, and store-compliance controls

The documents in this repository describe the intended direction. They must be kept
in sync with the code and the actual production services.

## Architecture

### Current web scaffold

```text
Browser
   │
   ▼
Next.js Web App (React + TypeScript + Tailwind CSS)
   │
   ▼
Next.js Route Handlers
   │
   ├── Supabase Auth + PostgreSQL
   ├── AI provider abstraction
   └── Razorpay
```

### Locked cross-platform architecture

```text
Web App ───────────────┐
                      ├── Shared, versioned API ── Supabase/PostgreSQL
Android App (planned) ┘                 │
                                       ├── AI providers
                                       └── Payment providers
```

Supported clients use one authenticated backend and one source of truth for learning
progress and entitlements. The contract is locked, but this repository does not yet
contain an Android client and its implemented handlers are not yet grouped below
`/api/v1`.

## Technology Stack

- Next.js 16.3.4 and React 19
- TypeScript 5
- Tailwind CSS 4
- Framer Motion
- Supabase Auth, PostgreSQL, and Row Level Security
- Zod validation
- Razorpay for the current web-payment scaffold
- An environment-selected AI provider

## Getting Started

Install dependencies:

```bash
npm install
```

Create a local environment file.

macOS/Linux:

```bash
cp .env.example .env.local
```

PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Replace every placeholder required by the feature you are testing. Never commit
`.env.local` or real credentials.

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Other available commands:

```bash
npm run lint
npm run build
npm start
```

## Environment Variables

The tracked [`.env.example`](.env.example) includes current scaffold variables and
the server-only values required by the locked Google Play, encryption, audit, and
durable rate-limit design. Policy versions intentionally live in PostgreSQL rather
than environment variables.

Only variables prefixed with `NEXT_PUBLIC_` may be exposed to browser code. Keep the
Supabase service-role key, AI key, Razorpay/Google credentials, purchase-token
encryption key, audit HMAC key, and webhook secrets server-only.

## Current API Routes

The implemented route paths are currently unversioned:

```text
/api/auth/callback
/api/user/profile

/api/learning/progress
/api/learning/complete
/api/learning/review

/api/ai/tutor
/api/ai/explain
/api/ai/speaking

/api/gamification/xp
/api/gamification/streak
/api/gamification/achievements
/api/gamification/leaderboard

/api/payment/create-order
/api/payment/verify
/api/payment/webhook

/api/analytics/event
```

The exact future `/api/v1/...` methods, validation, database actions, responses, and
errors are now locked in [`API_CONTRACT_V1.md`](API_CONTRACT_V1.md). Do not configure
a client to use them until matching handlers exist and the coordinated migration has
passed its integration tests.

## Project Structure

```text
src/
├── app/
│   ├── (auth)/           # Login, signup, forgot password
│   ├── (protected)/      # Dashboard, learning, review, profile, pricing
│   └── api/
│       ├── auth/         # OAuth callback
│       ├── user/         # Profile
│       ├── learning/     # Progress, completion, review
│       ├── ai/           # Tutor, explanation, speaking
│       ├── payment/      # Create order, verify, webhook
│       ├── gamification/ # XP, streak, achievements, leaderboard
│       └── analytics/    # Event tracking
├── components/
│   ├── ui/
│   ├── auth/
│   ├── dashboard/
│   ├── learning/
│   ├── gamification/
│   └── layout/
├── lib/
│   ├── supabase/
│   ├── srs/
│   ├── razorpay/
│   ├── ai/
│   └── api/
└── middleware.ts

public/
├── animations/
└── sounds/

supabase/
└── migrations/
    ├── 001_initial_schema.sql
    └── 002_cross_platform_foundation.sql
```

## Database Status

Migration `001` is the prototype baseline. Migration `002` defines the locked v1
target, including:

- Profiles and preferences
- Vocabulary, kanji, grammar, and sentence master content plus JLPT references
- Atomic, idempotent user progress, review history, and learning sessions
- XP transactions, streaks, and achievements
- Provider-neutral plans, subscriptions, payments, event deduplication, and entitlements
- Normalized AI conversations/messages and per-feature usage
- Policy versions/consents, feedback, deletion requests, and API idempotency
- Explicit read-only RLS for clients and service-only authoritative mutations

Migration `002` is a coordinated cutover and has not been proven deployed merely
because it is checked in. See [`DATABASE_SCHEMA_V1.md`](DATABASE_SCHEMA_V1.md) before
applying it.

## Security and Payments

- Authenticate and authorize protected requests on the server.
- Validate request data and ownership before database changes.
- Keep provider and service-role credentials out of client bundles.
- Apply Row Level Security to user-owned Supabase data.
- Verify Razorpay webhook signatures and purchase details server-side.
- Do not grant premium access from a client-side success message.
- Add appropriate rate limits, safe errors, monitoring, backups, and deletion jobs
  before production use.

See [`SECURITY.md`](SECURITY.md) and
[`IN_APP_PURCHASES.md`](IN_APP_PURCHASES.md) for the implementation checklist.

## Documentation

- [`PROJECT_POLICY_INDEX.md`](PROJECT_POLICY_INDEX.md) — documentation map and launch checklist
- [`ARCHITECTURE_V1.md`](ARCHITECTURE_V1.md) — locked system boundaries and invariants
- [`API_CONTRACT_V1.md`](API_CONTRACT_V1.md) — route-by-route v1 contract
- [`DATABASE_SCHEMA_V1.md`](DATABASE_SCHEMA_V1.md) — locked schema, RLS, functions, and cutover
- [`supabase/tests/002_foundation_contract.sql`](supabase/tests/002_foundation_contract.sql) — post-migration schema/RLS assertions
- [`SECURITY.md`](SECURITY.md) — security policy and reporting
- [`PRIVACY_POLICY.md`](PRIVACY_POLICY.md) — privacy-policy template
- [`TERMS.md`](TERMS.md) — terms-and-conditions template
- [`DATA_STRUCTURE.md`](DATA_STRUCTURE.md) — concise shared data map
- [`DATA_SAFETY.md`](DATA_SAFETY.md) — Google Play data-safety planning
- [`IN_APP_PURCHASES.md`](IN_APP_PURCHASES.md) — web and Android purchase architecture
- [`CONSENT_FLOW.md`](CONSENT_FLOW.md) — locked policy-version flow and implementation status
- [`RIGHTS.md`](RIGHTS.md) — rights and third-party materials
- [`CONTACT.md`](CONTACT.md) — official contact channels

## Animation Assets

Static UI animations belong in `public/animations/`. The frontend should control
state-based assets such as idle, email, password, and success animations without an
API request unless content is generated dynamically.

## Account Deletion and Data Safety

Account deletion and policy consent now have locked schemas and API contracts but are
not yet implemented end-to-end. A public release must not claim those controls are
available until the migration, handlers, UI, workers, and tests are deployed.

The final Google Play Data Safety declaration must reflect the shipped Android app,
backend, providers, permissions, and third-party SDKs—not this planning document alone.

## Contact

**YampleLabs**

Email: [Yamplelabs@gmail.com](mailto:Yamplelabs@gmail.com)

- Instagram: `Mannish_2323`
- GitHub: `Mannish2323`
- Facebook: `Mannish2323`

Founder / developer identity: **Mannish_2323**

## Rights and Legal Review

MindForge source code, branding, learning content, artwork, documentation, and other
materials may include both original and third-party work. See [`RIGHTS.md`](RIGHTS.md)
and retain the notices and licenses that apply to third-party materials.

This repository currently has no `LICENSE` file. Do not infer a software license from
this README. Trademark status, privacy terms, retention, age requirements, payment
rules, and platform disclosures require review using verified business and legal
information before public launch.

---

**MindForge — Learn Japanese. The Fun Way! 🇯🇵**
