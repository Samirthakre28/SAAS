# Student OS — V1 Database Architecture & Schema Design

> **Document Version:** 1.0.0  
> **Status:** Proposal for Phase 1 Database Foundation  
> **System Stack:** Node.js (ESM), Express, MongoDB 6+, Mongoose 8/9  
> **Source of Truth:** Student OS PRD v1.0 & Authoritative Technical Blueprint

---

## 1. Final V1 Collection List

In the Student OS Technical Blueprint, 13 logical entities were initially outlined. In this physical schema design for V1, we finalize **12 core MongoDB collections**:

| # | Collection Name | Mongoose Model | Primary Purpose | Scope in V1 |
|---|---|---|---|---|
| 1 | `users` | `User` | Student profile, credentials, timezone, and visibility settings | **P0 (Critical)** |
| 2 | `habits` | `Habit` | Habit configuration, cadence, scheduled weekdays, and targets | **P0 (Critical)** |
| 3 | `habit_logs` | `HabitLog` | Daily habit execution record per local scheduled date | **P0 (Critical)** |
| 4 | `goals` | `Goal` | 30/90/180-day milestone goals linked to habits and tasks | **P0 (Critical)** |
| 5 | `tasks` | `Task` | Daily planner tasks with priority, due date, and habit/goal links | **P0 (Critical)** |
| 6 | `focus_sessions` | `FocusSession` | Pomodoro (25/5) and custom timer records with duration validation | **P0 (Critical)** |
| 7 | `activity_events` | `ActivityEvent` | Canonical immutable stream of student actions (Heatmap & Analytics) | **P0/P1 (Core)** |
| 8 | `xp_ledger` | `XpLedger` | Append-only financial-grade audit ledger for gamification XP points | **P1 (Gamification)** |
| 9 | `friendships` | `Friendship` | Social connections, friend requests, and blocking mechanism | **P1 (Social)** |
| 10 | `subscriptions` | `Subscription` | Prepaid access passes (Free, 1-mo ₹99, 3-mo ₹249, 6-mo ₹449) | **P1 (Monetization)** |
| 11 | `payments` | `Payment` | Immutable payment audit trail, Razorpay orders, and signatures | **P1 (Monetization)** |
| 12 | `ai_usage` | `AiUsage` | Monthly token and request meter for AI Personal Coach | **P2 (AI Quota)** |

### Resolution of the 13 vs 12 Entities Discrepancy
- **Omitted Entities:** `challenges` and `challenge_members` (Group Challenges).
- **Justification:** PRD Section 13 (*MVP scope and release priorities*) and Appendix A explicitly designate group challenges as **P2 / Post-MVP**. Creating MongoDB schemas and managing index overhead for features not shipping in V1 introduces unnecessary maintenance drag. Group challenges can be added seamlessly in V2 via two additional collections without altering any V1 collections.

