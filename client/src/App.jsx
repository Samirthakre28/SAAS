import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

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

// Public & Auth Pages
import { Landing } from './pages/Landing'
import { Login } from './pages/Login'
import { Register } from './pages/Register'
import { CompleteProfile } from './pages/CompleteProfile'
import { VerifyEmail } from './pages/VerifyEmail'
import { Onboarding } from './pages/Onboarding'
import { PrivacyPolicy } from './pages/PrivacyPolicy'
import { TermsOfService } from './pages/TermsOfService'
import { Support } from './pages/Support'

// EUPRESIA Core Module Pages
import { Overview } from './pages/Overview'
import { Habits } from './pages/Habits'
import { Goals } from './pages/Goals'
import { Planner } from './pages/Planner'
import { FocusMode } from './pages/FocusMode'
import { Analysis } from './pages/Analysis'
import { YearlyActivity } from './pages/YearlyActivity'
import { Friends } from './pages/Friends'
import { Achievements } from './pages/Achievements'
import { Profile } from './pages/Profile'
import { Settings } from './pages/Settings'

export const App = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <GuestAuthProvider>
            <LoginRequiredModal />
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
          </GuestAuthProvider>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
