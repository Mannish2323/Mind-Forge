# MindForge Data Safety Plan

This document maps the data flows visible in the repository and identifies disclosures that depend on future features. It is an implementation checklist, not a completed Google Play Data Safety declaration or a substitute for the Privacy Policy.

Deployment configuration, provider dashboards, infrastructure logs, and the final Android build must be reviewed separately. A checked-in table or route does not prove that the same behavior is active in production.

## Current product scope

The repository currently contains a Next.js web application backed by Supabase, text-generation calls to Google Gemini, and Razorpay web-payment routes. It does not contain an Android client or Google Play Billing integration.

The current speaking endpoint is a text-only placeholder. No route accepts microphone input or audio recordings. The profile schema contains `avatar_url`, but the current profile API does not implement avatar upload or mutation.

## Current data inventory

| Data | Current source and storage | Current purpose | Sharing or exposure |
|---|---|---|---|
| Authentication data | Email and authentication metadata are handled by Supabase Auth; application rows use the Supabase user UUID. | Signup, login, sessions, account ownership. | Supabase processes authentication data. |
| Profile data | `profiles`: username, display name, avatar URL, native language, JLPT level, and timezone. | Personalization and account display. | Username, display name, avatar URL, and weekly XP are returned by the authenticated leaderboard route. |
| Preferences | `user_preferences`: daily goal, notification flag, theme, and reminder time. | Learning and interface preferences. | Stored in Supabase; no push-token integration is present. |
| Learning activity | `user_progress`, `review_history`, and `learning_sessions`. | Progress, spaced repetition, review history, and session statistics. | Stored in Supabase and returned to the authenticated user. |
| Gamification | XP transactions, streaks, achievements, unlocks, and weekly rank. | XP, streak, achievement, and leaderboard features. | Weekly leaderboard data is shared with authenticated users. |
| AI input | Tutor message or explanation term plus JLPT level. | Generate Japanese-learning assistance. | Sent server-side to Google Gemini. |
| AI usage metadata | Daily request count and token count fields in `ai_usage`; current tutor calls increment request count. | Quotas and abuse/cost control. | Stored in Supabase. `tokens_used` is not currently updated by the route. |
| AI conversation schema | `ai_conversations` includes a JSONB `messages` field. | Intended conversation history. | Current AI routes do not write prompts or responses to this table. |
| Purchase data | Plan, subscription, payment amount/currency, Razorpay customer/payment/order identifiers, and status. | Order creation, signature verification, subscription activation. | Razorpay receives order data plus the application user ID and plan ID in order notes. |
| Analytics events | Authenticated user ID, event name, arbitrary JSON properties, and timestamp. | Product analytics. | Stored in Supabase by the current route; no third-party analytics SDK is declared in `package.json`. |
| Operational data | Hosting, Supabase, Gemini, and Razorpay may generate security or service logs. | Security, reliability, abuse prevention, and provider operations. | Exact provider retention and production configuration require dashboard and contract review. |

## Data not currently collected by application routes

The following should not be declared as implemented solely because they appear in product plans:

- Microphone recordings, pronunciation audio, or speech transcripts.
- Photo-library or camera uploads for avatars.
- Google Play purchase tokens or Android device/app data.
- Standalone entitlement records.
- Policy-consent records.
- Feedback messages or ratings.
- Account-deletion request records.
- Normalized `ai_messages` rows.

Provider or hosting telemetry may still apply and must be verified independently.

## Feature-specific requirements

### Speaking practice

Current behavior accepts text and JLPT level only. Before adding audio:

1. Request microphone permission only when the user starts a recording action.
2. Explain whether audio is processed on-device or sent to a named provider.
3. Decide whether raw audio, transcripts, pronunciation scores, or none of these are stored.
4. Define encryption, access control, retention, deletion, and model-training settings.
5. Update the Privacy Policy and platform disclosure before release.

An optional speaking feature should not make microphone access a condition of unrelated learning features.

### Avatars

An `avatar_url` field exists, but no upload flow is implemented. If users may upload an image, document the image source, storage bucket, access visibility, moderation, retention, and deletion behavior. If only built-in avatars are used, avoid requesting camera or photo-library permission.

### Leaderboard

The weekly leaderboard currently returns username, display name, avatar URL, XP, and rank to authenticated users. This is a disclosure to other users, even though it is not public to unauthenticated visitors.

Before production:

- Choose opt-in, opt-out, or pseudonymous participation.
- Let users understand the visibility before their data appears.
- Avoid returning the stable user UUID unless the client genuinely needs it.
- Apply abuse, impersonation, and display-name moderation controls.
- Reflect leaderboard sharing in the Privacy Policy and platform disclosures.

### AI tutor and explanations

Text submitted to the AI routes is sent to Google Gemini with the selected JLPT level. Users should be told not to submit sensitive personal information. Production review must confirm the provider's retention, training, regional-processing, and deletion settings.