---

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    User ||--o{ Habit : "owns (1:N)"
    User ||--o{ HabitLog : "logs (1:N)"
    User ||--o{ Goal : "sets (1:N)"
    User ||--o{ Task : "plans (1:N)"
    User ||--o{ FocusSession : "records (1:N)"
    User ||--o{ ActivityEvent : "generates (1:N)"
    User ||--o{ XpLedger : "earns (1:N)"
    User ||--o{ Friendship : "requests/receives (1:N)"
    User ||--o{ Subscription : "subscribes (1:N)"
    User ||--o{ Payment : "transacts (1:N)"
    User ||--o{ AiUsage : "consumes (1:N)"

    Habit ||--o{ HabitLog : "daily status (1:N)"
    Goal ||--o{ Habit : "connected to (0:N)"
    Goal ||--o{ Task : "targets (0:N)"
    Habit ||--o{ Task : "executes (0:N)"
    Task ||--o{ FocusSession : "focused on (0:N)"

    ActivityEvent ||--o| XpLedger : "triggers idempotently (1:1)"
```

---

## 3. Complete Schema Specifications

### 3.1 `users` Collection (`User.js`)

Represents the core student account, authentication identity, and timezone preference.

```javascript
// Logical Mongoose Schema Definition
const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [24, 'Username cannot exceed 24 characters'],
      match: [/^[a-z0-9_]+$/, 'Username can only contain alphanumeric characters and underscores']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email address']
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false // Never exposed in queries by default
    },
    displayName: {
      type: String,
      required: [true, 'Display name is required'],
      trim: true,
      minlength: [2, 'Display name must be at least 2 characters'],
      maxlength: [50, 'Display name cannot exceed 50 characters']
    },
    avatarUrl: {
      type: String,
      default: '',
      trim: true
    },
    bio: {
      type: String,
      default: '',
      trim: true,
      maxlength: [200, 'Bio cannot exceed 200 characters']
    },
    timezone: {
      type: String,
      required: [true, 'Timezone is required'],
      default: 'Asia/Kolkata', // Default to India primary market
      trim: true
    },
    role: {
      type: String,
      enum: ['student', 'admin'],
      default: 'student',
      required: true
    },
    visibility: {
      type: String,
      enum: ['private', 'friends_only', 'public'],
      default: 'private',
      required: true
    },
    preferences: {
      focusAreas: {
        type: [String],
        enum: ['study', 'fitness', 'skills', 'health', 'personal'],
        default: ['study']
      },
      theme: {
        type: String,
        enum: ['dark', 'light', 'system'],
        default: 'dark'
      },
      weekStartsOn: {
        type: String,
        enum: ['monday', 'sunday'],
        default: 'monday'
      },
      leaderboardOptIn: {
        type: Boolean,
        default: true
      },
      notificationsEnabled: {
        type: Boolean,
        default: true
      }
    },
    subscriptionStatus: {
      type: String,
      enum: ['free', 'premium', 'grace_period'],
      default: 'free',
      required: true
      // NOTE: Strictly an unauthoritative read-cache for fast JWT embedding and query filtering.
      // Authoritative access rights are ALWAYS determined by active validity dates in `subscriptions`.
    },
    currentSubscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
      default: null
    },
    isActive: {
      type: Boolean,
      default: true
    },
    isEmailVerified: {
      type: Boolean,
      default: false
    },
    lastLoginAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);
```

#### User Indexes & Query Patterns
- `users.createIndex({ username: 1 }, { unique: true })` — Exact username search for friend discovery; login via username.
- `users.createIndex({ email: 1 }, { unique: true })` — Unique auth identity lookup.
- `users.createIndex({ subscriptionStatus: 1, 'preferences.leaderboardOptIn': 1 })` — Filter for weekly leaderboard ranking candidate pool.

---

### 3.2 `habits` Collection (`Habit.js`)

Represents a recurring routine configured by the student.

```javascript
const habitSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    title: {
      type: String,
      required: [true, 'Habit title is required'],
      trim: true,
      minlength: [1, 'Title cannot be empty'],
      maxlength: [120, 'Title cannot exceed 120 characters']
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters']
    },
    category: {
      type: String,
      required: true,
      lowercase: true,
      enum: ['study', 'fitness', 'skills', 'health', 'personal', 'custom'],
      default: 'study'
    },
    scheduleType: {
      type: String,
      required: true,
      enum: ['daily', 'weekdays', 'custom_weekly'],
      default: 'daily'
    },
    selectedWeekdays: {
      type: [Number], // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
      default: [1, 2, 3, 4, 5],
      validate: {
        validator: (days) => Array.isArray(days) && days.every(d => d >= 0 && d <= 6),
        message: 'selectedWeekdays must contain integers 0 through 6'
      }
    },
    targetValue: {
      type: Number,
      required: true,
      default: 1,
      min: [0, 'Target value cannot be negative']
    },
    targetUnit: {
      type: String,
      required: true,
      trim: true,
      default: 'boolean', // 'boolean', 'minutes', 'pages', 'litres', 'sessions'
      maxlength: 30
    },
    startDate: {
      type: String, // Stored as local date YYYY-MM-DD
      required: true
    },
    endDate: {
      type: String, // Optional local date YYYY-MM-DD
      default: null
    },
    color: {
      type: String,
      default: '#10B981', // Emerald-500
      match: [/^#([A-Fa-f0-9]{6})$/, 'Color must be a valid 6-character hex code']
    },
    icon: {
      type: String,
      default: 'check-circle',
      trim: true
    },
    reminderTime: {
      type: String, // Format "HH:mm" in user local time (e.g. "07:30")
      default: null
    },
    status: {
      type: String,
      required: true,
      enum: ['active', 'paused', 'archived'],
      default: 'active'
    },
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Goal',
      default: null
    },
    sortOrder: {
      type: Number,
      default: 0
    }
  },
  { timestamps: true }
);
```

#### Habit Indexes & Query Patterns
- `habits.createIndex({ userId: 1, status: 1, sortOrder: 1 })` — High-frequency query to populate the Today checklist and Habit Library.
- `habits.createIndex({ userId: 1, goalId: 1 }, { sparse: true })` — Fetch habits connected to a specific milestone goal.

---

### 3.3 `habit_logs` Collection (`HabitLog.js`)

Records daily habit outcomes per user local calendar date.

```javascript
const habitLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    habitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Habit',
      required: true,
      index: true
    },
    scheduledDate: {
      type: String, // Strict format YYYY-MM-DD representing user's local date
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'scheduledDate must follow YYYY-MM-DD format']
    },
    status: {
      type: String,
      required: true,
      enum: ['completed', 'missed', 'skipped', 'pending'],
      default: 'pending'
    },
    actualValue: {
      type: Number,
      default: 0,
      min: [0, 'Actual value cannot be negative']
    },
    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Note cannot exceed 500 characters']
    },
    completedAt: {
      type: Date,
      default: null // UTC timestamp of actual check-in button press
    }
  },
  { timestamps: true }
);
```

#### HabitLog Indexes & Query Patterns
- `habit_logs.createIndex({ habitId: 1, scheduledDate: 1 }, { unique: true })` — **Critical idempotency constraint:** Prevents duplicate logs for the same habit on the same date.
- `habit_logs.createIndex({ userId: 1, scheduledDate: 1, status: 1 })` — Daily view aggregation and weekly adherence score denominator/numerator calculation.
- `habit_logs.createIndex({ habitId: 1, scheduledDate: -1 })` — Streak calculation engine walking backwards from yesterday/today.

---

### 3.4 `goals` Collection (`Goal.js`)

Represents 30, 90, or 180-day milestone goals.

```javascript
const goalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    title: {
      type: String,
      required: [true, 'Goal title is required'],
      trim: true,
      minlength: [1, 'Title cannot be empty'],
      maxlength: [150, 'Title cannot exceed 150 characters']
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters']
    },
    category: {
      type: String,
      required: true,
      enum: ['study', 'fitness', 'skills', 'health', 'personal', 'custom'],
      default: 'study'
    },
    durationDays: {
      type: Number,
      enum: [30, 90, 180],
      default: 30
    },
    startDate: {
      type: String, // YYYY-MM-DD
      required: true
    },
    endDate: {
      type: String, // YYYY-MM-DD
      required: true
    },
    targetMetric: {
      type: Number,
      required: true,
      min: [1, 'Target metric must be at least 1']
    },
    currentMetric: {
      type: Number,
      default: 0,
      min: [0, 'Current metric cannot be negative']
    },
    unit: {
      type: String,
      default: 'count', // e.g. "hours", "chapters", "sessions"
      maxlength: 30
    },
    status: {
      type: String,
      required: true,
      enum: ['active', 'completed', 'paused', 'archived'],
      default: 'active'
    },
    progressPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    }
  },
  { timestamps: true }
);
```

#### Goal Indexes & Query Patterns
- `goals.createIndex({ userId: 1, status: 1 })` — List active goals on Dashboard and Goals page.

---

### 3.5 `tasks` Collection (`Task.js`)

Represents items planned for the Daily Planner (Today, Upcoming, Completed).

```javascript
const taskSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Goal',
      default: null
    },
    habitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Habit',
      default: null
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      minlength: [1, 'Task title cannot be empty'],
      maxlength: [180, 'Task title cannot exceed 180 characters']
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters']
    },
    scheduledDate: {
      type: String, // Local date YYYY-MM-DD for which the task is scheduled
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'scheduledDate must follow YYYY-MM-DD format']
    },
    dueTime: {
      type: String, // Optional "HH:mm" local time
      default: null
    },
    priority: {
      type: String,
      required: true,
      enum: ['urgent_important', 'high', 'medium', 'low'],
      default: 'medium'
    },
    category: {
      type: String,
      enum: ['study', 'fitness', 'skills', 'health', 'personal', 'custom'],
      default: 'study'
    },
    estimatedDurationMinutes: {
      type: Number,
      default: 25,
      min: [5, 'Duration must be at least 5 minutes'],
      max: [720, 'Duration cannot exceed 12 hours']
    },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'in_progress', 'completed', 'cancelled'],
      default: 'pending'
    },
    completedAt: {
      type: Date,
      default: null // UTC timestamp
    }
  },
  { timestamps: true }
);
```

#### Task Indexes & Query Patterns
- `tasks.createIndex({ userId: 1, scheduledDate: 1, status: 1 })` — Daily Planner Today view; sorts active tasks by priority.
- `tasks.createIndex({ userId: 1, status: 1, priority: 1 })` — Upcoming task triage view.
- `tasks.createIndex({ userId: 1, goalId: 1 }, { sparse: true })` — Goal drill-down showing associated tasks.

---

### 3.6 `focus_sessions` Collection (`FocusSession.js`)

Records focused work blocks executed by the student with strict server-side validation and anti-manipulation guardrails.

```javascript
const focusSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null
    },
    sessionToken: {
      type: String, // UUID generated on session start to guarantee duplicate finish protection
      required: true,
      unique: true
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: [100, 'Label cannot exceed 100 characters'],
      default: 'Deep Work'
    },
    mode: {
      type: String,
      enum: ['pomodoro_25', 'pomodoro_50', 'custom', 'stopwatch'],
      default: 'pomodoro_25'
    },
    startedAt: {
      type: Date,
      required: true // Timestamp recorded strictly by server on POST /api/focus/start
    },
    endedAt: {
      type: Date,
      default: null // Timestamp recorded strictly by server on POST /api/focus/finish
    },
    targetDurationSeconds: {
      type: Number,
      required: true,
      min: [180, 'Minimum session target is 180 seconds (3 minutes)'],
      max: [10800, 'Maximum session target is 10,800 seconds (3 hours)']
    },
    actualDurationSeconds: {
      type: Number,
      default: 0,
      min: [0, 'Duration cannot be negative'],
      max: [10800, 'Single session duration cannot exceed 10,800 seconds (3 hours)']
    },
    localDate: {
      type: String, // YYYY-MM-DD local date of startedAt in user's timezone
      required: true
    },
    status: {
      type: String,
      required: true,
      enum: ['in_progress', 'completed', 'discarded'],
      default: 'in_progress'
    },
    isValidForScoring: {
      type: Boolean,
      default: false // Set to true only if actualDurationSeconds >= 180 and status === 'completed'
    }
  },
  { timestamps: true }
);
```

#### FocusSession Validation & Anti-Manipulation Rules
1. **Server-Generated Timestamps:** The server assigns `startedAt = new Date()` when the timer starts (`POST /api/focus/start`) and returns the `sessionToken`.
2. **Server Duration Computation:** On `POST /api/focus/finish`, the server records `endedAt = new Date()` and calculates:
   $$\text{serverElapsedSeconds} = \text{Math.round}\left(\frac{\text{endedAt} - \text{startedAt}}{1000}\right)$$
   The server rejects any client request where the client-claimed duration exceeds `serverElapsedSeconds + 15` seconds (latency buffer).
3. **Minimum & Maximum Bounds:**
   - **Minimum Valid Duration:** `< 180 seconds` (3 minutes) is treated as an abandoned session (`isValidForScoring: false`, 0 XP awarded, 0 focus minutes added to score).
   - **Maximum Continuous Cap:** `> 10,800 seconds` (180 minutes / 3 hours) is clamped to 180 minutes to prevent background/tab-forgetting exploits.
4. **Duplicate Completion Protection:**
   - Completed via atomic conditional update:
     `FocusSession.findOneAndUpdate({ _id: sessionId, userId, status: 'in_progress' }, { status: 'completed', endedAt, ... })`
   - If the session is already `'completed'` or `'discarded'`, the conditional update returns `null`, and the endpoint responds idempotently with the existing session without awarding additional XP or activity events.

#### FocusSession Indexes & Query Patterns
- `focus_sessions.createIndex({ sessionToken: 1 }, { unique: true })` — Fast idempotency token lookup.
- `focus_sessions.createIndex({ userId: 1, localDate: 1, status: 1, isValidForScoring: 1 })` — Aggregates valid focus minutes for the 50/30/20 productivity score component $F$.
- `focus_sessions.createIndex({ userId: 1, createdAt: -1 })` — Focus history feed on Focus Mode page.

---

### 3.7 `activity_events` Collection (`ActivityEvent.js`)

The canonical event stream capturing all verified actions. Powers the 365-day heatmap and weekly analytics.

```javascript
const activityEventSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    eventType: {
      type: String,
      required: true,
      enum: [
        'habit_completed',
        'task_completed',
        'focus_completed',
        'goal_completed',
        'streak_milestone_reached'
      ]
    },
    sourceId: {
      type: String, // ID of HabitLog, Task, or FocusSession
      required: true
    },
    occurredAt: {
      type: Date,
      required: true,
      default: Date.now
    },
    localDate: {
      type: String, // YYYY-MM-DD
      required: true
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  { timestamps: true }
);
```

#### ActivityEvent Indexes & Query Patterns
- `activity_events.createIndex({ userId: 1, eventType: 1, sourceId: 1 }, { unique: true })` — **Critical idempotency constraint:** Prevents duplicate events for the same underlying log/task.
- `activity_events.createIndex({ userId: 1, localDate: 1 })` — Query daily event count to calculate GitHub-style heatmap cell intensity bands (0 to 4+).
- `activity_events.createIndex({ userId: 1, localDate: 1, eventType: 1 })` — Date drill-down drawer showing what habits, tasks, and focus blocks happened on that day.

---

### 3.8 `xp_ledger` Collection (`XpLedger.js`)

Immutable append-only ledger for cosmetic gamification XP with cryptographic-style audit pointers for reversals.

```javascript
const xpLedgerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    sourceEventId: {
      type: String, // Deterministic unique string, e.g. "xp_habit_65432_2026-11-06" or "rev_xp_habit_65432_2026-11-06"
      required: true,
      unique: true
    },
    originalLedgerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'XpLedger',
      default: null, // Populated ONLY for reversal entries pointing to the original award
      index: true
    },
    reason: {
      type: String,
      required: true,
      enum: [
        'habit_completion',
        'habit_reversal',
        'task_completion',
        'task_reversal',
        'focus_block',
        'streak_7_day',
        'streak_30_day',
        'admin_adjustment'
      ]
    },
    xpDelta: {
      type: Number,
      required: true // Positive for credit (+10, +5), negative for reversal (-10, -5)
    },
    isReversed: {
      type: Boolean,
      default: false // Set to true on original award when a reversal entry is committed
    },
    reversedAt: {
      type: Date,
      default: null
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  { timestamps: { createdAt: true, updatedAt: false } } // Disables updatedAt to enforce strict ledger append-only semantics
);
```

#### XP Reversal Rules & Repeated Reversal Prevention
1. **Deterministic Reversal Key:**
   - Original award: `sourceEventId = "xp_habit_${habitId}_${scheduledDate}"`
   - Reversal entry: `sourceEventId = "rev_xp_habit_${habitId}_${scheduledDate}"`
   - Because `sourceEventId` is indexed with `{ unique: true }`, a second reversal attempt for the same award is rejected at the database level by MongoDB's unique index constraint (`E11000 duplicate key`).
2. **State Pointer Verification:**
   - In the undo transaction, the original ledger document is fetched:
     ```javascript
     const originalEntry = await XpLedger.findOne({ sourceEventId: originalKey, userId });
     if (!originalEntry) throw new NotFoundError('Original award not found');
     if (originalEntry.isReversed) throw new ConflictError('Award has already been reversed');
     ```
   - The transaction atomically inserts the reversal entry with `originalLedgerId: originalEntry._id`, `xpDelta: -originalEntry.xpDelta`, and updates `originalEntry.isReversed = true; originalEntry.reversedAt = new Date();`.
3. **Immutability Guarantee:** Existing amounts and records are never overwritten or deleted; the net balance is always the sum of all historical credits and debits.

#### XpLedger Indexes & Query Patterns
- `xp_ledger.createIndex({ sourceEventId: 1 }, { unique: true })` — **Anti-Farming & Anti-Duplicate Reversal Gate.**
- `xp_ledger.createIndex({ originalLedgerId: 1 }, { sparse: true, unique: true })` — Ensures at most one reversal entry can ever point to a given original award document.
- `xp_ledger.createIndex({ userId: 1, createdAt: 1 })` — Fast aggregation pipeline for current user XP balance (`$sum: "$xpDelta"`).
- `xp_ledger.createIndex({ userId: 1, reason: 1, createdAt: -1 })` — Verifies daily focus XP caps (e.g. max 60 XP per calendar day).

---

### 3.9 `friendships` Collection (`Friendship.js`)

Manages two-way student accountability, friend requests, and blocking.

```javascript
const friendshipSchema = new mongoose.Schema(
  {
    requesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    addresseeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    pairHash: {
      type: String, // Normalized sorted string: min(requesterId, addresseeId) + "_" + max(requesterId, addresseeId)
      required: true,
      unique: true
    },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'accepted', 'rejected', 'blocked'],
      default: 'pending'
    },
    blockedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);
