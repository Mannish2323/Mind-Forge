# Mind-Forge UI review — notebook design
Base: 807f5471ef2d7916a3c31f2a4d770d797961c1c0 (review/master-plan-001-p1). Owner asked for a professional senior-developer UI rebuild and requested images before any push.

## Design system
- Warm paper, Sakura coral, ink, mint and gold; strong typography, Japanese glyphs, purposeful spacing and restrained cards.
- Reuses exact existing publicly tracked MindForge brand icon and Sakura avatar from the owner's older repository Mannish2323/mindforge commit b4b7c0cf98dfba97f131eda2e2cfb7c7b63a9c7f; no new image generation or external asset upload. Existing mascot artwork is not a new asset-rights claim.
- Desktop sidebar and responsive mobile top/bottom navigation, semantic landmarks, active page ARIA, accessible button labels, keyboard focus, reduced-motion preferences and safe-area padding.
- Shared components and tokens; no oversized CSS frameworks or new runtime dependencies.

## Implemented UI
- Landing, login/signup/recovery/reset, dashboard, learning shelf, vocabulary/kanji/grammar/kana/JLPT, review, profile and membership screens.
- 25 original beginner practice questions with meaningful answer grading and session result, explicitly local/not account progress. Optional Japanese device TTS is clearly labeled and disabled when unavailable. Handwriting draws actual ink, adjustable width, undo and clear; no fake stroke-order score.
- Review UI consumes the existing v1 due/submission endpoints. Response schema validation; loading, auth, email, consent configuration, service error and successful zero are different states. Retry uses the same event ID and body, including on reload if the card revision still matches. XP and schedule shown only after a valid server response; no local XP is awarded.
- Dashboard due count is verified from API or shown as unavailable, XP/streak/level are distinctly pending. No fictional profile data or payment buttons. Profile uses the verified authenticated user; sign-out uses the SDK.
- Auth forms wired to the existing Supabase SDK, remain unavailable honestly without config, validate inputs, use provider-confirmed outcomes, fixed internal callback destinations, and protect pricing/reset routes. Next 16 proxy convention replaces the old middleware filename; existing product routes remain protected. Email delivery, signed-in staging QA, active policy acceptance and membership backend are not proven.

## Scope and release gate
This is a review-only UI candidate, requested by the owner ahead of the full v1 implementation. No SQL, v1 backend, policies, payment providers, production settings or existing learning data changed. It does not change ARCHITECTURE_V1's production cutover gate or claim the legacy route bridges are production ready. Production remains blocked until the full coordinating v1 migration, identity/consent, catalog, payments and staging verification are complete. No GitHub push or deployment until the owner approves the exact patch.

## Browser tests (isolated, synthetic)
Actual local headless Chromium screenshots at 390×844 and 1440×900 using a disposable fixture wrapper, not a deployed site or real subscriber state. The screenshots sent to the owner used a synthetic learner and one due vocabulary card; real metrics were not fabricated. Landing, dashboard, review reveal, learning shelf, login and desktop rendered; zero JS page errors and no horizontal overflow at tested widths. Dev indicator visible in early screenshot only; not a production feature.
- Review: authenticated success with zero, service unavailable, authentication required, policy configuration pending, and policy acceptance required rendered distinctly.
- One failed review submission then page reload and retry kept the exact event ID/body; mock later confirmed 7 XP and a verified zero queue.
- Local kana quiz answer checking and next controls worked.
- Handwriting brush 4 vs 20 pixels verified on actual browser canvas, undo removed thick line and preserved fine line.
- Auth form disabled actual submit with missing config.
Actual Supabase session, real provider calls, email, audio playback/voice availability, and physical Android behavior remain unverified.

### Reproduce on a disposable local checkout only
Never enable a fixture on a hosted or credential-configured environment. The production patch contains no fixture route or auth bypass. Copy the test-only fixture from tests/fixtures/ui-review-fixture.tsx to temporary src/app/ui-review-fixture/[screen]/page.tsx in a disposable checkout. Use an empty environment (no .env.local or secrets) and bind Next development server only to 127.0.0.1:3124. The browser script intercepts solely local review API calls, not real Supabase. Use a local Playwright browser installation or supply CHROMIUM_BIN and CHROMIUM_ARGS_JSON as needed. Run node tests/ui-browser.mjs after the server starts. Remove the temporary fixture route before any production build or Git commit. Test fixture under tests/ is not routable.

## Final verification
P1 backend regression: all 6 test groups passed. TypeScript no-emit and focused ESLint passed (zero warnings in final check). Final Next.js production build passed after forcing dynamic rendering for protected, authenticated pages; all protected routes are dynamic, and no temporary fixture route appears in the build manifest. The source-only fixture and test scripts remain under tests/. No live account, server database or billing service was invoked. No publication or deployment performed.
