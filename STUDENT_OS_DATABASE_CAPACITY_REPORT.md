# Student OS — MongoDB Storage Capacity & Growth Report

**Date:** 2026-12-12  
**Project Path:** `E:\SAAS`  
**Scope:** Read-only audit of all 13 Mongoose models, actual local `student_os` baseline measurements, BSON/index size estimates, 1k/10k/100k user projections, and non-destructive archival policies.

---

## 1. Actual Local Database Measurements (Observed Baseline)

Measured directly against local MongoDB `student_os` via `db.stats()` and `collStats` (after test suites cleaned up synthetic records):

- **Database:** `student_os`
- **Collections:** `13`
- **Documents (`objects`):** `0` (empty baseline — no representative populated dataset exists locally)
- **Logical `dataSize`:** `0` bytes
- **WiredTiger `storageSize` (empty pre-allocation):** `151,552` bytes (~148 KB)
- **Total `indexSize` (empty index headers):** `1,032,192` bytes (~1.01 MB)
- **Total Allocated Size (`storageSize + indexSize`):** `1,183,744` bytes (~1.13 MB)

> **Important Note:** Because the local database contains `0` documents, per-document sizes and multi-user storage projections below are **engineering estimates** derived from each Mongoose model's actual fields, data types, and index counts—not measured from live production data.

---

## 2. Collection, Schema & Index Inventory (All 13 Models)

| # | Model | Collection | Schema Paths | Actual `nindexes` (incl. `_id`) | Est. Raw BSON / Doc | Est. Index Overhead / Doc | Growth Pattern |
|---:|---|---|---:|---:|---:|---:|---|
| 1 | `User` | `users` | 29 | 6 | ~550 B | ~270 B | Per signup (static) |
| 2 | `Habit` | `habits` | 27 | 7 | ~480 B | ~315 B | Slow (5–8/user) |
| 3 | `HabitLog` | `habitlogs` | 14 | 8 | ~260 B | ~360 B | **Daily (Unbounded)** |
| 4 | `Goal` | `goals` | 21 | 6 | ~420 B | ~270 B | Slow (2–4/user/yr) |
| 5 | `Task` | `tasks` | 16 | 10 | ~340 B | ~450 B | **Daily (Unbounded)** |
| 6 | `FocusSession` | `focussessions` | 18 | 9 | ~360 B | ~405 B | **Daily (Unbounded)** |
| 7 | `ActivityEvent` | `activityevents` | 10 | 8 | ~260 B | ~360 B | **Daily (Unbounded)** |
| 8 | `XpLedger` | `xpledgers` | 11 | 7 | ~280 B | ~315 B | **Daily (Unbounded, Immutable)** |
| 9 | `UserAchievement` | `userachievements` | 10 | 4 | ~240 B | ~180 B | Bounded (max ~12/user) |
| 10 | `Friendship` | `friendships` | 9 | 7 | ~220 B | ~315 B | Slow (social graph) |
| 11 | `Subscription` | `subscriptions` | 22 | 7 | ~420 B | ~315 B | Per purchase/renewal |
| 12 | `Payment` | `payments` | 15 | 5 | ~320 B | ~225 B | Per checkout attempt |
| 13 | `AiUsage` | `aiusages` | 11 | 4 | ~200 B | ~180 B | **Monthly** (1/user/mo) |

*Note:* Index overhead is estimated conservatively at `~45 B` per index entry (`nindexes` includes `_id`). WiredTiger storage estimates below apply `0.55x` compression on BSON data and `0.75x` prefix compression on indexes.

---

## 3. Unbounded Historical Growth Analysis

Five collections grow **daily without any built-in TTL or size cap**:
1. **`xpledgers`** — Append-only ledger; every habit check-in, task completion, reversal, focus block, and achievement adds a permanent document.
2. **`activityevents`** — Every completed habit, task, focus session, or milestone creates a canonical event.
3. **`habitlogs`** — One document per habit per scheduled day.
4. **`tasks`** — Daily planner items accumulate indefinitely.
5. **`focussessions`** — Every started, completed, or discarded focus block is retained permanently.

---

## 4. Storage Projections (1-Year Horizon)

### Usage Assumptions (Blended Across Registered Users)
- **30% active regular students** (~5–6 habit check-ins/day, ~3 tasks/day, ~1.5 focus sessions/day, ~8 XP/Activity entries/day) + **70% casual/churned students** (~10% of active volume).
- **Blended 1-year document count per registered user (~2,938 docs/user/year):**
  - `xpledgers`: `900` docs | `activityevents`: `850` docs | `habitlogs`: `600` docs | `tasks`: `350` docs | `focussessions`: `220` docs
  - Low-volume collections (`users`, `habits`, `goals`, `userachievements`, `friendships`, `subscriptions`, `payments`, `aiusages`): `~18` docs combined.
- **Estimated 1-year footprint per registered user:**
  - **Logical (Uncompressed BSON + Indexes):** `~1.88 MB / user / year`
  - **WiredTiger Compressed (Data × 0.55 + Index × 0.75):** `~1.22 MB / user / year`

### Capacity Table

| Registered Users | Est. Total Documents (1 Yr) | Logical Size (Uncompressed Data + Indexes) | Est. WiredTiger Storage (Compressed) | MongoDB Atlas M0 Free (512 MB) Fit? | Recommended Atlas Tier |
|---:|---:|---:|---:|---|---|
| **1,000** | ~2.94M | ~1.88 GB | **~1.22 GB** | **No** (exceeds 512 MB after ~4 months) | M10 (10–20 GB) or Flex |
| **10,000** | ~29.38M | ~18.8 GB | **~12.2 GB** | **No** | M10 / M20 (20–40 GB) |
| **100,000** | ~293.8M | ~188 GB | **~122 GB** | **No** | M30 / M40+ (150–250 GB + Archival) |

> **Atlas Free (M0 — 512 MB) Verdict:** M0 is strictly suitable for development, staging, or an early beta of **~300–400 blended users** over 1 year (or ~1,000 brand-new users for their first ~2–3 months). **100,000 users cannot fit in MongoDB Atlas Free.**

---

## 5. Largest Storage Risks & Non-Destructive Retention / Archival Policies

1. **Redundant Index Bloat (`tasks`: 10 indexes, `focussessions`: 9, `habitlogs`: 8, `activityevents`: 8):**
   - Several single-field `index: true` declarations (such as `userId: 1` alone) are already covered by compound indexes starting with `userId: 1`. Removing redundant prefix indexes can cut index storage and write amplification by **~25–35%** without changing queries.
2. **Cold Archival Without Deleting User Data:**
   - **`activityevents` (> 13 months):** Keep current + previous calendar year hot for Yearly Heatmap queries; roll up older years into a compact `YearlyActivityArchive` document (or cold S3/R2 JSONL/Parquet).
   - **`xpledgers` (> 12 months):** Snapshot older net XP into a periodic `XpCheckpoint` record and archive granular older ledger rows to cold object storage so audit history is preserved without bloating hot WiredTiger RAM/indexes.
   - **`habitlogs`, `tasks` (completed), `focussessions` (> 12 months):** Archive granular records older than 12 months to cold storage while keeping aggregated lifetime stats on the user summary/profile.
3. **Atlas Online Archive (M10+):** On paid Atlas tiers, enable **MongoDB Atlas Online Archive** on `activityevents`, `xpledgers`, and `habitlogs` partitioned by `createdAt` > 365 days—allowing federated read access without keeping multi-year cold data in hot NVMe storage.
