# MindForge Database Schema v1

- Status: **Locked migration artifact; not evidence of deployment**
- Migration: [`supabase/migrations/002_cross_platform_foundation.sql`](supabase/migrations/002_cross_platform_foundation.sql)
- Prerequisite: [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql)
- Post-migration checks: [`supabase/tests/002_foundation_contract.sql`](supabase/tests/002_foundation_contract.sql)

This document describes the PostgreSQL model shared by the web and Android clients. Migration `002` is forward-only and must be released with a compatible `/api/v1` server because it removes unsafe client writes, renames `user_progress`, and changes subscriptions from one-row-per-user to provider-aware history.

## 1. Naming and type rules

- Tables and columns use `snake_case`; the API maps them to `camelCase`.
- Identity and row IDs use UUID.
- `auth.users.id` is referenced by `profiles.id`; all user domains ultimately reference that profile UUID.
- Public leaderboard identity uses `profiles.public_id`, never the auth UUID.
- Instants use `timestamptz`; calendar dates use `date`; user-local day boundaries use the profile IANA timezone.
- Currency uses an ISO 4217 code and integer minor units. Legacy whole-unit `price`/`amount` columns remain only for cutover compatibility.
- Flexible metadata is JSONB constrained to an object. Core state never exists only inside metadata.
- User/device retries use UUID idempotency keys.

## 2. Required domain tables

All 25 requested tables are physical PostgreSQL tables after migration `002`.

### Identity and settings

| Table | Ownership and purpose | Key invariants |
|---|---|---|
| `profiles` | One private application profile per `auth.users` row | PK/FK `id`; unique `public_id` and `username`; private `avatar_path`; IANA `timezone`; optimistic `revision` |
| `user_preferences` | Cross-platform settings | PK/FK `user_id`; daily goal bounds; theme; reminders; sound; leaderboard opt-in; optimistic `revision` |

The Auth insert trigger creates the profile, preferences, and streak row together. It generates a collision-resistant default username and does not trust signup metadata for a unique username.

### Master learning content

| Table | Canonical content | Important fields |
|---|---|---|
| `vocab_master` | Vocabulary | word, reading, meaning, part of speech, example, level/topic, audio, active/order |
| `kanji_master` | Kanji | character, readings, meaning, strokes, radical, level/topic, active/order |
| `grammar_master` | Grammar | pattern, meaning, explanation, examples, level/topic, active/order |
| `sentences_master` | Example/practice sentences | sentence, reading, translation, explanation, grammar points, level/topic, audio, active/order |

Clients can read active content but cannot write master rows. `topic_id` is nullable so content ingestion can be staged before topic classification.

### Learning state

| Table | Role | Key invariants |
|---|---|---|
| `user_learning_progress` | Current scheduling projection per user/content item | Unique `(user_id, content_type, content_id)`; SM-2 state, mastery, counters, `algorithm_version`, revision |
| `review_history` | Immutable review ledger | Unique non-null `(user_id, client_event_id)`; result, response time, XP, before/after state, replay snapshot |
| `learning_sessions` | Study session aggregate | Unique `(user_id, client_session_id)` and completion event; platform, topic, counters, open/completed/abandoned state |

`content_id` is polymorphic, so a normal foreign key cannot point at four master tables. A database trigger accepts only v1 content types and verifies the referenced row exists. The atomic review function additionally requires content to be active.

### JLPT reference model

| Table | Role | Key invariants |
|---|---|---|
| `jlpt_levels` | N5 through N1 canonical reference | Unique enum code and sort position; seeded in learning order |
| `jlpt_topics` | Ordered topics within a level | FK level; unique `(level_id, slug)`; active flag |

### Gamification

| Table | Role | Write authority |
|---|---|---|
| `xp_transactions` | Append-only XP ledger | Server functions/jobs only; client event uniqueness prevents double awards |
| `streaks` | Current/longest streak projection | Atomic review/session domain logic only |
| `achievements` | Server-managed achievement definitions | Content/admin pipeline only |
| `user_achievements` | Immutable user unlocks | Server evaluator only |

XP totals and levels are derived from the ledger. No client may set a total, streak, or achievement directly.

### AI

| Table | Role | Key invariants |
|---|---|---|
| `ai_conversations` | User-owned conversation metadata | User ownership, optional create idempotency, archive/activity fields |
| `ai_messages` | Ordered normalized message history | FK conversation with cascade delete; role constraint; per-conversation client event uniqueness |
| `ai_usage` | Daily per-feature usage projection | Unique `(user_id, date, feature)`; non-negative request/token counters |

The old `ai_conversations.messages` JSONB column remains temporarily and is marked deprecated; v1 writes only normalized `ai_messages`. It can be removed in a later migration after legacy data is backfilled and verified.

### Commerce and access

| Table | Role | Key invariants |
|---|---|---|
| `plans` | Server price/product catalog | Unique plan `code`; minor-unit web price; optional Play product; explicit entitlement grant flag/key; per-feature limits |
| `subscriptions` | Provider-neutral verified subscription history | Provider IDs/token hash unique when present; encrypted Play token is server-only; many historical/provider rows per user |
| `payments` | Accounting/payment state | Nullable user for post-deletion retention; provider payment/order IDs unique; immutable minor-unit amount |
| `entitlements` | Effective feature-access projection | Exactly one `(user_id, entitlement_key)` row; active/expired/revoked; verified source and expiry |

The only v1 feature key is `premium`. `subscriptions` and `payments` describe provider state; feature checks read `entitlements`. The service-only recompute function selects a verified active source and updates the projection under a per-user advisory lock.

### Consent, feedback, and deletion

