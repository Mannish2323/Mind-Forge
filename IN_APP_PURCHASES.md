# MindForge Payments and In-App Purchases

Status: **v1 contract/schema locked; legacy Razorpay prototype exists; production integration incomplete**

Normative routes are in [API_CONTRACT_V1.md](API_CONTRACT_V1.md), the entitlement architecture is in [ARCHITECTURE_V1.md](ARCHITECTURE_V1.md), and the data model is in [DATABASE_SCHEMA_V1.md](DATABASE_SCHEMA_V1.md).

## 1. Implementation status

| Capability | Repository status |
|---|---|
| Legacy unversioned Razorpay order/callback/webhook handlers | Present; security/compatibility gaps remain |
| Provider-neutral plan/subscription/payment schema | Locked in migration `002`; not proof of deployment |
| Unified `entitlements` projection | Locked in migration `002`; v1 handlers still required |
| Provider-event idempotency ledger | Locked as `payment_events`; handlers/tests still required |
| Razorpay `/api/v1` flow | Contract locked; not implemented |
| Android application | Not present |
| Google Play backend verification/RTDN | Contract locked; not implemented |
| Cross-platform Premium | Architecture locked; available only after verified deployment/tests |

Do not market cross-platform Premium until both providers, reconciliation, and entitlement tests are live.

## 2. Authority chain

```text
Web checkout callback -------- verification hint only
Razorpay signed event --------+
                              +--> normalized payment/subscription
Play purchase token ----------+            |
Play notification ------------ re-query    v
                                  provider-neutral entitlements
                                             |
                                    server feature authorization
                                             |
                                      web and Android summary
```

`entitlements` is the only feature-access authority. UI flags, client callbacks, purchase tokens, payment rows, and raw subscription status cannot independently grant Premium.

## 3. Razorpay web flow

1. Authenticated user sends only `planCode` and an idempotency key to `POST /api/v1/payment/web/orders`.
2. Server loads active plan price/currency from PostgreSQL, creates a local pending payment/order mapping, then calls Razorpay.
3. Checkout returns order ID, payment ID, and signature.
4. `POST /api/v1/payment/web/verify` loads the stored order owned by the caller and verifies `order_id|payment_id` with the server secret. It returns `verification_pending` and does not grant access.
5. `/api/v1/payment/webhooks/razorpay` verifies the signature against the raw request bytes before JSON parsing.
6. The server deduplicates `x-razorpay-event-id`, validates amount/currency/plan/user mapping, updates normalized records, and recomputes entitlement transactionally.
7. Refund, chargeback, failure, cancellation, expiry, and renewal events can revoke or shorten access; old/out-of-order events cannot regress newer verified state incorrectly.

The current unversioned routes do not meet all these rules and must be replaced during the coordinated v1 cutover.

## 4. Google Play flow

1. Android launches Play Billing for the product ID returned by `/api/v1/payment/plans?platform=android`.
2. Android sends `productId` and `purchaseToken` to `/api/v1/payment/google-play/purchases/verify`; it never chooses package name, price, user ID, or entitlement.
3. Backend queries the Google Play Developer API and validates expected package, product/base plan, purchase state, obfuscated MindForge-account binding, expiry, replacement, and acknowledgement state.
4. `PENDING` purchases grant nothing. Eligible `PURCHASED` items are acknowledged by the backend when required.
5. The purchase token is encrypted server-side; only a non-reversible hash is indexed for deduplication. Neither value is returned or logged.
6. Verified state updates subscription/payment records and recomputes `premium` entitlement in a transaction.
7. Real-time Developer Notifications are deduplicated change signals. The backend re-queries Google Play; notification data alone never grants access.
8. A scheduled reconciliation job covers missed/out-of-order notifications and expiry.

## 5. Unified schema

### `plans`

- stable `code` used by clients;
- `web_price_minor` and currency authoritative for Razorpay;
- optional `google_play_product_id` authoritative for Android;
- interval, active flag, AI limit, feature display data, entitlement key.

### `subscriptions`

- many provider/historical rows per user;
- provider and verified provider identifiers/state;
- current period, auto-renew/cancel/end timestamps;
- encrypted Play token plus unique hash, both service-only;
- raw provider state for reconciliation, normalized status for application logic.

### `payments`

- immutable minor-unit amount/currency and provider order/payment identifiers;
- created/authorized/captured/refunded/failed state;
- nullable identity link after account deletion, plus approved pseudonymous reconciliation reference.

### `payment_events`

- unique `(provider, provider_event_id)`;
- payload digest, bounded protected payload, processing state, attempts, and timestamps;
- no client grants or RLS policy.

### `entitlements`

- unique `(user_id, entitlement_key)`;
- active/expired/revoked state;
- verified source subscription, start/end/revocation, optimistic revision;
- readable as a safe summary, writable only by trusted server logic.

## 6. Premium resolution

- Feature key: `premium`.
- A verified lifetime plan has no end time.
- A verified recurring plan is effective only while normalized state is eligible and `current_period_end` is in the future.
- When multiple providers overlap, the projection selects a valid source that preserves the furthest legitimate access. Provider reconciliation must re-run projection after every material event.
- Cancellation at period end does not necessarily revoke immediately; refund/revocation/account-hold behavior follows verified provider state and applicable policy.
- Web and Android call the same entitlement summary and never implement provider-specific authorization branches.

## 7. Security requirements

- Keep Razorpay secrets, Google Play credentials, Supabase service role, encryption/HMAC keys, and purchase tokens server-only.
- Verify raw webhook bytes/signatures before parsing or writing.
- Use the server-stored Razorpay order ID for callback verification.
- Validate provider amount, currency, product, package, account binding, and state.
- Deduplicate before side effects and make handlers safe for retries.
- Never hold a database transaction open while calling a provider.
- Allow no authenticated SQL insert/update/delete on plans, subscriptions, payments, events, or entitlements.
- Redact authorization, cookies, signatures, tokens, provider payloads, and customer identifiers from logs.
- Reconcile periodically rather than trusting webhooks/notifications as the only signal.

## 8. Account deletion and retention

Deletion revokes product access and removes provider credentials from active application use. Android users may also need a Google Play subscription-management action; account deletion must not misleadingly claim that uninstalling or deleting MindForge automatically cancels every store renewal.

Application identity links on retained payment evidence are set null/pseudonymized before final deletion where approved accounting retention requires it. Exact periods and user-facing wording depend on the final Privacy Policy and applicable law.

## 9. Release checklist

- [x] Provider-neutral schema and entitlement projection contract locked.
- [x] Minor-unit money and server-authoritative plan rule locked.
- [x] Razorpay raw-body verification/order-ownership/idempotency contract locked.
- [x] Play backend verification, acknowledgement, RTDN re-query, and token handling contract locked.
- [ ] Configure separate sandbox/test and production credentials.
- [ ] Implement `/api/v1/payment/*` handlers and provider adapters.
- [ ] Add durable queue/retry/reconciliation worker.
- [ ] Test duplicate/out-of-order/invalid Razorpay events.
- [ ] Test Play pending, purchase, renewal, upgrade, restore, hold, expiry, refund, and revoke.
- [ ] Prove both clients receive the same entitlement for the same user.
- [ ] Complete legal/store review for pricing, renewal, cancellation, refunds, deletion, and cross-platform claims.
