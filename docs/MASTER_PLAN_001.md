# Mind-Forge Master Plan 001 — Japanese from zero to real-world proficiency
**Project:** Yample Labs / Mind-Forge • **Selected base:** Mannish2323/Mind-Forge at 38319cc16034602df9728006c0f046eef2ebee41
**Scope:** Web + eventual Android, one verified account, useful daily Japanese, a complete JLPT preparation pathway without false scores or invented curriculum coverage. This is an implementation plan with the first v1 backend slice, not a claim that the entire platform is complete.

## Audit and decisions
| Area | Old mindforge (b4b7c0c) | Selected Mind-Forge (38319cc) | Decision |
|---|---|---|---|
| Product | Mature notebook-inspired UI, icons and Sakura branding | New Next.js 16 scaffold and locked architecture | Preserve approved art/design later, no old code wholesale import |
| Listening | Timer/play toggle only; no audio wired | Audio contract and storage plan, not a working lesson | Real playable clips/device voice, stop/pause and fallback |
| Speaking | Random % with fake feedback | Legacy endpoint placeholder | Local record/replay first; validated scoring later, consent before upload |
| Learning path | Static progress/counts | Legacy pages and placeholder review screen | Server catalog + actual due queue and learner-specific counters |
| SRS | Prototype | Atomic SQL RPC + history/XP ledger in migration 002 | Wire v1 contract, test retries/isolation; no double rewards |
| Auth | Existing Supabase setup | Locked cookie + verified bearer identity and policy gates | One account, no secrets on client, no old project reuse assumption |
| Payment/AI | Old providers and existing web flow | Separate contracts, migrations and scaffolds | No live purchase/API; deliberate provider configuration and payment QA |
| Android | Prototype/wrapper not verified | Native client planned, shared /api/v1 | Build only after API and data contract tests |
| Deployment | Existing separate site | New repo selected by owner | No push, migration, account or live deploy without explicit approval |

## Roadmap and gates
Each phase records source, exact commit, tests, owner QA and a status (planned / source implemented / local verified / staging verified / production verified). A UI control never counts as a working feature.

| Phase | Deliverables / function | Acceptance / current status |
|---|---|---|
| P0 | Product architecture, audit, backward compatibility, source-of-truth decisions | Selected baseline and locked v1 contracts; documented |
| P1 | v1 request envelope, verified cookie/bearer identity, body bounds/strict schema, durable rate limit, read-only current policies/status, atomic review write and due read, JLPT levels | Synthetic PostgreSQL migration+review tests; source implemented in this patch; real environment not verified |
| P2 | Identity & policy routes: session discovery/sign-out, profile/preferences revisions, active policy version/acceptance, account recovery and deletion | Two synthetic accounts; stale policy gate 428; policy drafts remain inactive until real operator approval; planned |
| P3 | Content data pipeline: stable IDs, original or licensed lessons, catalog/item/progress read, sessions/review history, server-owned seeds, versioned corrections | N5 lesson → answer → server review → reopen → due date; no duplicate XP; planned |
| P4 | Daily path, placement/self-assessment, kana writing and reading, vocabulary, grammar, kanji and example sentences | Real completion from API, not fixed %; guided learning for beginners; planned |
| P5 | Listening: authorized/native speaker assets or clearly labeled Japanese device TTS, transcript reveal, repeat and comprehension answer; actual playback status | Audio really plays on supported phone; unavailable voice handled honestly; licensed audio only; planned |
| P6 | Speaking and handwriting: local record/replay, adjustable brush, hiragana/katakana and kanji strokes; assess only validated features | Mic optional; no fake score, no recording upload without consent; fine/thick stroke QA; planned |
| P7 | Structured JLPT N5→N1 and real-life Japanese track | Original reviewed curriculum; N5 complete gate before expanding; mock tests labeled practice, not official calibrated scores; planned |
| P8 | Sakura AI tutor: server-managed provider adapter, fact checking against curated content, explanation, quiz generation review, correction feedback, quota | Server-held key, validated output, explicit provider spend, errors shown honestly; no fake success; planned |
| P9 | Progress, review scheduling and gamification: true streak, XP ledger, mastery, history and opt-in leaderboard | Same learner across web/Android, no duplicate writes or fabricated achievements; planned beyond P1 |
| P10 | Rebuild responsive notebook UI: Home, Today, Learn, Practice, Review, Profile, settings; preserve official mascot/icons after asset audit | Narrow Android layout, accessibility, real error/empty/loading states; only after v1 and migration ready together per architecture; planned |
| P11 | Offline learning: explicitly downloaded licensed lesson packs, versioned queue, deterministic retry after reconnect, clean sign-out | Offline open, no silent data loss, one review per unique event, actual audio asset cache; planned |
| P12 | Native Android app: secure Supabase Auth, shared API, secure token storage, offline pack and safe area/keyboard | Real APK, phone tests, same confirmed account and progress; planned |
| P13 | Billing/entitlement and privacy/security: Razorpay web, Play Billing Android, provider verification/refunds, account deletion, logs/redaction | Verified sandbox providers, no premium from client callbacks, real owner/policy approval and platform compliance; planned |
| P14 | CI/QA, deployment staging and rollback, accessibility/performance, support and observability | Full build, two-user authenticated browser + Android, backup and restore, all gates; planned |