```

#### Friendship Indexes & Query Patterns
- `friendships.createIndex({ pairHash: 1 }, { unique: true })` — Prevents duplicate or reversed duplicate friend requests (e.g. User A requesting User B while B requested A).
- `friendships.createIndex({ requesterId: 1, status: 1 })` and `friendships.createIndex({ addresseeId: 1, status: 1 })` — Rapid lookup of incoming requests and active friends list.

---

### 3.10 `subscriptions` Collection (`Subscription.js`)

Stores prepaid student access passes.

```javascript
const subscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    planCode: {
      type: String,
      required: true,
      enum: ['free', '1_month', '3_month', '6_month'],
      default: 'free'
    },
    pricePaid: {
      type: Number,
      required: true,
      default: 0
    },
    currency: {
      type: String,
      default: 'INR'
    },
    durationDays: {
      type: Number,
      required: true,
      default: 0 // 0 for free, 30 for 1_month, 90 for 3_month, 180 for 6_month
    },
    startsAt: {
      type: Date,
      required: true,
      default: Date.now
    },
    endsAt: {
      type: Date,
      required: true,
      index: true
    },
    status: {
      type: String,
      required: true,
      enum: ['active', 'expired', 'cancelled', 'overridden_by_admin'],
      default: 'active'
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null
    }
  },
  { timestamps: true }
);
```

#### Subscription Indexes & Query Patterns
- `subscriptions.createIndex({ userId: 1, status: 1, endsAt: -1 })` — Current active subscription check.
- `subscriptions.createIndex({ status: 1, endsAt: 1 })` — Background cron job searching for expired passes.

---

### 3.11 `payments` Collection (`Payment.js`)

Cryptographically verified payment audit trail for Razorpay.

```javascript
const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    provider: {
      type: String,
      required: true,
      default: 'razorpay'
    },
    razorpayOrderId: {
      type: String,
      required: true,
      unique: true
    },
    razorpayPaymentId: {
      type: String,
      default: null,
      sparse: true,
      unique: true
    },
    razorpaySignature: {
      type: String,
      default: null
    },
    amount: {
      type: Number,
      required: true // in paise for INR (e.g. 9900 = ₹99)
    },
    currency: {
      type: String,
      default: 'INR'
    },
    planCode: {
      type: String,
      required: true,
      enum: ['1_month', '3_month', '6_month']
    },
    status: {
      type: String,
      required: true,
      enum: ['created', 'authorized', 'captured', 'failed', 'refunded'],
      default: 'created'
    },
    verifiedAt: {
      type: Date,
      default: null
    },
    errorReason: {
      type: String,
      default: null
    }
  },
  { timestamps: true }
);
```

#### Payment Indexes & Query Patterns
- `payments.createIndex({ razorpayOrderId: 1 }, { unique: true })` — Order verification.
- `payments.createIndex({ razorpayPaymentId: 1 }, { unique: true, sparse: true })` — Idempotent webhook processing.

---

### 3.12 `ai_usage` Collection (`AiUsage.js`)

Enforces quota control for the P2 AI Personal Coach.

```javascript
const aiUsageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    periodKey: {
      type: String, // "YYYY-MM", e.g. "2026-11"
      required: true
    },
    requestCount: {
      type: Number,
      default: 0,
      min: 0
    },
    promptTokens: {
      type: Number,
      default: 0
    },
    completionTokens: {
      type: Number,
      default: 0
    },
    lastRequestAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);
