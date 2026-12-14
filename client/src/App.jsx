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

// Public & Auth Pages
import { Landing } from './pages/Landing'
import { Login } from './pages/Login'
import { Register } from './pages/Register'
import { Onboarding } from './pages/Onboarding'

// Student OS Core Module Pages
import { Overview } from './pages/Overview'
import { Habits } from './pages/Habits'
import { Planner } from './pages/Planner'
import { FocusMode } from './pages/FocusMode'
import { Analysis } from './pages/Analysis'
import { YearlyActivity } from './pages/YearlyActivity'
import { Friends } from './pages/Friends'
import { Achievements } from './pages/Achievements'
import { AiCoach } from './pages/AiCoach'
import { Profile } from './pages/Profile'
import { Settings } from './pages/Settings'

export const App = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Top-Level Landing */}
          <Route element={<RootLayout />}>
            <Route index element={<Landing />} />
            <Route path="onboarding" element={<Onboarding />} />

            {/* Authentication Flow */}
            <Route element={<AuthLayout />}>
              <Route path="login" element={<Login />} />
              <Route path="register" element={<Register />} />
            </Route>

            {/* Protected Student OS Application Shell */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                {/* Primary Student OS Navigation */}
                <Route path="overview" element={<Overview />} />
                <Route path="habits" element={<Habits />} />
                <Route path="planner" element={<Planner />} />
                <Route path="focus" element={<FocusMode />} />
                <Route path="analysis" element={<Analysis />} />
                <Route path="yearly" element={<YearlyActivity />} />
                <Route path="friends" element={<Friends />} />
                <Route path="achievements" element={<Achievements />} />
                <Route path="coach" element={<AiCoach />} />
                <Route path="profile" element={<Profile />} />
                <Route path="settings" element={<Settings />} />

                {/* Backward Compatibility Redirects */}
                <Route path="dashboard" element={<Navigate to="/overview" replace />} />
                <Route path="today" element={<Navigate to="/planner" replace />} />
                <Route path="calendar" element={<Navigate to="/yearly" replace />} />
                <Route path="analytics" element={<Navigate to="/analysis" replace />} />
                <Route path="goals" element={<Navigate to="/planner" replace />} />
              </Route>
            </Route>

            {/* Catch-all route */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ThemeProvider>
  )
}

export default App
