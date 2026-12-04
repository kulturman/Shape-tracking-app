import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
} from 'react-router-dom'
import './index.css'
import { RequireAuth, RequireProfile } from './components/RequireAuth'
import { AppLayout } from './components/AppLayout'
import { AppShell } from './components/AppShell'
import { LoginPage } from './pages/Login'
import { AuthCallbackPage } from './pages/AuthCallback'
import { OnboardingPage } from './pages/Onboarding'
import { HomePage } from './pages/Home'
import { ChartPage } from './pages/Chart'
import { MeasurementsPage } from './pages/Measurements'
import { PhotosPage } from './pages/Photos'
import { WorkoutsPage } from './pages/Workouts'
import { WorkoutDetailPage } from './pages/WorkoutDetail'
import { SettingsPage } from './pages/Settings'
import { initReminders } from './lib/reminders'

initReminders()

const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/auth/callback', element: <AuthCallbackPage /> },
      {
        path: '/onboarding',
        element: (
          <RequireAuth>
            <OnboardingPage />
          </RequireAuth>
        ),
      },
      {
        element: (
          <RequireProfile>
            <AppLayout />
          </RequireProfile>
        ),
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/chart', element: <ChartPage /> },
          { path: '/measurements', element: <MeasurementsPage /> },
          { path: '/photos', element: <PhotosPage /> },
          { path: '/workouts', element: <WorkoutsPage /> },
          { path: '/workouts/:exerciseId', element: <WorkoutDetailPage /> },
          { path: '/settings', element: <SettingsPage /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
