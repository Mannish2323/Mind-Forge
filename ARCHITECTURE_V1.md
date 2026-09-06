# MindForge Architecture v1

- Status: **Locked for implementation**
- Contract date: 2026-09-06
- Applies to: web, Android, API, PostgreSQL, Storage, AI, payments, and entitlements

This document is the normative technical boundary for MindForge v1. UI work may begin only after the migration and the `/api/v1` implementation pass are ready together. A change to a locked rule requires an architecture decision record and a compatible migration or a new API major version.

## 1. System boundary

```text
                         MindForge user
                              |
                 +------------+------------+
                 |                         |
          Next.js web app             Android app
          cookie session              bearer token
                 |                         |
                 +------------+------------+
                              |
                      /api/v1/* contract
                     Next.js Route Handlers
                              |
            +-----------------+------------------+
            |                 |                  |
       Supabase Auth      PostgreSQL/RLS    Supabase Storage
            |                 |
            |          one auth.users.id
            |                 |
            +------- shared progress, history,
                    XP, AI usage, and entitlement
                              |
                 +------------+------------+
                 |                         |
          server-side AI              payment adapters
                                    Razorpay | Google Play
```

### Locked components

| Concern | v1 decision |
|---|---|
| Web | Next.js App Router |
| Android | Native client consuming the same `/api/v1` contract |
| API | Next.js Route Handlers under `src/app/api/v1`; Node.js runtime for protected/provider routes |
| Authentication | Supabase Auth is the identity authority |
| Database | Supabase PostgreSQL; migration-owned schema and Row Level Security |
| Storage | Supabase Storage; private user media and separately governed public learning assets |
| AI | Provider calls only from the server; no provider secret in either client |
| Web payments | Razorpay order plus webhook verification |
| Android payments | Google Play Billing plus backend verification and notifications |
| Premium | One provider-neutral `entitlements` projection |
| Time | `timestamptz` in UTC on the wire; IANA timezone only for user-facing day boundaries |
| Money | Integer minor units plus ISO 4217 currency code; never floating point |

## 2. Source-of-truth rules

1. `auth.users.id` is the single identity key for web and Android. Clients may never submit a trusted `userId`; the API derives it from the verified session or access token.
2. Supabase Auth endpoints/SDK own signup, email verification, login, refresh, password recovery, and OAuth. MindForge does not proxy passwords through its application API.
3. PostgreSQL is authoritative for learning progress, review history, XP, streaks, AI usage, policy acceptance, payment records, and entitlements.
4. `entitlements` is authoritative for feature access. A client callback, `subscriptions.status`, or local Play/Razorpay state is never enough to grant Premium.
5. Provider webhooks and verification jobs are inputs. They are deduplicated in `payment_events`, verified, then projected transactionally into payments, subscriptions, and entitlements.
6. Master learning data is server-managed. User clients receive it through `/api/v1` and cannot write it.
7. API response fields use `camelCase`; SQL identifiers use `snake_case`.

## 3. Authentication and session model

### Web

- The browser uses Supabase SSR cookie sessions.
- A server client refreshes expired sessions through `src/proxy.ts` for navigation continuity.
- Every protected Route Handler independently verifies the user. Proxy redirects are convenience, not authorization.

### Android

- The Android client authenticates with Supabase and sends `Authorization: Bearer <access-token>` to `/api/v1`.
- The API validates the token with Supabase and derives the same UUID used by the web app.
- Refresh tokens stay in platform-secure storage and are sent only to Supabase Auth, never to general MindForge routes.

### Required identity state

Protected product routes require:

1. a valid Supabase session/access token;
2. a non-null email confirmation timestamp;
3. all currently required Terms and Privacy versions accepted.

The policy gate does not apply to session discovery, sign-out, current policy retrieval, policy status/acceptance, payment-provider webhooks, or account-deletion status/actions. Exact exemptions live in [API_CONTRACT_V1.md](API_CONTRACT_V1.md).

## 4. Consent state machine

```text
signup -> email verification -> authenticated session
       -> GET /api/v1/policies/status
          | current
          +------------------------------> dashboard
          | acceptanceRequired
          v
       show exact Terms + Privacy versions
          | explicit accept
          v
       POST /api/v1/policies/accept
          | atomic consent records
          v
       dashboard
```

- `policy_versions` in PostgreSQL is the canonical version source. Environment variables must not decide legal state.
- Terms and Privacy are accepted together in one transaction, but stored as separate immutable consent rows.
- Draft documents are seeded inactive. The gate becomes enforceable only when approved versions are published and marked active.
- A newly required version causes protected APIs to return `428 POLICY_ACCEPTANCE_REQUIRED` with only safe version metadata and policy URLs.
- Consent rows are append-only. Corrections are new records; no client can update or delete history.

## 5. API boundary

- All product routes are namespaced `/api/v1/*`.
- Route Handlers are public Internet endpoints and validate authentication, content type, body size, schema, authorization, policy state, rate limits, and idempotency as applicable.
- The server owns database mutations. The Supabase service-role key is server-only and used only after request authorization or provider verification.
- RLS is defense in depth, not a substitute for API authorization.
- Route Handlers do not call internal Route Handlers over HTTP. Shared domain functions call PostgreSQL or providers directly.
- v1 changes are additive. Removing/renaming a field, changing its meaning/type, or changing an error contract requires `/api/v2`.

The exact routes, schemas, envelopes, and errors are locked in [API_CONTRACT_V1.md](API_CONTRACT_V1.md).

## 6. Database boundary

The target schema and forward migration are defined by:

