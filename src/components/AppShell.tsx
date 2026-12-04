import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { useAuth } from '../store/auth'

// Root of the router: initialises the auth store once, then renders the route.
export function AppShell() {
  const init = useAuth((s) => s.init)
  useEffect(() => {
    void init()
  }, [init])
  return <Outlet />
}
