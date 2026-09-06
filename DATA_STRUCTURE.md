# MindForge Data Structure

This is the short repository-level data map. The locked v1 details, constraints, RLS matrix, functions, storage rules, and cutover procedure are in [DATABASE_SCHEMA_V1.md](DATABASE_SCHEMA_V1.md). The exact SQL artifact is [`supabase/migrations/002_cross_platform_foundation.sql`](supabase/migrations/002_cross_platform_foundation.sql).

## Status vocabulary

- **Prototype baseline:** migration [`001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) and existing unversioned handlers.
- **Locked v1 artifact:** architecture/contract and migration are present in the repository but may not yet be deployed.
- **Implemented:** compatible `/api/v1` handler exists and has passed contract/RLS tests.
- **Deployed:** migration and handler have been verified against a named Supabase environment.

The repository currently contains the prototype implementation plus the **locked v1 artifacts**. Do not infer Supabase deployment from the migration files.

## Shared identity and data flow

```text
Next.js web (cookie) -----+
                          +--> /api/v1 --> verified auth.users.id
Android (bearer token) ---+                     |
                                                v
                                   shared PostgreSQL records
                                  progress | XP | entitlement
```

The server derives the UUID from verified Supabase authentication. A client-provided user ID is never authoritative.

## Locked v1 tables

### Identity

- `profiles`
- `user_preferences`

### Learning masters

- `vocab_master`
- `kanji_master`
- `grammar_master`
- `sentences_master`
- `jlpt_levels`
- `jlpt_topics`

### User learning

- `user_learning_progress`
- `review_history`
- `learning_sessions`

### Gamification

- `xp_transactions`
- `streaks`
- `achievements`
- `user_achievements`

### AI

- `ai_conversations`
- `ai_messages`
- `ai_usage`

### Commerce and access

- `plans`
- `subscriptions`
- `payments`
- `entitlements`

### Consent, support, and deletion

- `policy_consents`
- `feedback`
- `deletion_requests`

### Supporting integrity

- `policy_versions` — canonical published policy versions and document digests
- `payment_events` — verified provider-event deduplication and processing audit
- `api_idempotency_keys` — durable retry replay across server instances
- `analytics_events` — retained legacy analytics table; v1 writes are server-controlled

## Core invariants

1. `profiles.id = auth.users.id` on both platforms.
2. Learning progress is unique by user, content type, and content ID.
3. Review submissions are idempotent by user and `client_event_id`.
4. Review progress, history, XP, session counters, and streak update in one transaction.
5. XP, AI usage, payment, subscription, provider event, and entitlement writes are server-only.
6. Premium checks read `entitlements`, not a client callback or raw subscription status.
7. Consent references an exact active `policy_versions` row and matching SHA-256 digest.
8. Money is stored in integer minor units.
9. Leaderboards expose `profiles.public_id`, never the Supabase auth UUID.
10. All user-owned data has RLS; broad `FOR ALL` policies are removed.

## Storage

- `avatars`: private, 5 MiB, user UUID folder ownership, signed read URLs.
- `learning-audio`: public read, approved audio MIME types, server/content-pipeline writes only.
- Speaking audio is intentionally absent until consent, retention, and deletion rules are approved.

## Compatibility boundary

Migration `002` is a coordinated cutover because it:

- renames `user_progress` to `user_learning_progress`;
- removes prototype direct-write policies;
- permits provider-specific subscription history instead of one row per user;
- changes AI usage uniqueness to user + day + feature;
- replaces unsafe callable functions with service-only functions.

Apply it only with the compatible `/api/v1` release. The complete endpoint contract is [API_CONTRACT_V1.md](API_CONTRACT_V1.md), and the system-level decisions are [ARCHITECTURE_V1.md](ARCHITECTURE_V1.md).
