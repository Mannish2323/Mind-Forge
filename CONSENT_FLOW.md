# MindForge Consent and Policy Flow

Status: **v1 contract and database migration locked; UI/API enforcement not yet implemented**

The canonical schema is in [DATABASE_SCHEMA_V1.md](DATABASE_SCHEMA_V1.md), endpoint behavior is in [API_CONTRACT_V1.md](API_CONTRACT_V1.md), and the implementation artifact is [`002_cross_platform_foundation.sql`](supabase/migrations/002_cross_platform_foundation.sql). Their presence does not mean a Supabase environment already records or enforces consent.

## 1. Required flow

```text
Signup
  |
Email verification
  |
Login / restored session
  |
GET /api/v1/policies/status
  |
  +-- current ------------------------------> Dashboard
  |
  +-- configuration_pending ----------------> Safe unavailable screen
  |
  +-- acceptance_required
          |
          v
   Render exact active Terms + Privacy
          |
   Explicit unchecked actions
          |
   POST /api/v1/policies/accept
          |
   Atomic immutable policy_consents rows
          |
          v
       Dashboard
```

Web and Android run the same status/acceptance protocol and write consent against the same `auth.users.id`.

## 2. Meaning of each action

- **Terms acceptance:** affirmative agreement to the current Terms as a condition of service use.
- **Privacy acknowledgment:** clear presentation of the current Privacy Policy. It is not blanket consent for every optional use.
- **Optional consent:** a separate, freely given choice for a specific optional purpose.
- **System permission:** an OS prompt such as microphone access. It does not replace in-product explanation or legal consent.

Marketing, optional AI-history persistence, and future microphone/audio processing must not be bundled into required Terms acceptance.

## 3. Canonical policy version

`policy_versions` is authoritative. Each row stores:

- `policy_type` (`terms` or `privacy`);
- exact version identifier;
- title and stable document path;
- SHA-256 digest of the exact document;
- publication/effective timestamps;
- whether acceptance is required;
- active state.

A partial unique index permits only one active row per policy type. Environment variables may help rendering during development but never override database legal state.

Migration `002` seeds `1.0-draft` rows as inactive. Draft policies neither satisfy acceptance nor silently unlock the app. Final legal review must create and activate new immutable versions with the final digests.

## 4. Consent record

Terms and Privacy are stored as two rows in `policy_consents`, inserted in one transaction. Each row contains:

```text
id
user_id
policy_version_id
platform
accepted_at
user_agent
ip_hash
document_sha256
metadata
```

Rules:

- `user_id` comes only from verified authentication.
- `accepted_at` comes only from the database/server clock.
- Submitted versions must exactly match both active rows.
- The stored digest must equal the referenced version digest.
- `(user_id, policy_version_id)` is unique, making exact retries idempotent.
- Records are append-only and cannot be updated, deleted, or backdated by a client.
- IP is optional and stored only as a keyed/HMAC hash with a rotated server secret; raw IP is not stored in this table.

## 5. API responses

Status has exactly three states:

```json
{
  "status": "acceptance_required",
  "required": {
    "terms": {
      "version": "1.0",
      "url": "/terms",
      "sha256": "..."
    },
    "privacy": {
      "version": "1.0",
      "url": "/privacy",
      "sha256": "..."
    }
  },
  "accepted": null
}
```

- `current`: both required versions and digests have matching consent rows.
- `acceptance_required`: approved active versions exist but at least one is missing.
- `configuration_pending`: both approved active documents are not published. Product access remains unavailable except safe routes.

Acceptance requires an explicit body:

```json
{
  "accept": true,
  "versions": {
    "terms": "1.0",
    "privacy": "1.0"
  },
  "platform": "web"
}
```

If either version changed after rendering, the server returns `409 POLICY_VERSION_STALE`; the client fetches and presents the new text. Missing acceptance on a protected product route returns `428 POLICY_ACCEPTANCE_REQUIRED`.

## 6. Screen requirements

The web/native screen must:

- show links to the exact version and digest returned by the API;
- use separate, initially unchecked actions for Terms and Privacy acknowledgment;
- keep Continue disabled until both required actions are explicit;
- record only after a successful server response;
- provide sign-out, policy reading, help, and account deletion without redirect loops;
- be keyboard/screen-reader accessible;
- never infer acceptance from page viewing, scrolling, analytics, local storage, or a client-only flag.

Recommended copy:

```text
Before continuing, review:

[ ] I agree to the Terms and Conditions.       Open exact document
[ ] I acknowledge the Privacy Policy.          Open exact document

Continue
Decline and sign out
```

Final wording still requires legal review.

## 7. Enforcement boundary

Every protected server-rendered page and API route performs its own authoritative check after authentication. Next.js Proxy may redirect for navigation convenience, but it is not the authorization boundary.

Only these v1 operations bypass the policy gate:

- session discovery, auth callback, and sign-out;
- public JLPT-level reference data;
- plans, subscription/entitlement summaries, purchase verification, and provider notifications;
- policy current/status/acceptance;
- account-deletion request/status/cancellation.

All learning, review, gamification, AI, profile, preferences, JLPT progress/topics, and feedback routes require current acceptance.

## 8. Version change procedure

1. Finish legal review and freeze exact files.
2. Calculate SHA-256 and publish stable accessible routes.
3. Insert new inactive `policy_versions` rows.
4. Test rendering on supported web and Android versions.
5. In one transaction deactivate old versions and activate one Terms and one Privacy row with effective timestamps.
6. Confirm protected APIs return 428 for an outdated test user.
7. Record fresh immutable consents; never rewrite old rows.
8. Monitor acceptance errors and support/deletion accessibility.

Versions are opaque exact identifiers, not decimal numbers.

## 9. Decline, withdrawal, and deletion

- Declining required Terms signs the user out or leaves only safe account/help actions available.
- A user can request account deletion without accepting a newer policy.
- Optional consent withdrawal is separate and does not rewrite Terms/Privacy history.
- Deletion follows `deletion_requests`; completed auth-user deletion cascades application records while legally required payment evidence is detached/pseudonymized according to the approved retention policy.

## 10. Implementation acceptance checks

- [x] Canonical version and consent schema exists in a forward migration.
- [x] Exact-version atomic acceptance function is defined service-only.
- [x] API status, acceptance, 409, and 428 contracts are locked.
- [x] Gate exemptions are explicitly enumerated.
- [ ] Apply migration to a test Supabase project.
- [ ] Implement shared server auth + policy guard for cookie and bearer sessions.
- [ ] Implement `/api/v1/policies/*` handlers.
- [ ] Implement accessible web consent UI.
- [ ] Implement native Android consent UI.
- [ ] Add cross-platform, stale-version, RLS, and redirect-loop tests.
- [ ] Complete legal review and activate final—not draft—policy versions.