Current routes do not persist prompt/response history in Supabase. Migration `002`
defines normalized `ai_messages`, but no v1 persistence handler is implemented or
deployed by that fact alone. Before enabling it, disclose storage, retention, export,
deletion, and human-access rules.

### Analytics

`POST /api/analytics/event` accepts arbitrary JSON properties. Maintain an allowlist of event names and property keys; otherwise callers can unintentionally place personal or sensitive information in analytics storage. Do not send raw AI prompts, feedback text, authentication tokens, or payment secrets as event properties.

### Payments

Razorpay handles the current web-payment interaction. MindForge stores provider identifiers and transaction metadata, not full card numbers in the checked-in schema. The final disclosure must be based on Razorpay's actual checkout configuration and production data flow.

Google Play Billing remains unimplemented. Its v1 API/schema contract now covers
purchase tokens, product IDs, order IDs, acknowledgement state, subscription status,
Real-time Developer Notifications, and backend verification traffic; the final data
inventory must reflect the actual Android/provider implementation.

## Data minimization rules

- Collect only fields required by an active feature.
- Validate and size-limit all free-text and JSON inputs.
- Do not place secrets, access tokens, raw payment credentials, or unnecessary personal information in logs or analytics.
- Keep AI context limited to the learning request the user initiated.
- Prefer ephemeral processing for speech recordings unless retention provides a documented user benefit.
- Separate public leaderboard presentation from private account and learning records.
- Do not add advertising identifiers, location, contacts, camera, microphone, or photo access without a reviewed feature and updated disclosure.

## Security and access controls

Prototype migration `001` grants unsafe `FOR ALL` ownership policies on several
tables. Locked migration `002` removes those policies, revokes client mutations, and
defines explicit self-read RLS/column grants; it still requires deployment and
role-based tests before becoming a production control. Financial and entitlement
records remain writable only through verified server/provider paths.

Production controls should include:

- HTTPS in transit.
- Server-only Supabase service-role, AI, Razorpay secret, and webhook keys.
- Strict request schemas rather than arbitrary body fields.
- Durable rate limiting rather than the current in-memory development limiter.
- Verified webhook signatures and idempotent event processing.
- Provider access reviews and least-privilege credentials.
- Tested backup, restoration, incident-response, and deletion procedures.

## Retention and deletion status

No account-deletion handler, external deletion page, or deletion worker is currently
implemented. Migration `002` defines `deletion_requests`, but a checked-in schema is
not an available deletion flow. Deleting a Supabase Auth user would cascade many
application rows; that alone does not provide request verification, progress reporting,
provider cleanup, backup handling, or legally required financial retention.

Before launch, define retention periods for:

- Profiles and preferences.
- Learning, review, XP, streak, and leaderboard data.
- AI requests, usage counters, and any future conversation history.
- Analytics events and operational logs.
- Payment and subscription records.
- Feedback and support records.
- Deletion-request audit records.
- Backups and provider-side copies.

The deletion process must also address Supabase Auth, avatar objects if uploads are
enabled, any future recordings, Gemini data where applicable, Razorpay-linked records,
and future Google Play records.

## Consent and policy status

The current middleware enforces authentication for protected web pages only. Migration
`002` defines `policy_versions` and `policy_consents`, but there is no implemented
consent screen, `/api/v1` policy handler, or authoritative server-side gate yet.

Do not claim that versioned acceptance is enforced until the database, API, UI, and mobile behavior described in `CONSENT_FLOW.md` are implemented and tested. Optional permissions and processing choices must remain separate from acceptance of the Terms.

## Third-party inventory

| Service | Current role | Review before launch |
|---|---|---|
| Supabase | Authentication, PostgreSQL, and potentially storage. | Region, logs, backups, retention, subprocessors, RLS, and deletion. |
| Google Gemini API | Text generation for tutor and explanation requests. | Prompt retention, model training settings, region, abuse monitoring, and deletion. |
| Razorpay | Web order creation and payment processing. | Checkout fields, order notes, webhooks, retention, refunds, and subprocessors. |
| Hosting provider | Runs the Next.js application. | Production provider, request logs, analytics, region, and retention. |
| Google Play services | Contracted, not implemented. | Billing library, Developer API, notifications, purchase data, and policy requirements. |

Add any crash reporting, push notification, analytics, advertising, moderation, speech, email, or support service before completing a store disclosure.

## Release checklist

- [ ] Verify the production build and every bundled SDK.
- [ ] Verify actual Supabase, Gemini, Razorpay, and hosting settings.
- [ ] Decide leaderboard visibility and user controls.
- [ ] Confirm that speaking remains text-only or document its audio flow.
- [ ] Confirm whether avatars are built-in, remote URLs, or user uploads.
- [ ] Restrict financial records to trusted server writes.
- [ ] Implement and test account deletion, including an external web route when required.
- [ ] Define retention periods and deletion exceptions.
- [ ] Implement policy versioning before claiming consent enforcement.
- [ ] Reconcile the Privacy Policy with actual AI, analytics, payment, and sharing behavior.
- [ ] Complete Google Play Data Safety answers from the release artifact, not from this planning document.
