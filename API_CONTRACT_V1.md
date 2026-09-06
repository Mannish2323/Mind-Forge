# MindForge API Contract v1

- Status: **Locked for implementation**
- Base path: `/api/v1`
- Media type: `application/json; charset=utf-8` unless stated otherwise

This is the normative web/Android contract. The existing unversioned handlers under `src/app/api` are legacy prototype endpoints and do not satisfy this contract.

## 1. Wire rules

### Authentication

- Web sends the Supabase SSR session cookie.
- Android sends `Authorization: Bearer <Supabase access token>`.
- The API verifies the token/session and derives `auth.users.id`; request bodies never accept an authoritative `userId`.
- `Auth: Yes` also requires verified email. `Policy: Yes` additionally requires current policy acceptance.
- Provider routes authenticate by signature/OIDC/provider verification, never by a user session.

### Request rules

- JSON bodies larger than 64 KiB are rejected, except a provider webhook's documented limit.
- Unknown body fields are rejected on mutation endpoints.
- UUIDs are canonical lowercase UUID strings. Timestamps are ISO 8601 UTC strings. Dates are `YYYY-MM-DD`.
- Money is `{ amountMinor: integer, currency: "INR" }`; clients never submit an order amount.
- Pagination is cursor-based: `?limit=1..100&cursor=<opaque>`. A cursor is scoped to its endpoint and filters.
- Retryable create/mutation endpoints require `Idempotency-Key: <UUID>` or a body `clientEventId`, as specified. Keys are scoped to user + route for at least 24 hours.
- `Content-Type: application/json` is required for JSON mutations.

### Response envelope

Success:

```json
{
  "success": true,
  "data": {},
  "meta": {
    "requestId": "019...",
    "apiVersion": "v1"
  }
}
```

`204 No Content` responses and the `303` web callback redirect are the only routes
without a JSON envelope.