## Beginner curriculum — original proposed structure
N5 foundation: sounds and kana → greetings/introduction → numbers/time → particles は/が/を/に/で → present/past verbs, negatives → food/shops → transit/directions → short daily reading/listening. N4: varied everyday situations, expanded sentence connections and politeness. N3: connected everyday reading/listening and workplace scenarios. N2: more demanding articles, work messages and natural conversation. N1: nuanced written/spoken material, complex inference and register. Speaking/writing are separate practice strands rather than claimed JLPT scored sections. Each unit has reviewable learning objectives, examples, original or licensed audio, answer rationale, and spaced reviews. No invented official word/kanji list; JLPT does not publish a fixed list for each level. Source: [official level summaries](https://www.jlpt.jp/sp/e/about/levelsummary.html), [official FAQ](https://www.jlpt.jp/sp/e/faq/), [test characteristics](https://www.jlpt.jp/sp/e/about/points.html). Keep English default and offer Hinglish explanations, romaji initially with toggle so reading kana is encouraged. A practical track should include short self-introduction, commuting, shops, work etiquette.

## Core learning workflow
```mermaid
flowchart TD
 A[Verified web or Android session] --> B{Current terms/privacy?}
 B -->|No| C[Display exact approved versions]
 C --> D[Explicit accept]
 D --> E[Today: due reviews and next lesson]
 B -->|Yes| E
 E --> F[Original lesson / flashcard / listening]
 F --> G[Show explanation after answer]
 G --> H[Client sends result + unique event UUID]
 H --> I[Server validates auth, policy, content and request]
 I --> J[Atomic DB review function]
 J --> K[History, next review, XP, streak]
 K --> L[Reopen on same account; fetch due at scheduled time]
 L --> E
```
The current patch proves the review write→history/XP→due-read circuit in a disposable PostgreSQL engine, not the full on-device flow.

## Engineering gates
- Use exact base and the locked ARCHITECTURE_V1 / API_CONTRACT_V1 files. The extra due-card response prototype uses explicit card fields and a scoped cursor. Confirm the client DTO before any compatibility guarantee.
- Do not apply migration 002 or later to live Supabase until all coordinating v1 handlers, policy UI, migration, RLS and legacy write cutover are ready. Do not use admin client to read another learner's data. No production policies activated or data copied.
- All API credentials stay server-side; separate Redis REST store per environment and mandatory namespace. No network model/API call during tests. New v1 protected routes fail closed without verified config and policy state.
- Next.js build and TypeScript check, focused ESLint, isolated PostgreSQL tests, then staging tests with two synthetic accounts. Exact physical phone, login and audio proofs before marketing claims.
- No actual paid AI, Supabase project, hosted migration, Vercel deployment, payment, GitHub push, or merge without separate approval.

## Codex handoff prompt
Read MASTER_PLAN_001, ARCHITECTURE_V1, API_CONTRACT_V1, DATABASE_SCHEMA_V1, docs/REBUILD_EVIDENCE and currently pinned commit. Inspect source and tests. Pick the next incomplete gate; implement real server APIs before rebuilding the UI per locked architecture. Extend isolated synthetic tests to prove actual persisted results; never claim fields, clocks, audio, device behavior or live integrations based on a screenshot. Keep original scope, preserve old assets only when exact rights and approval are known. Work in a separate local review checkout, report exact diff and any migration/hosting effect. Do not push, deploy, spend credits, publish policies, or apply hosted SQL until explicitly approved.
