# Student OS — Apple-Inspired Product Redesign Report

**Date:** 2026-12-15  
**Design Identity:** **Student OS — Calm. Focused. Intentional.**  
**Scope:** Centralized Light & Dark design system, shared components, layouts, and all frontend pages without modifying backend APIs, MongoDB models, or authentication logic.

---

## 1. Design System Implemented

### Dual-Theme Token Architecture (`client/src/index.css`)
All surfaces, text hierarchy, borders, shadows, and chart tokens are centralized in CSS variables on `:root` (Light Mode) and `.dark` (Dark Mode):

| Token | Light Mode | Dark Mode | Purpose |
|---|---|---|---|
| `--bg-canvas` | `#F5F5F7` | `#111113` | Page background canvas |
| `--bg-surface` | `#FFFFFF` | `#1C1C1E` | Primary cards, sidebar, modals |
| `--bg-secondary` | `#F0F0F2` | `#2C2C2E` | Inputs, nested panels, pill controls |
| `--text-primary` | `#1D1D1F` | `#F5F5F7` | Headings, values, active items |
| `--text-secondary` | `#6E6E73` | `#A1A1A6` | Subtitles, labels, descriptions |
| `--border-default` | `#E5E5EA` | `#38383A` | Hairline borders & dividers |
| `--accent-emerald` | `#059669` | `#10B981` | Completion, streak & positive momentum |
| `--accent-blue` | `#007AFF` | `#0A84FF` | Links, focus rings, task actions |

### Typography, Spacing & Accessibility
- **Fonts:** `Plus Jakarta Sans` / `Inter` with system fallbacks (`-apple-system`, `BlinkMacSystemFont`) and `JetBrains Mono` / `tabular-nums` for scores, timers, and XP counters.
- **Reduced Motion:** Global `@media (prefers-reduced-motion: reduce)` rule disables transitions/animations when requested by the OS.

---

## 2. Theme Architecture (Zero-Flash Light / Dark / System)

1. **Pre-Mount Inline Script (`client/index.html`):** Reads `localStorage.getItem('student_os_theme')` (`'light' | 'dark' | 'system'`, defaulting to `'system'`) and toggles `.dark` + `data-theme` on `<html>` before first paint to prevent theme flash.
2. **State & Listener (`client/src/context/ThemeContext.jsx`, `client/src/hooks/useTheme.js`):** Wrapped in `client/src/App.jsx`. Supports instant switching between Light, Dark, and System Auto without page reload, and listens to `prefers-color-scheme: dark` changes when in System Auto mode.
3. **Theme Switchers:** Available in the desktop/mobile sidebar (`AppLayout.jsx`), `AuthLayout.jsx`, `Landing.jsx` navbar, and `Settings.jsx` -> Appearance tab.

---

## 3. Shared Components & Layouts Redesigned

- **UI Components (`client/src/components/ui/`):**
  - `Card.jsx`, `Button.jsx`, `Badge.jsx`, `StatCard.jsx`, `Modal.jsx`, `ProgressBar.jsx`, `EmptyState.jsx` — migrated to centralized `var(--bg-surface)`, `var(--bg-secondary)`, `var(--text-primary)`, `var(--border-default)`, and restrained shadows.
- **Layouts (`client/src/layouts/`):**
  - `RootLayout.jsx` — token-driven canvas.
  - `AuthLayout.jsx` — centered calm card with top-right theme switcher.
  - `AppLayout.jsx` — clean macOS-inspired sidebar (`w-64`), compact XP & Level summary pill, grouped navigation, integrated `Light / Dark / Auto` segmented control, user profile menu, and responsive mobile top header + slide-over drawer.

---

## 4. Pages Redesigned & Functionality Preserved

- **`Overview.jsx`:** Replaced remaining mock overview data with live API calls (`habitsApi`, `tasksApi`, `focusApi`, `analyticsApi`, `xpApi`, `achievementsApi`, `friendsApi`, `leaderboardApi`), featuring Apple Fitness-inspired **Activity Rings** (Habits / Tasks / Focus), Productivity Score summary, 7-day Recharts trend, interactive today habits/tasks lists, and Gamification snapshot.
- **`Habits.jsx`, `Planner.jsx`, `FocusMode.jsx`:** Migrated to centralized Light/Dark tokens while preserving all CRUD, check-in/undo, overdue filtering, and persisted timer functionality.
- **`Analysis.jsx` & `YearlyActivity.jsx`:** Updated Recharts grid/axes/tooltips to use `--chart-grid`, `--chart-axis`, and `--chart-tooltip-*`, and updated heatmap intensity cells to adapt cleanly across Light & Dark modes.
- **`Achievements.jsx` & `Friends.jsx`:** Migrated gallery, XP ledger, friend cards, modals, and weekly leaderboard to centralized tokens.
- **`AiCoach.jsx`, `Profile.jsx`, `Settings.jsx`:** Migrated to centralized tokens; wired `Settings.jsx` Appearance tab directly to `useTheme()` (`Light Mode`, `Dark Mode`, `System Auto`).
- **`Landing.jsx`, `Login.jsx`, `Register.jsx`, `Onboarding.jsx`:** Migrated to centralized Light/Dark tokens with a theme toggle in the Landing navbar.

---

## 5. Verification Results

| Check | Result | Notes |
|---|---|---|
| `npm --prefix client run lint` (`oxlint`) | **0 errors** (1 pre-existing warning in `src/context/AuthContext.jsx`) | **0 warnings** across all redesigned/new files (`41` files scanned) |
| `npm --prefix client run build` (`vite build`) | **PASS** | Built cleanly in `1.04s` (`dist/assets/index-ByAG12xK.js`) |
| `node server/src/scripts/testAuth.js` | **38/38 PASS** | Auth regression verified |
| `node server/src/scripts/testUserProfileAndHardening.js` | **4/4 PASS** | Live MongoDB profile/settings/health regression verified |

---

## 6. Browser Verification & Remaining Visual Checks

- **Interactive Browser Verification Not Performed:** Automated Chrome/DevTools browser inspection is unavailable in this environment (`DevToolsActivePort` not present), so live visual inspection across Light/Dark themes and mobile/tablet viewports was **not** executed here and remains for manual browser testing.
