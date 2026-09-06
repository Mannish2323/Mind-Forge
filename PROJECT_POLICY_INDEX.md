# MindForge Documentation Index

MindForge is presented under the **YampleLabs** project brand. A verified legal
operator must be added before launch.

This index separates the current web scaffold, locked v1 foundation artifacts, and
remaining implementation/compliance work. Documentation and migrations are not proof
that a feature, legal control, provider, or store requirement is deployed.

## Core Repository Documents

- [`README.md`](README.md) — current implementation, setup, architecture, and roadmap
- [`ARCHITECTURE_V1.md`](ARCHITECTURE_V1.md) — locked cross-platform system boundary
- [`API_CONTRACT_V1.md`](API_CONTRACT_V1.md) — locked route-by-route API behavior
- [`DATABASE_SCHEMA_V1.md`](DATABASE_SCHEMA_V1.md) — locked tables, RLS, functions, and cutover
- [`supabase/migrations/002_cross_platform_foundation.sql`](supabase/migrations/002_cross_platform_foundation.sql) — actual forward SQL artifact
- [`supabase/tests/002_foundation_contract.sql`](supabase/tests/002_foundation_contract.sql) — post-migration schema/RLS assertions
- [`.gitignore`](.gitignore) — generated files, secrets, credentials, and local state
- [`.env.example`](.env.example) — safe configuration placeholders

## Security

- [`SECURITY.md`](SECURITY.md) — security principles, secret handling, and reporting

## Privacy and Legal

- [`PRIVACY_POLICY.md`](PRIVACY_POLICY.md) — privacy-policy template
- [`TERMS.md`](TERMS.md) — terms-and-conditions template
- [`RIGHTS.md`](RIGHTS.md) — original and third-party materials
- [`CONTACT.md`](CONTACT.md) — support and official contact channels

## Data and Platform Disclosures

- [`DATA_STRUCTURE.md`](DATA_STRUCTURE.md) — concise shared data-domain map
- [`DATA_SAFETY.md`](DATA_SAFETY.md) — Google Play Data Safety planning reference

## Payments and Consent

- [`IN_APP_PURCHASES.md`](IN_APP_PURCHASES.md) — locked web/Android verification and entitlement rules
- [`CONSENT_FLOW.md`](CONSENT_FLOW.md) — locked Terms/Privacy version gate and status

## Implementation Boundary

The repository contains a Next.js web application with unversioned prototype handlers,
an initial migration, and locked v1 contract/migration artifacts. The following remain
unimplemented until matching handlers, interfaces, deployed migrations, providers,
workers, and tests exist:

- Android application and Google Play Billing integration
- `/api/v1/...` endpoint handler family
- Policy-version acceptance UI and API enforcement
- Provider-backed cross-platform entitlement processing
- Feedback API
- In-app and external-web account deletion
- `deletion_requests` processing and verified retention behavior

## Production Checklist

### Repository and Architecture

- [ ] Confirm README routes and source structure match the release branch
- [x] Decide and document the public API versioning strategy
- [x] Lock web and Android to one authenticated identity/data/entitlement source
- [x] Define every requested table in a forward migration artifact
- [ ] Review and apply the migration to a test Supabase project
- [ ] Run lint, build, database, integration, and end-to-end checks
- [ ] Configure backups, monitoring, safe logging, and incident response

### Security

- [ ] Confirm production HTTPS/TLS
- [ ] Store all secrets outside source control
- [ ] Verify `.env.example` contains placeholders only
- [ ] Confirm service-role, AI, payment, and webhook secrets never reach clients
- [ ] Review authentication and authorization for every protected route
- [ ] Enable and test Row Level Security for all user-owned records
- [ ] Protect administrative operations with additional authorization
- [ ] Validate input and return safe errors
- [ ] Configure rate limits and abuse controls
- [ ] Verify payment and webhook signatures server-side
- [ ] Review dependency and third-party SDK security

### Privacy, Consent, and Deletion

- [ ] Replace all policy placeholders with verified information and effective dates
- [ ] Obtain appropriate legal review for Privacy Policy and Terms
- [ ] Verify the right to use any trademark registration symbol before adding one
- [ ] Inventory collected, shared, retained, and deleted data
- [ ] Document AI-provider data handling and retention
- [ ] Implement server-side policy-version acceptance records
- [ ] Implement and test in-app account deletion
- [ ] Provide and test any required external-web deletion route
- [ ] Verify deletion behavior across the database, storage, logs, and providers
- [ ] Publish the Privacy Policy at a stable HTTPS URL

### Payments and Entitlements

- [ ] Review the web payment flow and pricing configuration
- [ ] Implement Google Play Billing where required for Android digital purchases
- [ ] Verify purchases and subscriptions on the backend
- [x] Define the central entitlement model before cross-platform premium access
- [ ] Implement and deploy provider-to-entitlement processing
- [ ] Test renewals, cancellations, expiry, refunds, retries, and webhook replay safety

### Store and Release Accuracy

- [ ] Reconcile Google Play Data Safety answers with the shipped app and SDKs
- [ ] Review permissions, analytics, crash reporting, notifications, and AI services
- [ ] Confirm age requirements and audience declarations
- [ ] Confirm contact and support channels are operational
- [ ] Maintain a third-party license and attribution inventory
- [ ] Make an explicit software-licensing decision before distribution

## Contact

**YampleLabs**

Email: [Yamplelabs@gmail.com](mailto:Yamplelabs@gmail.com)

- Instagram: `Mannish_2323`
- GitHub: `Mannish2323`
- Facebook: `Mannish2323`

Founder / developer identity: **Mannish_2323**