| Table | Role | Key invariants |
|---|---|---|
| `policy_consents` | Immutable evidence of one accepted document version | Unique `(user_id, policy_version_id)`; server time; platform; exact document digest |
| `feedback` | User feedback/support intake | Category/length constraints; one row per user idempotency key; private internal notes |
| `deletion_requests` | Account-deletion workflow | Only one pending/processing request per user; grace/cancellation timestamps; immutable idempotency key |

## 3. Supporting integrity tables

These are necessary infrastructure, not extra product domains:

| Table | Why it exists |
|---|---|
| `policy_versions` | Canonical Terms/Privacy version, digest, publication/effective dates, and active flag |
| `payment_events` | Raw-provider event deduplication, processing state, retries, and audit digest |
| `api_idempotency_keys` | Durable retry replay and request-digest conflict detection across server instances |

The legacy `analytics_events` table remains but becomes read-only to user roles; analytics ingestion must be server-controlled and schema-limited.

## 4. Stored functions

| Function | Caller | Transactional responsibility |
|---|---|---|
| `handle_new_user()` | Auth trigger only | Create profile, preferences, and streak defaults |
| `submit_learning_review(...)` | `service_role` only | Validate content; serialize retry; update scheduling; append review and XP; update session/streak; return replayable result |
| `complete_learning_session(...)` | `service_role` only | Lock and idempotently close one owned session using server-derived counters |
| `reserve_ai_usage(...)` | `service_role` only | Atomically reserve a daily per-feature quota unit |
| `increment_ai_usage(...)` | `service_role` compatibility only | Secure replacement for the unsafe prototype function |
| `has_current_policy_consents(...)` | `service_role` only | Require active matching Terms and Privacy digests |
| `accept_current_policies(...)` | `service_role` only | Insert both current consent rows in one transaction |
| `recompute_premium_entitlement(...)` | `service_role` only | Serialize and project verified provider subscription state |
| `get_weekly_leaderboard(...)` | `service_role` only | Rank opted-in users and return public IDs, never auth IDs |

All functions that accept a user UUID are inaccessible to `anon`, `authenticated`, and `PUBLIC`; the API derives the UUID from verified authentication. The Auth trigger is the sole `SECURITY DEFINER` function and pins an empty search path with fully qualified object references.

## 5. RLS and grant matrix

RLS is enabled on every application table. Privileges and policies are deliberately separate.

| Data class | `anon` | `authenticated` | `service_role` |
|---|---|---|---|
| Active JLPT levels, plans, policy versions | Select active rows | Select active rows | Full |
| Active topics/content/achievement definitions | No direct access | Select active rows | Full |
| Own profile/preferences/progress/history/session/XP/streak/AI rows | No | Select own rows only | Full after API authorization |
| Own safe subscription/payment/entitlement columns | No | Column-limited select + own-row policy | Full |
| Own consent/feedback/deletion safe columns | No | Column-limited select + own-row policy | Full |
| Payment events and API idempotency records | No | No | Full |
| Any application-table insert/update/delete | No | No | Authorized server/domain function only |

There are no v1 `FOR ALL` policies. The migration revokes inherited/default client grants before adding explicit reads. RLS does not expose sensitive subscription tokens, internal feedback/deletion notes, event payloads, or idempotency response bodies.

## 6. Storage policies

| Bucket | Settings | RLS behavior |
|---|---|---|
| `avatars` | Private; 5 MiB; JPEG/PNG/WebP | Authenticated user can read/write/delete only keys whose first folder is their auth UUID |
| `learning-audio` | Public read; 20 MiB; approved audio MIME types | Anonymous/authenticated read; no client write policy |

Profile rows store `avatar_path`; the API creates short-lived signed URLs. Public leaderboard responses sign only opted-in users' avatars.

## 7. Consent publication procedure

Migration `002` seeds `1.0-draft` Terms and Privacy rows with SHA-256 digests and `is_active = false`. Drafts never satisfy or trigger acceptance.

Before production:

1. complete legal review and freeze the exact documents;
2. compute each final file digest;
3. insert a new semantic version with publication/effective timestamps;
4. in one transaction deactivate the old version and activate exactly one row per policy type;
5. verify `/api/v1/policies/current`, status, acceptance, and the 428 gate.

The partial unique index prevents two active versions of the same policy type.

## 8. Payment deletion and retention rule

Deleting `auth.users` cascades through the profile into product data, subscriptions, and entitlements. Payment rows use `ON DELETE SET NULL` for user/subscription links so legally required accounting evidence can remain without an active application identity. Before deletion, the worker stores an HMAC-based `subject_reference_hash` if approved retention requires later reconciliation. Provider event payload retention must be minimized and access remains service-only.

The exact retention periods remain governed by the approved Privacy Policy and applicable law; draft policy text must not be activated as a production rule.

## 9. Migration cutover and verification

`002` is intentionally not backward-compatible with prototype writes:

- `user_progress` becomes `user_learning_progress`;
- authenticated users lose all direct ledger/data mutations;
- `subscriptions.user_id` is no longer unique;
- AI usage uniqueness includes `feature`;
- leaderboard output uses `public_id`;
- the old AI counter is service-only.

Required cutover sequence:

1. take a database backup and rehearse on a copy;
2. scan existing polymorphic content IDs and invalid timezone/count values;
3. deploy migration and compatible `/api/v1` code together;
4. run schema/RLS tests as `anon`, user A, user B, and `service_role`;
5. submit the same review concurrently and confirm one history/XP write;
6. replay Razorpay and Play events and confirm one `payment_events` row/effective entitlement;
7. test expired/revoked Premium from both web and Android tokens;
8. activate policies only after final document review;
9. switch clients, observe, then retire unversioned handlers.

Do not edit an applied migration. Corrections must be a new numbered forward migration.
