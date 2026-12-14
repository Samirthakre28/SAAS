# Student OS — MongoDB Atlas & Render Deployment Check Report

**Date:** 2026-12-12  
**Project Path:** `E:\SAAS`  
**Scope:** Read-only inspection of backend MongoDB configuration, indexes, replica-set transaction compatibility, `render.yaml`, and `server/.env.example`.

---

## 1. Current MongoDB Configuration

| Component | File | Behavior Observed |
|---|---|---|
| Environment Loader | `server/src/config/env.js` | Loads `.env` / `server/.env`. Reads `MONGO_URI` and `JWT_SECRET`. In `NODE_ENV=production`, throws a fatal startup error if `MONGO_URI` or `JWT_SECRET` is missing. `mongoUri` defaults to `''` (no hardcoded `localhost` or `127.0.0.1`). |
| Database Connector | `server/src/config/db.js` | Connects via `mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000, autoIndex: true })`. Masks credentials via `maskMongoUri()` before logging. On connection failure, logs masked error and returns `null` so `/api/health` remains responsive and reports `database.connected: false`. |
| Server Startup & Shutdown | `server/server.js` | Calls `await connectDB()` before `app.listen(config.port)`. Handles `SIGINT` and `SIGTERM` by closing the HTTP server first, then calling `await disconnectDB()`, with a `10s` forced-exit fallback timer. |
| Health Endpoint | `server/src/controllers/health.controller.js` | `GET /api/health` returns `200` with `database.status` and `database.connected` from `getDBStatus()`. |
| Transaction Helper | `server/src/utils/dbTransaction.js` | Probes `mongoose.connection.db.admin().command({ hello: 1 })` for `info?.setName \|\| info?.msg === 'isdbgrid'`. Executes `session.withTransaction(...)` on replica sets (MongoDB Atlas) and falls back to compensating rollback on standalone `mongod`. |

---

## 2. Required Production Environment Variables (`render.yaml` & `server/.env.example`)

All variable names in `render.yaml` and `server/.env.example` match the backend code (`env.js`, `token.js`, `payment.service.js`, `aiProvider.service.js`):

| Variable | In `render.yaml` | In `server/.env.example` | Production Requirement |
|---|---|---|---|
| `NODE_ENV` | `production` | `development` | Must be `production` on Render |
| `PORT` | `5000` | `5000` | Render sets `PORT` automatically or uses `5000` |
| `MONGO_URI` | `sync: false` | `mongodb://127.0.0.1:27017/student_os` | Set to MongoDB Atlas SRV URI targeting `/student_os` |
| `JWT_SECRET` | `sync: false` | Placeholder | Strong 32+ char secret |
| `JWT_EXPIRES_IN` | Optional (`7d` default) | `7d` | Optional; defaults to `7d` |
| `CLIENT_URL` | `sync: false` | `http://localhost:5173` | Set to exact Vercel frontend URL (e.g. `https://your-app.vercel.app`) |
| `COOKIE_SAME_SITE` | `none` | `lax` | Must be `none` for cross-origin Vercel <-> Render `HttpOnly` cookies |
| `RAZORPAY_KEY_ID` | `sync: false` | Empty | Required for live/test Razorpay checkout |
| `RAZORPAY_KEY_SECRET` | `sync: false` | Empty | Required for payment signature verification |
| `RAZORPAY_WEBHOOK_SECRET` | `sync: false` | Empty | Required for webhook verification |
| `AI_PROVIDER` | `gemini` | `gemini` | `gemini` or `openai` |
| `AI_API_KEY` | `sync: false` | Empty | Required for live AI Coach responses |
| `AI_MODEL` | `gemini-2.0-flash` | `gemini-2.0-flash` | Model identifier |

---

## 3. Atlas Compatibility Findings

1. **No Hardcoded Localhost MongoDB URI:** `Select-String` across `server/src/` and `server/server.js` confirmed zero hardcoded `mongodb://127.0.0.1` or `mongodb://localhost` URIs in application code (only in test scripts' ephemeral HTTP `server.listen(0, '127.0.0.1')` and `env.js`'s `CLIENT_URL` dev fallback).
2. **Replica-Set Transactions Ready:** MongoDB Atlas clusters (including M0) are replica sets (`setName` returned by `hello: 1`). `runWithOptionalTransaction` will automatically use real `session.withTransaction(...)` on Atlas for Habit check-ins, Task completions, Achievement unlocks, and Razorpay payment captures.
3. **Credential Masking:** `maskMongoUri()` strips `username:password@` from SRV and standard connection strings in startup logs and runtime error logs.
4. **Indexes Verified (`verifySchemas.js`):** All 12 core V1 models compiled cleanly with 0 errors and all expected unique/compound indexes (`User`, `Habit`, `HabitLog`, `Goal`, `Task`, `FocusSession`, `ActivityEvent`, `XpLedger`, `Friendship`, `Subscription`, `Payment`, `AiUsage`). `UserAchievement` (added in Milestone 4) also declares its unique `(userId, achievementKey)` index in `server/src/models/UserAchievement.js`.

---

## 4. Issues / Considerations Before Production Deployment

1. **Required Secret & Origin Configuration on Render:** `MONGO_URI`, `JWT_SECRET`, and `CLIENT_URL` are marked `sync: false` in `render.yaml` and must be populated in Render's Environment tab before the service can connect to Atlas and allow Vercel CORS requests.
2. **Duplicate Index Warnings (Non-Blocking):** `Friendship.js` (`pairHash`) and `Payment.js` (`razorpayOrderId`) declare `unique: true` both on the schema field and via `schema.index(...)`, producing Mongoose startup warnings. Non-blocking, but worth cleaning up later.
3. **Atlas Cold-Start Timeout (Minor):** `server/src/config/db.js` sets `serverSelectionTimeoutMS: 5000`. On an Atlas M0 free-tier cluster waking from idle, `10000`ms can be more forgiving if cold-start selection exceeds 5 seconds.
4. **`verifySchemas.js` Missing `UserAchievement`:** `verifySchemas.js` checks the original 12 V1 models and does not yet list `UserAchievement` (added in Milestone 4).

---

## 5. Checks Run & Actual Results

- **`node server/src/scripts/verifySchemas.js`:** **PASS** — All 12 V1 models compiled and verified with **0 errors**.
- **`Select-String` localhost/URI scan across `server/src/` and `server/server.js`:** **PASS** — Zero hardcoded MongoDB URIs found.

---

## 6. Exact Next Deployment Steps

1. **MongoDB Atlas:** Create a cluster, create a database user, allow Render network access in Atlas Network Access, and copy the SRV connection string targeting database `/student_os`.
2. **Render (Backend):** Connect `https://github.com/Samirthakre28/SAAS.git` to Render using `render.yaml`, set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` (your Vercel URL), and (when ready) `RAZORPAY_*` and `AI_API_KEY`.
3. **Verify Backend Health:** Open `https://<your-render-service>.onrender.com/api/health` and confirm `{ "success": true, "database": { "connected": true } }`.
4. **Vercel (Frontend):** Deploy `client/` with `VITE_API_URL=https://<your-render-service>.onrender.com/api`, then test registration, login, browser refresh, and core flows end-to-end.