```

#### AiUsage Indexes & Query Patterns
- `ai_usage.createIndex({ userId: 1, periodKey: 1 }, { unique: true })` — Atomic `$inc` query to check monthly limit (e.g. max 5 queries/mo on Free, 50/mo on Premium).

---

## 4. Comprehensive Index Strategy Summary

| Collection | Index Fields | Type | Query Pattern Supported |
|---|---|---|---|
| `users` | `{ username: 1 }` | Unique | User lookup, friend search, registration duplicate prevention |
| `users` | `{ email: 1 }` | Unique | Auth login, registration duplicate prevention |
| `users` | `{ subscriptionStatus: 1, 'preferences.leaderboardOptIn': 1 }` | Compound | Candidate selection for weekly leaderboard rank calculation |
| `habits` | `{ userId: 1, status: 1, sortOrder: 1 }` | Compound | Populating Today checklist and Habit Library |
| `habits` | `{ userId: 1, goalId: 1 }` | Sparse Compound | Fetching habits linked to a specific goal |
| `habit_logs` | `{ habitId: 1, scheduledDate: 1 }` | Unique Compound | **Zero duplicate check-ins** per habit per local date |
| `habit_logs` | `{ userId: 1, scheduledDate: 1, status: 1 }` | Compound | Daily completion progress, 50/30/20 scoring $H$ component |
| `habit_logs` | `{ habitId: 1, scheduledDate: -1 }` | Compound | Streak engine traversing consecutive scheduled days backwards |
| `goals` | `{ userId: 1, status: 1 }` | Compound | Active milestone goals display on dashboard |
| `tasks` | `{ userId: 1, scheduledDate: 1, status: 1 }` | Compound | Planner Today view, overdue triage ($T$ scoring) |
| `tasks` | `{ userId: 1, status: 1, priority: 1 }` | Compound | Upcoming task planning view |
| `focus_sessions` | `{ sessionToken: 1 }` | Unique | Idempotency and duplicate finish protection |
| `focus_sessions` | `{ userId: 1, localDate: 1, status: 1, isValidForScoring: 1 }` | Compound | Daily focus minutes calculation ($F$ scoring) |
| `activity_events` | `{ userId: 1, eventType: 1, sourceId: 1 }` | Unique Compound | Canonical event idempotency (prevents duplicate heatmap dots) |
| `activity_events` | `{ userId: 1, localDate: 1 }` | Compound | Heatmap intensity aggregation for 365 calendar days |
| `xp_ledger` | `{ sourceEventId: 1 }` | Unique | **Anti-XP Farming & Anti-Duplicate Reversal Gate** |
| `xp_ledger` | `{ originalLedgerId: 1 }` | Unique Sparse | Guarantees at most one reversal entry per original award |
| `xp_ledger` | `{ userId: 1, createdAt: 1 }` | Compound | Aggregate user total XP balance and level |
| `xp_ledger` | `{ userId: 1, reason: 1, createdAt: -1 }` | Compound | Daily XP cap compliance (e.g. max 60 focus XP per day) |
| `friendships` | `{ pairHash: 1 }` | Unique | Prevents duplicate and reverse duplicate friend requests |
| `friendships` | `{ requesterId: 1, status: 1 }` | Compound | Sent friend requests list |
| `friendships` | `{ addresseeId: 1, status: 1 }` | Compound | Pending incoming friend requests |
| `subscriptions` | `{ userId: 1, status: 1, endsAt: -1 }` | Compound | Entitlement check middleware |
| `subscriptions` | `{ status: 1, endsAt: 1 }` | Compound | Expiry cleanup worker query |
| `payments` | `{ razorpayOrderId: 1 }` | Unique | Payment creation and signature verification |
| `payments` | `{ razorpayPaymentId: 1 }` | Unique Sparse | Webhook duplicate event filter |
| `ai_usage` | `{ userId: 1, periodKey: 1 }` | Unique Compound | Atomic quota verification before calling LLM |

---

## 5. Validation and Ownership Rules

### 5.1 IDOR Prevention (Insecure Direct Object References)
- **Universal Rule:** No query for a `Habit`, `Task`, `Goal`, or `FocusSession` shall ever accept an `_id` parameter without joining the authenticated user:
  ```javascript
  // Secure Ownership Check Pattern
  const habit = await Habit.findOne({ _id: habitId, userId: req.user._id });
  if (!habit) throw new NotFoundError('Habit not found or unauthorized');
  ```

## 6. Transaction, Idempotency & Reversal Strategy

```
┌────────────────────────────────────────────────────────────────────────┐
│             ATOMIC CHECK-IN & REVERSAL STATE MACHINE                   │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│   Client Check-in                                                      │
│        │                                                               │
│        ▼                                                               │
│   [MongoDB Transaction with Retry & E11000 Catch]                      │
│        ├── 1. Upsert HabitLog { status: 'completed' }                  │
│        ├── 2. Insert ActivityEvent { eventType: 'habit_completed' }    │
│        └── 3. Insert XpLedger { sourceEventId: 'xp_habit_...', +10 }   │
│                                                                        │
│   Client Undo Check-in                                                 │
│        │                                                               │
│        ▼                                                               │
│   [MongoDB Transaction with Retry & E11000 Catch]                      │
│        ├── 1. Verify original XpLedger.isReversed === false            │
│        ├── 2. Update HabitLog { status: 'pending' }                    │
│        ├── 3. Delete ActivityEvent { sourceId: logId }                 │
│        ├── 4. Insert XpLedger { sourceEventId: 'rev_xp_...', -10,     │
│        │                        originalLedgerId: orig._id }           │
│        └── 5. Update original XpLedger { isReversed: true }            │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

