import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
  Outlet,
} from 'react-router-dom'
import './index.css'
import { useAuth } from './store/auth'
import { RequireAuth, RequireProfile } from './components/RequireAuth'
import { LoginPage } from './pages/Login'
import { AuthCallbackPage } from './pages/AuthCallback'
import { OnboardingPage } from './pages/Onboarding'
import { HomePage } from './pages/Home'
import { ChartPage } from './pages/Chart'
import { MeasurementsPage } from './pages/Measurements'
import { PhotosPage } from './pages/Photos'
import { SettingsPage } from './pages/Settings'
import { initReminders } from './lib/reminders'

initReminders()

function AppShell() {
  const init = useAuth((s) => s.init)
  useEffect(() => {
    void init()
  }, [init])
  return <Outlet />
}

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
        path: '/',
        element: (
          <RequireProfile>
            <HomePage />
          </RequireProfile>
        ),
      },
      {
        path: '/chart',
        element: (
          <RequireProfile>
            <ChartPage />
          </RequireProfile>
        ),
      },
      {
        path: '/measurements',
        element: (
          <RequireProfile>
            <MeasurementsPage />
          </RequireProfile>
        ),
      },
      {
        path: '/photos',
        element: (
          <RequireProfile>
            <PhotosPage />
          </RequireProfile>
        ),
      },
      {
        path: '/settings',
        element: (
          <RequireProfile>
            <SettingsPage />
          </RequireProfile>
        ),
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