- [DATABASE_SCHEMA_V1.md](DATABASE_SCHEMA_V1.md)
- [`supabase/migrations/002_cross_platform_foundation.sql`](supabase/migrations/002_cross_platform_foundation.sql)

Database invariants:

- server-generated UUID primary keys;
- foreign keys and check constraints for structural validity;
- unique client event IDs for retry-safe learning writes;
- append-only ledgers for reviews, XP, AI use, policy consent, payments, and provider events;
- explicit per-operation RLS policies; no broad `FOR ALL` policies;
- financial, entitlement, XP, streak, review, and AI-usage writes are server-only;
- all `SECURITY DEFINER` functions pin an empty `search_path`, fully qualify objects, and have execution revoked from `PUBLIC`, `anon`, and `authenticated`;
- review scheduling, review history, XP, session counters, and streak updates commit in one database transaction.

## 7. Unified entitlement model

```text
Razorpay verified event ----+
                            +--> normalized subscription/payment
Google Play verification ---+               |
                                            v
                                      entitlements
                                            |
                                web and Android feature checks
```

### Grant rules

- Web: create a server-side Razorpay order using the database plan price. Verify the checkout signature using the stored order ID. Finalize access from a verified, deduplicated webhook or explicit provider reconciliation.
- Android: send the purchase token and product ID to the backend. The backend queries the Google Play Developer API, checks package/product/account binding and purchase state, acknowledges only eligible purchases, stores the verified result, and projects the entitlement.
- Real-time developer notifications are a signal to re-query Google Play; their payload alone is not entitlement proof.
- Refunds, revocations, expiry, chargebacks, cancellation-at-period-end, grace periods, and account holds update the provider-neutral projection.
- At most one effective row exists per `(user_id, entitlement_key)`. Overlapping sources resolve to the furthest valid expiry; a lifetime grant has no expiry.
- Clients may read their entitlement summary but cannot write any payment, subscription, provider event, or entitlement row.

The v1 feature key is `premium`. More feature keys may be added without changing the identity/payment model.

## 8. Learning and gamification consistency

- A review submission carries a UUID `clientEventId`. Repeating it returns the first committed result and never awards XP twice.
- Content type and ID must resolve to an active master record.
- The server/database calculates scheduling and XP; clients only report the answer result and measured response time.
- Review progress, immutable history, XP ledger, learning-session counters, and streak are updated atomically.
- Streak day boundaries use the profile's validated IANA timezone.
- Leaderboards contain opted-in public profile IDs only. Auth UUIDs, emails, and private avatar paths never appear.

## 9. AI boundary

- AI prompts are schema-validated and size-limited before provider calls.
- Entitlement and daily quota are checked/reserved server-side before a request is sent.
- Usage is an append-safe daily, per-feature counter; users cannot increment or reset it directly.
- Provider credentials, raw safety diagnostics, and internal prompts are never returned.
- Conversation persistence is explicit: `ai_conversations` stores metadata and `ai_messages` stores ordered messages. Requests marked `saveConversation: false` are not persisted beyond operational logging.
- Speaking audio is not part of the locked v1 persistence model. A later decision must define consent, formats, retention, deletion, and provider handling before an upload bucket or endpoint is enabled.

## 10. Storage boundary

| Bucket | Visibility | Key format | Write authority |
|---|---|---|---|
| `avatars` | private | `{auth_user_id}/{uuid}.{ext}` | authenticated owner path or authorized API |
| `learning-audio` | public read | server-defined content key | service role/content pipeline only |

- Avatar database fields store an object path, not a permanently public URL.
- Private avatar URLs are short-lived signed URLs. The leaderboard API signs only opted-in avatars.
- MIME type, extension, and size are enforced at the bucket and API layers.
- Database rows must not be created by directly editing `storage.objects` metadata.

## 11. Operational security

- Secrets are separated into public client values and server-only values. `SUPABASE_SERVICE_ROLE_KEY`, AI keys, Razorpay secrets, Google Play service credentials, and webhook secrets never use a `NEXT_PUBLIC_` prefix.
- Webhooks verify signatures against the raw request body before JSON parsing.
- Razorpay events are deduplicated by `x-razorpay-event-id`; Google Play notifications and purchase tokens have unique provider keys.
- Logs use a generated request ID and redact authorization headers, cookies, payment tokens, raw AI prompts, and secrets.
- Rate limits are shared/durable in production; process-memory limiting is not accepted for a horizontally scaled deployment.
- Provider calls use bounded timeouts, retry only safe/idempotent operations, and return stable API errors.

## 12. Deployment and cutover

The existing unversioned routes and migration `001` are a prototype baseline. Migration `002` intentionally renames `user_progress`, removes unsafe write policies, and changes subscription uniqueness. Therefore:

1. do not apply migration `002` to a shared/production project before the v1 server implementation is ready;
2. deploy database migration and compatible `/api/v1` server in one maintenance/cutover window;
3. keep current clients blocked from writes during the cutover;
4. run RLS, idempotency, payment webhook, consent-gate, and cross-client integration tests;
5. switch the web client to `/api/v1`;
6. release Android only after the same contract is deployed;
7. remove legacy unversioned handlers after an observed compatibility window.

Migration files are source artifacts; their presence does not prove deployment to any Supabase project.

## 13. Explicitly deferred

- UI and animation implementation;
- speaking-audio storage;
- offline conflict resolution beyond idempotent retry and revision conflicts;
- social/friend graphs;
- family plans, gifting, coupons, and regional pricing;
- a second public API major version.

These items may build on v1 but must not weaken its identity, consent, RLS, ledger, or entitlement invariants.