### 6.1 Transaction Boundaries & Atomic Operations
Multi-document transactions (via `mongoose.startSession()`) encapsulate core mutations where partial writes would cause state corruption:

1. **Habit Completion Boundary:**
   - Pre-condition: Verify `Habit` exists and `habit.userId.equals(userId)`.
   - Transaction Block:
     1. `HabitLog.findOneAndUpdate({ habitId, scheduledDate }, { status: 'completed', actualValue, completedAt: new Date() }, { upsert: true, new: true, session })`
     2. `ActivityEvent.create([{ userId, eventType: 'habit_completed', sourceId: log._id.toString(), localDate: scheduledDate, metadata: { habitId } }], { session })`
     3. `XpLedger.create([{ userId, sourceEventId: 'xp_habit_' + habitId + '_' + scheduledDate, reason: 'habit_completion', xpDelta: 10, metadata: { habitId, scheduledDate } }], { session })`

2. **Habit Undo / Reversal Boundary:**
   - Pre-condition: Fetch original award `XpLedger.findOne({ sourceEventId: 'xp_habit_' + habitId + '_' + scheduledDate, userId })`. If not found, throw 404; if `isReversed === true`, throw 409 Conflict (`ALREADY_REVERSED`).
   - Transaction Block:
     1. `HabitLog.findOneAndUpdate({ habitId, scheduledDate }, { status: 'pending', actualValue: 0, completedAt: null }, { session })`
     2. `ActivityEvent.deleteOne({ userId, eventType: 'habit_completed', sourceId: log._id.toString() }, { session })`
     3. `XpLedger.create([{ userId, sourceEventId: 'rev_xp_habit_' + habitId + '_' + scheduledDate, originalLedgerId: origAward._id, reason: 'habit_reversal', xpDelta: -origAward.xpDelta, metadata: { habitId, scheduledDate } }], { session })`
     4. `XpLedger.updateOne({ _id: origAward._id }, { isReversed: true, reversedAt: new Date() }, { session })`