Paginated success adds `meta.nextCursor` (`null` at the end).

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Request validation failed",
    "details": [{ "field": "result", "reason": "invalid_enum" }]
  },
  "meta": {
    "requestId": "019...",
    "apiVersion": "v1"
  }
}
```

`message` is safe for users. Internal/provider/database details appear only in redacted server logs keyed by `requestId`.

### Common error codes

| HTTP | Code | Meaning |
|---:|---|---|
| 400 | `BAD_REQUEST` | Malformed JSON/query or invalid provider payload |
| 400 | `PAYMENT_VERIFICATION_FAILED` | Signature/token/provider verification failed |
| 401 | `AUTH_REQUIRED` | Missing, expired, or invalid user authentication |
| 403 | `EMAIL_NOT_VERIFIED` | Authenticated account has not verified email |
| 403 | `FORBIDDEN` | Authenticated but not allowed to access the resource |
| 403 | `ENTITLEMENT_REQUIRED` | Effective `premium` entitlement is absent |
| 404 | `NOT_FOUND` | Resource absent or not visible to caller |
| 409 | `CONFLICT` | Unique/state transition conflict |
| 409 | `IDEMPOTENCY_CONFLICT` | Same idempotency key used with a different payload |
| 409 | `REVISION_CONFLICT` | Optimistic revision no longer matches |
| 410 | `CONTENT_RETIRED` | Referenced learning content is no longer active |
| 413 | `PAYLOAD_TOO_LARGE` | Request exceeds its byte/field limit |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Wrong `Content-Type` |
| 422 | `VALIDATION_FAILED` | Well-formed request failed field validation |
| 428 | `POLICY_ACCEPTANCE_REQUIRED` | Current Terms/Privacy have not been accepted |
| 429 | `RATE_LIMITED` | Request rate exceeded; includes `Retry-After` |
| 429 | `QUOTA_EXCEEDED` | Daily product/AI quota exhausted |
| 501 | `FEATURE_NOT_AVAILABLE` | Contract-reserved feature is not enabled |
| 502 | `PROVIDER_ERROR` | Upstream returned an invalid/failing response |
| 503 | `SERVICE_UNAVAILABLE` | Temporary dependency failure; retry may be safe |
| 500 | `INTERNAL_ERROR` | Unexpected server failure |

Protected rows below inherit `AUTH_REQUIRED`, `EMAIL_NOT_VERIFIED`, `RATE_LIMITED`, and `INTERNAL_ERROR`. Rows with `Policy: Yes` also inherit `POLICY_ACCEPTANCE_REQUIRED`.

## 2. Auth routes

Signup, login, verification, password recovery, OAuth, and refresh are Supabase Auth SDK operations. MindForge does not receive user passwords.

| Method and route | Auth / Policy | Input and validation | Database operation | Business logic | Success response | Additional errors |
|---|---|---|---|---|---|---|
| `GET /auth/session` | Optional / No | No body | Verified Supabase session lookup; read profile existence and policy summary when authenticated | Normalize cookie or bearer authentication without exposing token claims | `200 { authenticated, user: { id, email, emailVerified } \| null, profileReady, policyStatus }` | — |
| `GET /auth/callback` | No / No | Query `code` required, `next` optional same-origin relative path max 512 chars | Exchange one-time code for cookie session; no product write | Web OAuth/email callback only; reject open redirects | `303` to safe `next`, consent, or auth-error page | `BAD_REQUEST`, `AUTH_CALLBACK_FAILED` (400) |
| `POST /auth/sign-out` | Yes / No | Optional `{ scope: "local" \| "global" }`, default `local` | Revoke/clear Supabase session as supported | Idempotently clear web cookie; Android also clears its secure local session | `204` empty body | `FORBIDDEN` for unsupported global revoke |

## 3. User routes

| Method and route | Auth / Policy | Input and validation | Database operation | Business logic | Success response | Additional errors |
|---|---|---|---|---|---|---|
| `GET /user/me` | Yes / Yes | No body | Select caller's `profiles` row | Return private self view; sign `avatar_path` briefly when present | `200 { profile: { id, username, displayName, avatarUrl, nativeLanguage, jlptLevel, timezone, revision, createdAt, updatedAt } }` | `PROFILE_NOT_READY` (409) |
| `PATCH /user/profile` | Yes / Yes | `{ expectedRevision, username?, displayName?, avatarObjectPath?, nativeLanguage?, jlptLevel?, timezone? }`; at least one change; username `^[a-z0-9_]{3,30}$`; display name 1..80; avatar must be caller-owned path; BCP-47 language; enum N5..N1; supported IANA timezone | Conditional update by caller ID + revision; increment revision | Verify avatar object and uniqueness; never allow ID/email/XP/payment edits | `200 { profile }` | `VALIDATION_FAILED`, `REVISION_CONFLICT`, `USERNAME_TAKEN` (409), `AVATAR_NOT_FOUND` (422) |
| `GET /user/preferences` | Yes / Yes | No body | Select caller's `user_preferences` | Return settings shared across clients | `200 { preferences: { dailyGoal, notificationsEnabled, theme, studyReminderTime, soundEnabled, leaderboardOptIn, revision } }` | — |
| `PATCH /user/preferences` | Yes / Yes | `{ expectedRevision, dailyGoal?, notificationsEnabled?, theme?, studyReminderTime?, soundEnabled?, leaderboardOptIn? }`; goal 1..500; theme enum; time `HH:mm` or null | Conditional update; increment revision | Cross-client last accepted revision wins; opting out removes user from new leaderboard responses immediately | `200 { preferences }` | `VALIDATION_FAILED`, `REVISION_CONFLICT` |

## 4. Learning routes

`contentType` is one of `vocabulary`, `kanji`, `grammar`, or `sentence` in v1.

| Method and route | Auth / Policy | Input and validation | Database operation | Business logic | Success response | Additional errors |
|---|---|---|---|---|---|---|
| `GET /learning/catalog` | Yes / Yes | Query `contentType`, optional `jlptLevel`, `topicId`, `status`, `limit`, `cursor`; all enums/UUIDs valid | Read active master table plus caller's `user_learning_progress` | Stable ordering by content sort key + ID; omit answer-only fields when mode requires | `200 { items: [LearningItemSummary] }` + cursor | `VALIDATION_FAILED` |
| `GET /learning/items/{contentType}/{contentId}` | Yes / Yes | Valid type and UUID path params | Read matching active master row and caller progress | Resolve polymorphic content safely; never interpolate a table name from raw input | `200 { item: LearningItem, progress }` | `NOT_FOUND`, `CONTENT_RETIRED` |
| `GET /learning/progress` | Yes / Yes | Optional query `contentType`, `jlptLevel`, `status`, pagination | Read caller progress joined to active content metadata | Return scheduling state, not other users' data | `200 { progress: [ProgressItem], totals }` + cursor | `VALIDATION_FAILED` |
| `POST /learning/sessions` | Yes / Yes | `Idempotency-Key`; `{ sessionType, platform: "web"\|"android", clientSessionId: UUID, appVersion?: 1..32, topicId?: UUID }` | Insert `learning_sessions` unique by caller + client session ID | Resume and return existing open session on exact retry | `201 { session: { id, startedAt, ...counters } }`; exact retry `200` | `IDEMPOTENCY_CONFLICT`, `CONFLICT` |
| `POST /learning/sessions/{sessionId}/complete` | Yes / Yes | `Idempotency-Key`; path UUID; no client-authored counters | Lock caller's open session; preserve committed review counters/XP and set `ended_at` | Completion is idempotent; v1 awards no extra client-claimed completion bonus; cannot complete another user's or a conflicting closed session | `200 { session, xpSummary, streak }` | `NOT_FOUND`, `SESSION_ALREADY_CLOSED` (409), `IDEMPOTENCY_CONFLICT` |

## 5. Review routes

| Method and route | Auth / Policy | Input and validation | Database operation | Business logic | Success response | Additional errors |
|---|---|---|---|---|---|---|
| `GET /review/due` | Yes / Yes | Optional `contentType`, `jlptLevel`, `limit` 1..100, cursor | Read caller's due progress (`next_review <= now`) joined to active content | Order by overdue time then ID; no mutation when cards are fetched | `200 { items: [ReviewCard], dueCount }` + cursor | `VALIDATION_FAILED` |
| `POST /review/submissions` | Yes / Yes | `{ clientEventId: UUID, contentId: UUID, contentType, result: "incorrect"\|"hard"\|"correct"\|"easy", responseTimeMs?: 0..600000, sessionId?: UUID }` | Call server-only atomic review function: lock/upsert progress, append history, append XP, update session and streak | Database calculates spaced-repetition state and XP. Same client event returns same result without double writes | `200 { reviewId, progress, xpAwarded, totalXp, streak, replayed }` | `VALIDATION_FAILED`, `NOT_FOUND`, `CONTENT_RETIRED`, `SESSION_ALREADY_CLOSED`, `IDEMPOTENCY_CONFLICT` |
| `GET /review/history` | Yes / Yes | Optional `contentType`, `from`, `to`, pagination; max range 366 days | Read caller `review_history` newest first | Immutable audit/history view; result snapshots exclude internal tuning data | `200 { reviews: [ReviewHistoryItem] }` + cursor | `VALIDATION_FAILED` |

## 6. JLPT routes

| Method and route | Auth / Policy | Input and validation | Database operation | Business logic | Success response | Additional errors |
|---|---|---|---|---|---|---|
| `GET /jlpt/levels` | No / No | No body | Read active `jlpt_levels` | Public reference data ordered N5 through N1 | `200 { levels: [{ id, code, title, description, sortOrder }] }` | — |
| `GET /jlpt/topics` | Yes / Yes | Query `level` required; optional content type and pagination | Read active `jlpt_topics`; aggregate active content counts | Counts are catalog counts, not user completion | `200 { topics: [JlptTopic] }` + cursor | `VALIDATION_FAILED` |
| `GET /jlpt/progress` | Yes / Yes | Optional query `level`; valid enum | Aggregate caller progress by level/topic/type | Percent denominator is active applicable content; response includes `calculatedAt` | `200 { levels: [JlptProgress], calculatedAt }` | `VALIDATION_FAILED` |

## 7. Gamification routes

| Method and route | Auth / Policy | Input and validation | Database operation | Business logic | Success response | Additional errors |
|---|---|---|---|---|---|---|
| `GET /gamification/summary` | Yes / Yes | Optional timezone is ignored; profile timezone is authoritative | Sum caller XP ledger; read streak and unlocked achievements | Level and progress-to-next-level are server-derived | `200 { totalXp, level, nextLevelXp, streak, recentXp }` | — |
| `GET /gamification/achievements` | Yes / Yes | Optional `state=all\|locked\|unlocked`, pagination | Read active achievements left joined to caller unlocks | Hidden achievements omit condition/details until unlocked | `200 { achievements: [AchievementState] }` + cursor | `VALIDATION_FAILED` |
| `GET /gamification/leaderboard` | Yes / Yes | Query `period=weekly\|monthly`, `limit` 1..100, cursor | Server-only sanitized leaderboard function; opted-in profiles and XP ledger | Return public profile ID, display label, optional signed avatar, XP and rank; never auth UUID/email | `200 { entries: [LeaderboardEntry], caller?: { rank, totalXp } }` + cursor | `VALIDATION_FAILED` |

## 8. AI routes

All generated content is advisory and may be incorrect. Prompts must not contain payment credentials or secrets.

The active Free plan supplies default per-feature limits. An effective Premium
entitlement selects its verified source plan limits. Missing entitlement therefore
falls back to Free limits; it never trusts a subscription flag from the client.

| Method and route | Auth / Policy | Input and validation | Database operation | Business logic | Success response | Additional errors |
|---|---|---|---|---|---|---|
| `GET /ai/usage` | Yes / Yes | Optional `date`, default caller-local today | Read caller `ai_usage` plus effective plan limit | Report per-feature used/remaining counts | `200 { date, features: [{ key, used, limit, remaining }] }` | `VALIDATION_FAILED` |
| `GET /ai/conversations` | Yes / Yes | Pagination; optional `archived` boolean | Read caller conversation metadata | Does not include full messages | `200 { conversations: [ConversationSummary] }` + cursor | `VALIDATION_FAILED` |
| `POST /ai/conversations` | Yes / Yes | `Idempotency-Key`; `{ topic?: 1..120, jlptLevel?: N5..N1 }` | Insert conversation owned by caller | Create only when user requests saved history | `201 { conversation }`; exact retry `200` | `IDEMPOTENCY_CONFLICT` |
| `GET /ai/conversations/{conversationId}` | Yes / Yes | UUID path; message pagination | Read caller conversation and ordered `ai_messages` | Resource ownership is concealed as 404 | `200 { conversation, messages }` + cursor | `NOT_FOUND` |
| `DELETE /ai/conversations/{conversationId}` | Yes / Yes | UUID path | Delete caller conversation; messages cascade | Idempotent privacy deletion; no effect on aggregate billed usage | `204` | — |
| `POST /ai/tutor` | Yes / Yes | `Idempotency-Key`; `{ message: 1..4000 chars, conversationId?: UUID, saveConversation?: boolean, jlptLevel?: enum }` | Atomically reserve tutor quota; optionally append user/assistant messages after successful provider result | Check entitlement-derived limit, moderate/limit prompt, call provider server-side; identical retry returns stored result | `200 { answer, conversationId?, messageId?, usage }` | `ENTITLEMENT_REQUIRED` where feature-gated, `QUOTA_EXCEEDED`, `IDEMPOTENCY_CONFLICT`, `PROVIDER_ERROR` |
| `POST /ai/explain` | Yes / Yes | `Idempotency-Key`; `{ contentId: UUID, contentType, question?: 0..1000 chars }` | Resolve active content; reserve explain quota; optional persisted messages only with conversation ID | Ground the request in canonical content rather than trusting client-supplied lesson text | `200 { explanation, examples, usage }` | `NOT_FOUND`, `CONTENT_RETIRED`, `QUOTA_EXCEEDED`, `PROVIDER_ERROR` |
| `POST /ai/speaking` | Yes / Yes | Contract-reserved; no uploads accepted in v1 | None | Speaking persistence awaits a separate audio-consent/retention decision | `501` error envelope | `FEATURE_NOT_AVAILABLE` |

## 9. Payment and entitlement routes

Payment-management and entitlement-summary routes are policy-gate exempt so a user can manage billing or deletion after a policy update. Product use remains gated.

| Method and route | Auth / Policy | Input and validation | Database operation | Business logic | Success response | Additional errors |
|---|---|---|---|---|---|---|
| `GET /payment/plans` | No / No | Optional `platform=web\|android`; default inferred | Read active `plans` | Return provider product identifier and display price for requested platform; server price remains authoritative | `200 { plans: [PlanOffer] }` | `VALIDATION_FAILED` |
| `GET /payment/subscription` | Yes / No | No body | Read caller subscriptions and effective entitlement | Normalize provider states without exposing purchase token/customer secrets | `200 { subscriptions, premium: EntitlementSummary }` | — |
| `GET /payment/entitlements` | Yes / No | No body | Read caller's effective `entitlements` | Return feature keys and expiry only | `200 { entitlements: [EntitlementSummary], calculatedAt }` | — |
| `POST /payment/web/orders` | Yes / Yes | `Idempotency-Key`; `{ planCode }`; active Razorpay-enabled plan only | Insert pending payment/order mapping using DB price; call Razorpay; persist provider order ID | Never accept amount/currency/user ID from client; receipt is unique | `201 { orderId, provider: "razorpay", amountMinor, currency, keyId, expiresAt }`; retry `200` | `PLAN_NOT_AVAILABLE` (404), `IDEMPOTENCY_CONFLICT`, `PROVIDER_ERROR` |
| `POST /payment/web/verify` | Yes / No | `{ orderId, paymentId, signature }`; bounded provider ID/signature formats | Load caller's stored order; constant-time verify signature; mark callback verified but not authoritative captured state | Use stored provider order ID in signature input; do not grant entitlement from callback alone | `202 { paymentId, status: "verification_pending" }` | `NOT_FOUND`, `PAYMENT_VERIFICATION_FAILED`, `CONFLICT` |
| `POST /payment/google-play/purchases/verify` | Yes / No | `Idempotency-Key`; `{ productId, purchaseToken }`; bounded strings; package/user IDs not accepted | Store token encrypted/server-only; query Google Play; upsert normalized subscription/payment/event; project entitlement transactionally | Verify expected package, product, purchase state, obfuscated account binding; acknowledge eligible PURCHASED items; pending purchases grant nothing | `200 { purchase, premium: EntitlementSummary }` | `PRODUCT_MISMATCH` (400), `PURCHASE_PENDING` (409), `PAYMENT_VERIFICATION_FAILED`, `IDEMPOTENCY_CONFLICT`, `PROVIDER_ERROR` |
| `POST /payment/webhooks/razorpay` | Provider / No | Raw body, Razorpay signature, event ID headers; documented size cap | Insert unique `payment_events`; after signature verification normalize payment/subscription and recompute entitlement | Verify raw bytes before parsing; duplicate event returns success; event order cannot regress newer state | `204` including verified duplicates | `PAYMENT_VERIFICATION_FAILED`; invalid payload `400`; temporary processing failure `503` |
| `POST /payment/notifications/google-play` | Provider / No | Google-signed Pub/Sub push envelope; bounded base64 payload | Deduplicate notification, then re-query Google Play and update normalized state/entitlement | Notification payload is only a change signal, never proof by itself | `204` including verified duplicates | `PAYMENT_VERIFICATION_FAILED`; invalid payload `400`; temporary processing failure `503` |

Provider endpoints never return stack traces. Permanent invalid signatures receive 400; temporary internal/provider failures receive 503 so the provider can retry.

## 10. Feedback routes

| Method and route | Auth / Policy | Input and validation | Database operation | Business logic | Success response | Additional errors |
|---|---|---|---|---|---|---|
| `POST /feedback` | Yes / Yes | `Idempotency-Key`; `{ category: "bug"\|"content"\|"billing"\|"suggestion"\|"other", message: 10..5000, rating?: 1..5, appVersion?: 1..32, platform: "web"\|"android", context?: object <= 4 KiB }` | Insert caller feedback with `open` status; strip forbidden keys and secrets | Rate limit; treat free text as personal data; billing feedback stores no card/payment token | `201 { feedback: { id, status, createdAt } }`; retry `200` | `VALIDATION_FAILED`, `IDEMPOTENCY_CONFLICT` |
| `GET /feedback/{feedbackId}` | Yes / Yes | UUID path | Read caller's feedback and public resolution message | Internal notes are never returned | `200 { feedback: { id, category, message, status, resolution?, createdAt, updatedAt } }` | `NOT_FOUND` |

## 11. Policy routes

| Method and route | Auth / Policy | Input and validation | Database operation | Business logic | Success response | Additional errors |
|---|---|---|---|---|---|---|
| `GET /policies/current` | No / No | Optional `platform=web\|android`; optional `locale`, v1 serves canonical English when unavailable | Read active required `policy_versions` | Return exact version, effective date, content URL, and digest for Terms and Privacy | `200 { policies: { terms, privacy } }` | `POLICIES_NOT_PUBLISHED` (503) |
| `GET /policies/status` | Yes / No | No body | Compare caller immutable consents with active versions | No active approved version means `configurationPending`, not silent acceptance | `200 { status: "current"\|"acceptance_required"\|"configuration_pending", required, accepted }` | — |
| `POST /policies/accept` | Yes / No | `{ accept: true, versions: { terms, privacy }, platform: "web"\|"android" }`; exact active versions only | In one transaction insert immutable consent row per policy; record server time, user agent, and HMAC'd IP | Checkbox/button must be explicit; retries of the same versions are idempotent | `200 { status: "current", acceptedAt, versions }` | `VALIDATION_FAILED`, `POLICY_VERSION_STALE` (409), `POLICIES_NOT_PUBLISHED` (503) |

## 12. Account routes

Account-deletion routes are policy-gate exempt. They require a recently authenticated session (`auth_time` no older than 15 minutes); otherwise `REAUTHENTICATION_REQUIRED` is returned.

| Method and route | Auth / Policy | Input and validation | Database operation | Business logic | Success response | Additional errors |
|---|---|---|---|---|---|---|
| `POST /account/deletion-request` | Yes / No | `Idempotency-Key`; `{ confirmation: "DELETE", reason?: 0..1000 }` | Insert one active `deletion_requests` row with grace deadline | Begin provider-aware cancellation/revocation workflow; Play subscription management instructions may be required; immediately disable new sensitive processing where feasible | `202 { request: { id, status: "pending", requestedAt, scheduledFor, canCancelUntil } }` | `REAUTHENTICATION_REQUIRED` (401), `DELETION_ALREADY_REQUESTED` (409), `IDEMPOTENCY_CONFLICT` |
| `GET /account/deletion-request` | Yes / No | No body | Read caller's active/latest request | Return user-safe state and any action required | `200 { request: DeletionRequest \| null }` | — |
| `DELETE /account/deletion-request` | Yes / No | No body | Transition caller's `pending` request to `cancelled` before grace deadline | Cannot reverse `processing`/`completed`; does not recreate already deleted data | `204` | `REAUTHENTICATION_REQUIRED`, `NOT_FOUND`, `DELETION_CANNOT_BE_CANCELLED` (409) |

## 13. Policy-gate matrix

The following are the only v1 policy-gate exemptions:

- `/auth/session`, `/auth/callback`, `/auth/sign-out`;
- `/jlpt/levels`;
- `/payment/plans`, `/payment/subscription`, `/payment/entitlements`, purchase verification, and provider webhook/notification routes;
- `/policies/*`;
- `/account/deletion-request` routes.

All other authenticated routes return `428 POLICY_ACCEPTANCE_REQUIRED` until status is current.

## 14. Idempotency and concurrency

- Store a SHA-256 digest of the normalized request beside each idempotency key. Same key + same digest replays the stored status/body; same key + different digest returns `409 IDEMPOTENCY_CONFLICT`.
- Review writes use `clientEventId` as their durable idempotency key and lock the progress row.
- Provider event IDs are globally unique per provider. Processing state changes from `received` to `processed` or `failed`; verified duplicates return success.
- Profile/preferences use optimistic `revision`. Learning scheduling uses database row locks. Entitlement projection serializes per user + entitlement key.
- Never hold a database transaction open during an external provider/AI HTTP call. Reserve intent/quota, call externally, then finalize with idempotent state transitions.

## 15. Implementation acceptance tests

The contract is not complete until automated tests prove:

1. one web and one Android token resolve the same user and progress;
2. a body `userId` cannot access or mutate another account;
3. stale policy state returns 428 on every gated family and not on exemptions;
4. repeating a review event never duplicates history or XP;
5. anonymous/authenticated SQL roles cannot write ledgers, payments, usage, or entitlements;
6. forged Razorpay callbacks and duplicate/out-of-order webhooks do not grant access;
7. a Play notification without successful Developer API verification does not grant access;
8. entitlement expiry/revocation is reflected on both clients;
9. leaderboard responses contain no Supabase auth UUID or private avatar path;
10. account deletion removes or legally pseudonymizes data according to the approved retention policy.
