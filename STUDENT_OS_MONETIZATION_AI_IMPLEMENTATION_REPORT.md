# Student OS — Milestone 5: Monetization + AI Coach Implementation Report

**Date:** 2026-12-12  
**Milestone:** 5 — Subscriptions, Razorpay Payments & Webhooks, Entitlements, and AI Coach  
**Status:** Backend & Frontend Implemented and Verified (Live Razorpay & Live AI Provider Testing Blocked by Missing Credentials)

---

## 1. Files Created & Modified

### Backend Files Created
1. `server/src/services/subscription.service.js` — Authoritative INR prepaid plans (`free`, `1_month` ₹99, `3_month` ₹249, `6_month` ₹449), `getUserEntitlement` with automatic expiry reconciliation, `activatePaidSubscription`, and `getSubscriptionHistory`.
2. `server/src/middleware/entitlement.middleware.js` — `attachEntitlement` and `requirePremium` centralized backend access control.
3. `server/src/services/payment.service.js` — Razorpay order creation, HMAC-SHA256 payment signature verification (`crypto.timingSafeEqual`), raw-body webhook signature verification, idempotent payment capture, and amount/currency verification.
4. `server/src/services/aiProvider.service.js` — Swappable AI provider abstraction (`gemini` and `openai` via native `fetch`) with graceful `503`/`502` error handling.
5. `server/src/services/aiCoach.service.js` — Permitted productivity context builder, monthly `AiUsage` quota enforcement (`5` free / `100` premium), and AI Coach chat orchestration.
6. `server/src/validators/payment.validator.js` — `validateCreateOrderBody`, `validateVerifyPaymentBody`.
7. `server/src/controllers/subscription.controller.js` — `getPlans`, `getCurrentSubscription`, `getHistory`.
8. `server/src/controllers/payment.controller.js` — `createOrder`, `verifyPayment`, `handleWebhook`.
9. `server/src/controllers/aiCoach.controller.js` — `getContext`, `sendChatMessage`.
10. `server/src/routes/subscription.routes.js` — `/api/subscriptions/plans`, `/current`, `/history`.
11. `server/src/routes/payment.routes.js` — `/api/payments/webhook` (public, HMAC-verified), `/order`, `/verify`.
12. `server/src/routes/ai.routes.js` — `/api/ai/coach/context`, `/coach/chat`.
13. `server/src/scripts/testMonetizationAndAi.js` — 7-group integration test suite.

### Backend Files Modified
1. `server/src/config/env.js` — Added `config.razorpay` and `config.ai` environment configuration.
2. `server/.env.example` — Documented `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`.
3. `server/src/app.js` — Preserved `req.rawBody` buffer in `express.json({ verify })` for webhook HMAC verification; added `x-razorpay-signature` to CORS allowed headers.
4. `server/src/services/habit.service.js` — Enforced backend 5-active-habit limit for `free` tier in `createHabit`.
5. `server/src/routes/index.js` — Mounted `/subscriptions`, `/payments`, and `/ai`.

### Frontend Files Modified
1. `client/src/services/api.js` — Added `subscriptionsApi`, `paymentsApi`, and `aiApi`.
2. `client/src/pages/AiCoach.jsx` — Connected to `aiApi.getCoachContext()` and `aiApi.chatWithCoach()`, displaying live productivity metrics, monthly quota, provider configuration notice, and privacy notice.
3. `client/src/pages/Settings.jsx` — Connected Pass & Session tab to `subscriptionsApi` and `paymentsApi`, Razorpay Checkout script loader (`checkout.razorpay.com/v1/checkout.js`), payment status feedback, payment history, and `useAuth()` session info.

---

## 2. Pricing & Entitlement Rules

| Plan Code | Price (INR) | Amount (Paise) | Duration | Active Habits Limit | AI Coach Monthly Limit |
|---|---:|---:|---:|---:|---:|
| `free` | ₹0 | `0` | Forever | `5` active habits | `5` requests / month |
| `1_month` | ₹99 | `9900` | `30` days | Unlimited | `100` requests / month |
| `3_month` | ₹249 | `24900` | `90` days | Unlimited | `100` requests / month |
| `6_month` | ₹449 | `44900` | `180` days | Unlimited | `100` requests / month |

- **Expired Subscription Handling:** `getUserEntitlement` checks `Subscription` records where `status: 'active'` and `endsAt <= now`, transitions them to `'expired'`, and reverts `User.subscriptionStatus` to `'free'`.
- **Backend Enforcement:** `createHabit` and `chatWithAiCoach` enforce free-tier limits on the server regardless of UI state, and `requirePremium` middleware is available for any premium-only endpoint.