3. **Task Completion & Undo Boundaries:**
   - Follow identical atomic structure: Task completion awards `+5 XP` with key `xp_task_${taskId}_${scheduledDate}`.
   - Task undo creates `rev_xp_task_${taskId}_${scheduledDate}` (`-5 XP`), deletes the `ActivityEvent`, and sets `isReversed: true` on the original award.

### 6.2 Transient Transaction Conflict Retry Logic
MongoDB multi-document transactions can encounter temporary write conflicts under concurrent requests (`TransientTransactionError` or `UnknownTransactionCommitResult`).

**Retry Implementation Specification:**
```javascript
// Database transaction runner with exponential backoff
export const runInTransaction = async (workFn, maxRetries = 3) => {
  const isReplicaSet = ['replica_set', 'sharded'].includes(
    mongoose.connection.client.topology?.description?.type?.toLowerCase()
  );

  // Fallback for standalone local development environments without replica set
  if (!isReplicaSet) {
    return await workFn(null);
  }

  let attempt = 0;
  while (attempt < maxRetries) {
    const session = await mongoose.startSession();
    try {
      session.startTransaction({
        readPreference: 'primary',
        readConcern: { level: 'local' },
        writeConcern: { w: 'majority' }
      });
      const result = await workFn(session);
      await session.commitTransaction();
      return result;
    } catch (error) {
      await session.abortTransaction();
      const hasTransientLabel = error.hasErrorLabel && (
        error.hasErrorLabel('TransientTransactionError') ||
        error.hasErrorLabel('UnknownTransactionCommitResult')
      );
      if (hasTransientLabel && attempt < maxRetries - 1) {
        attempt++;
        const backoffMs = Math.pow(2, attempt) * 50; // 100ms, 200ms, 400ms
        await new Promise(res => setTimeout(res, backoffMs));
        continue;
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }
};
```

