import React, { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'

// Layouts
import { RootLayout } from './layouts/RootLayout'
import { AuthLayout } from './layouts/AuthLayout'
import { AppLayout } from './layouts/AppLayout'

// Components
import { ProtectedRoute } from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import { GuestAuthProvider } from './context/GuestAuthContext'
import { LoginRequiredModal } from './components/LoginRequiredModal'

// Eagerly loaded critical entry pages for instant initial paint
import { Landing } from './pages/Landing'
import { Login } from './pages/Login'
import { Register } from './pages/Register'
import { CompleteProfile } from './pages/CompleteProfile'

// Route-level code-split pages (keeps vendor-charts out of initial Landing/Auth load)
const Overview = lazy(() => import('./pages/Overview').then((m) => ({ default: m.Overview })))
const VerifyEmail = lazy(() =>
  import('./pages/VerifyEmail').then((m) => ({ default: m.VerifyEmail }))
)
const Onboarding = lazy(() =>
  import('./pages/Onboarding').then((m) => ({ default: m.Onboarding }))
)
const PrivacyPolicy = lazy(() =>
  import('./pages/PrivacyPolicy').then((m) => ({ default: m.PrivacyPolicy }))
)
const TermsOfService = lazy(() =>
  import('./pages/TermsOfService').then((m) => ({ default: m.TermsOfService }))
)
const Support = lazy(() => import('./pages/Support').then((m) => ({ default: m.Support })))
const Habits = lazy(() => import('./pages/Habits').then((m) => ({ default: m.Habits })))
const Goals = lazy(() => import('./pages/Goals').then((m) => ({ default: m.Goals })))
const Planner = lazy(() => import('./pages/Planner').then((m) => ({ default: m.Planner })))
const FocusMode = lazy(() => import('./pages/FocusMode').then((m) => ({ default: m.FocusMode })))
const Analysis = lazy(() => import('./pages/Analysis').then((m) => ({ default: m.Analysis })))
const YearlyActivity = lazy(() =>
  import('./pages/YearlyActivity').then((m) => ({ default: m.YearlyActivity }))
)
const Friends = lazy(() => import('./pages/Friends').then((m) => ({ default: m.Friends })))
const Achievements = lazy(() =>
  import('./pages/Achievements').then((m) => ({ default: m.Achievements }))
)
const Profile = lazy(() => import('./pages/Profile').then((m) => ({ default: m.Profile })))
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })))

const RouteFallback = () => (
  <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-[var(--text-secondary)]">
    <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)]" />
    <p className="text-xs font-medium">Loading view...</p>
  </div>
)

class RouteErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Unable to load this page.
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            A newer version may have been deployed. Refresh to continue.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] text-[var(--accent-primary-text)] hover:opacity-90 transition-opacity cursor-pointer"
          >
            Refresh page
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export const App = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <GuestAuthProvider>
            <LoginRequiredModal />
            <RouteErrorBoundary>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  {/* Public Informational & Onboarding Routes */}
                  <Route element={<RootLayout />}>
                    <Route index element={<Landing />} />
                    <Route path="onboarding" element={<Onboarding />} />
                    <Route path="privacy" element={<PrivacyPolicy />} />
                    <Route path="terms" element={<TermsOfService />} />
                    <Route path="support" element={<Support />} />

                    {/* Authentication Flow (Google-Only) */}
                    <Route element={<AuthLayout />}>
                      <Route path="login" element={<Login />} />
                      <Route path="register" element={<Register />} />
                      <Route path="verify-email" element={<VerifyEmail />} />
                      <Route element={<ProtectedRoute requireCompletedProfile={false} />}>
                        <Route path="complete-profile" element={<CompleteProfile />} />
                      </Route>
                    </Route>

                    {/* Guest-Accessible Application Exploration Routes */}
                    <Route element={<AppLayout />}>
                      <Route path="overview" element={<Overview />} />
                      <Route path="habits" element={<Habits />} />
                      <Route path="goals" element={<Goals />} />
                      <Route path="planner" element={<Planner />} />
                      <Route path="focus" element={<FocusMode />} />
                      <Route path="analysis" element={<Analysis />} />
                      <Route path="yearly" element={<YearlyActivity />} />
                      <Route path="friends" element={<Friends />} />
                      <Route path="achievements" element={<Achievements />} />

                      {/* Backward Compatibility Redirects */}
                      <Route path="dashboard" element={<Navigate to="/overview" replace />} />
                      <Route path="today" element={<Navigate to="/planner" replace />} />
                      <Route path="calendar" element={<Navigate to="/yearly" replace />} />
                      <Route path="analytics" element={<Navigate to="/analysis" replace />} />

                      {/* Authenticated-Only Account Routes */}
                      <Route element={<ProtectedRoute />}>
                        <Route path="profile" element={<Profile />} />
                        <Route path="settings" element={<Settings />} />
                      </Route>
                    </Route>

                    {/* Catch-all route */}
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Route>
                </Routes>
              </Suspense>
            </RouteErrorBoundary>
          </GuestAuthProvider>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