---

## 3. Payment Lifecycle & Webhook Security

1. **Order Creation (`POST /api/payments/order`):** Rejects unknown fields or client-supplied amounts (`400`). Looks up authoritative `amountPaise` and `INR` currency on the server and records a `Payment` (`status: 'created'`).
2. **Checkout Verification (`POST /api/payments/verify`):** Enforces ownership (`{ razorpayOrderId, userId }`), validates `amount` and `currency`, and verifies `HMAC-SHA256(orderId + "|" + paymentId, keySecret)` using `crypto.timingSafeEqual`. Atomically transitions `Payment` to `captured` and activates/extends `Subscription` inside `runWithOptionalTransaction`. Duplicate verify calls are idempotent (`alreadyCaptured: true`).
3. **Webhooks (`POST /api/payments/webhook`):** Verifies `x-razorpay-signature` against raw request bytes (`req.rawBody`) using `crypto.timingSafeEqual`. Handles `payment.captured`, `order.paid`, and `payment.failed` idempotently while rejecting tampered amounts/currencies (`400`).
4. **No Self-Upgrade:** Clients cannot activate premium without a valid server-verified signature or valid webhook signature.

---

## 4. AI Coach Architecture & Usage Limits

- **Provider Abstraction:** `server/src/services/aiProvider.service.js` supports `gemini` (default `gemini-2.0-flash`) and `openai` via `AI_PROVIDER`, `AI_API_KEY`, and `AI_MODEL` environment variables.
- **Data Privacy:** Prompts include only the student's first name, timezone, week bounds, today's productivity score, active habit count, weekly habit/task/focus counts, and XP level. Passwords, emails, tokens, and private notes are never sent.
- **Usage Tracking (`AiUsage`):** Tracks `requestCount`, `promptTokens`, `completionTokens`, and `tokenEstimate` per `(userId, YYYY-MM)` in the user's timezone. Failed provider calls (`503`/`502`) do **not** increment `requestCount`.

---

## 5. Verification Results

| Check | Scope | Result |
|---|---|---|
| `node -c` on all 17 Milestone 5 server files | Backend syntax check | **PASS** |
| `node server/src/scripts/testMonetizationAndAi.js` (Host) | Plans, order creation, HMAC payment verify, rawBody webhooks, duplicate/failed webhooks, expiry, 5-habit free limit, AI quota & 503 error handling | **7/7 PASS** (0 failed) |
| `node server/src/scripts/testGamification.js` (Host) | Gamification regression | **13/13 PASS** |
| `node server/src/scripts/testTrackingEngine.js` (Host) | Focus, analytics & heatmap regression | **17/17 PASS** |
| `node server/src/scripts/testTasks.js` (Host) | Task management regression | **16/16 PASS** |
| `node server/src/scripts/testHabitCrud.js` (Host) | Habit CRUD regression | **18/18 PASS** |
| `node server/src/scripts/testHabitCheckin.js` (Host) | Habit check-in regression | **16/16 PASS** |
| `node server/src/scripts/testAuth.js` | Auth regression | **38/38 PASS** |
| `npm --prefix client run lint` (`oxlint`) | Frontend lint across 39 files | **0 errors** (1 pre-existing warning in `src/context/AuthContext.jsx`; 0 warnings in Milestone 5 files) |
| `npm --prefix client run build` (`vite build`) | Frontend production bundle | **PASS** (`dist/assets/index-BPT32f81.js` built in 603ms) |

---

## 6. Missing Credentials & Known Blockers

1. **Live Razorpay Checkout & Live Webhooks Not Tested:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` are not populated in `server/.env`. Order creation in dev falls back to `test_unconfigured` order IDs, and HMAC verification/webhook tests used ephemeral in-memory test secrets. Live Razorpay API and Checkout modal end-to-end testing require real Razorpay test/live keys.
2. **Live AI Provider Calls Not Tested:** `AI_API_KEY` (or `GEMINI_API_KEY` / `OPENAI_API_KEY`) is not populated in `server/.env`. `POST /api/ai/coach/chat` cleanly returns `503 AI_PROVIDER_NOT_CONFIGURED` when called without a key; quota enforcement (`5/month` free vs `100/month` premium) was verified using a stubbed completion function.
3. **Interactive Browser E2E Not Run:** Chrome remote debugging (`DevToolsActivePort`) is unavailable in this environment.