### 6.3 Duplicate-Key Handling (`E11000`)
When concurrent or repeated requests hit unique index constraints (`sourceEventId`, `(habitId, scheduledDate)`, or `sessionToken`), the system must handle them with deterministic HTTP semantics:

| Duplicate Key Target | Scenario | Handling Rule & HTTP Response |
|---|---|---|
| `XpLedger.sourceEventId` (on award) | Client double-taps check-in button or network retries request | **Idempotent Success (HTTP 200):** Catch error `11000`; query and return the existing completed state. Do not crash or report failure to user. |
| `XpLedger.sourceEventId` (on reversal) | Client triggers multiple undo actions for the same award | **Conflict (HTTP 409):** Catch error `11000`; return `{ success: false, code: 'ALREADY_REVERSED', message: 'This completion has already been undone.' }`. |
| `habit_logs (habitId + scheduledDate)` | Two rapid check-in calls for the same habit | Handled cleanly by `findOneAndUpdate({ ... }, { ... }, { upsert: true })` inside the transaction. |
| `focus_sessions.sessionToken` | Re-submitting finished focus session | **Idempotent Return (HTTP 200):** Fetch existing session doc; return saved focus minutes without re-crediting XP. |

---

## 7. Timezone Strategy

### 7.1 The Timezone Problem in Productivity SaaS
When a student in New Delhi (UTC+5:30) completes a habit at 1:00 AM on November 7:
- Server UTC time is: `2026-11-06T19:30:00Z` (November 6th).
- Student's local calendar day is: **November 7th**.
Storing dates solely as UTC Timestamps causes streaks to break and heatmap dots to land on the wrong day.

### 7.2 The Student OS Timezone Architecture
1. **User Timezone Storage:** Stored as an IANA timezone string in the top-level field `User.timezone` (e.g. `'Asia/Kolkata'`, `'America/New_York'`).
2. **Date Bucket Field (`scheduledDate` / `localDate`):** Stored as a pure calendar date string formatted `YYYY-MM-DD`.
3. **Calculation Rules:**
   - On the client or server, local date is derived using the user's specific IANA timezone:
     ```javascript
     // Helper function
     function getLocalDateString(date = new Date(), timezone = 'Asia/Kolkata') {
       return new Intl.DateTimeFormat('en-CA', {
         timeZone: timezone,
         year: 'numeric',
         month: '2-digit',
         day: '2-digit'
       }).format(date); // Returns "YYYY-MM-DD"
     }
     ```
4. **Day Boundaries for Habits:**
   - A habit scheduled for Tuesday is eligible between `00:00:00` and `23:59:59` in the user's local timezone.
   - The query for "Today" on the server calculates `todayStr = getLocalDateString(new Date(), user.timezone)` and fetches logs where `scheduledDate === todayStr`.

---

## 8. Resolution of Design Ambiguities

### 8.1 Ambiguity 1: Stored vs. Derived `User.subscriptionStatus`
- **Core Principle:** **The `Subscription` collection is the sole authoritative source of truth for entitlements.**
  A user has premium access if and only if there exists a record where:
  `Subscription.findOne({ userId, status: 'active', startsAt: { $lte: new Date() }, endsAt: { $gt: new Date() } })`.
- **Role of `User.subscriptionStatus`:**
  - Strictly an **unauthoritative read-performance cache** used to populate JWT claims and avoid querying the `subscriptions` collection on routine dashboard reads.
  - **Entitlement Gate Rule:** Whenever a user executes a gated action (e.g. creating habit #4, setting up an AI query, accessing advanced export), the authorization middleware checks the cache first; if cached as `'premium'`, it verifies that `currentSubscriptionId` has `endsAt > now`.
  - **Cache Invalidation:**
    1. Synchronized transactionally when a payment is captured or a subscription is created/renewed.
    2. Invalidated to `'free'` if an entitlement check discovers `endsAt <= now`.
    3. Swept by a daily background worker that updates expired passes.

### 8.2 Ambiguity 2: How `skipped` and `pending` Statuses Affect the Score
- **Productivity Score Formula:** $\text{Score} = 0.50H + 0.30T + 0.20F$
- **Resolution:**
  - `pending`: Counts in the eligible denominator only after the local day has closed (end of day). During the active day, pending items do not lower the score.
  - `skipped`: Explicitly **excluded from the habit denominator** (e.g. sick day, travel). If 4 habits are scheduled and 1 is skipped, the eligible denominator is 3. If 3 are completed, $H = \frac{3}{3} \times 100 = 100\%$.
  - `missed`: Counts in the denominator. $H = \frac{\text{completed}}{\text{completed} + \text{missed}} \times 100$.

### 8.3 Ambiguity 3: FocusSession Duration Validation & Anti-Manipulation
- **The Risk:** A compromised or modified client claiming a 60-minute focus session completed in 2 seconds to farm XP and fabricate focus scores.
- **Server-Side Enforcement:**
  1. On `POST /api/focus/start`: Server records `startedAt = new Date()` and issues an unguessable `sessionToken` (UUIDv4).
  2. On `POST /api/focus/finish`: Server records `endedAt = new Date()`, calculates `elapsedSeconds = (endedAt - startedAt) / 1000`.
  3. Client-sent duration is strictly an advisory target (`targetDurationSeconds`). `actualDurationSeconds` is computed by the server. If the client sends an actual duration differing from server elapsed time by $> 15$ seconds, the request is rejected with `400 Bad Request`.
  4. **Minimum Valid Duration:** Sessions `< 180 seconds` (3 minutes) are saved with `isValidForScoring: false` (0 XP awarded, 0 focus minutes added to $F$).
  5. **Maximum Continuous Duration:** Sessions are capped at `10,800 seconds` (3 hours). Any session exceeding 3 hours is clamped.
  6. **Duplicate Protection:** State transitions atomically from `'in_progress'` to `'completed'`. A session cannot be finished twice.

### 8.4 Ambiguity 4: Task Completion and Undo Logic
- **Completion:**
  - Marks `Task.status = 'completed'`, `completedAt = now`.
  - Atomically logs `ActivityEvent` with `eventType = 'task_completed'`.
  - Atomically appends `+5 XP` to `XpLedger` with deterministic `sourceEventId = "xp_task_${taskId}_${scheduledDate}"`.
- **Undo / Reversal:**
  - Locates original award `xp_task_${taskId}_${scheduledDate}`. Verifies `isReversed === false`.
  - Reverts `Task.status = 'pending'`, `completedAt = null`.
  - Deletes the associated `ActivityEvent`.
  - Atomically appends an offsetting entry to `XpLedger` with `xpDelta = -5`, `originalLedgerId = originalAward._id`, and deterministic `sourceEventId = "rev_xp_task_${taskId}_${scheduledDate}"`.
  - Sets `isReversed = true; reversedAt = new Date()` on original award.
  - Repeated undo attempts fail with HTTP 409 Conflict because `sourceEventId` collisions occur at the unique index level.

---

## 9. Open Questions and Assumptions

1. **Assumption on Free Tier Limits:** Free tier is strictly limited to 3 active habits, 1 active goal, and 10 active tasks. The database enforces this via pre-save middleware count validation or service-level checks.
2. **Assumption on Soft Deletes:** Habits and Goals use a `status: 'archived'` flag instead of physical MongoDB `deleteOne()` to protect historical completion analytics and the 365-day heatmap integrity.
3. **Open Question for User:** Should deleted accounts completely purge records from MongoDB (hard delete for GDPR/DPDP compliance), or anonymize user references while keeping anonymized habit log metrics?  
   *Current Architecture Recommendation:* Anonymize profile fields on deletion and hard-delete private habits/tasks.

---

## 10. Recommended Model Implementation Order (Task 1C Plan)

When starting Task 1C, the models will be built in strict dependency order:

1. **`User.js`** — Foundational identity model referenced by all other 11 collections.
2. **`Goal.js`** — Referenced optionally by Habits and Tasks.
3. **`Habit.js`** — References User and Goal.
4. **`HabitLog.js`** — References User and Habit; defines compound unique index.
5. **`Task.js`** — References User, Goal, and Habit.
6. **`FocusSession.js`** — References User and Task.
7. **`ActivityEvent.js`** — Canonical event stream referencing User.
8. **`XpLedger.js`** — Immutable ledger with unique idempotency constraints.
9. **`Friendship.js`** — Social graph with `pairHash` unique index.
10. **`Payment.js`** — Audit trail for payments.
11. **`Subscription.js`** — References User and Payment.
12. **`AiUsage.js`** — Quota monitor for AI Coach.
13. **`index.js`** — Clean export barrel for all 12 models.
14. **Verification Script** — Automated script compiling all schemas and confirming Mongoose index registration without connecting to live data.

