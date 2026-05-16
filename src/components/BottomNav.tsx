import { NavLink } from 'react-router-dom'

const TABS = [
  {
    to: '/',
    label: 'Accueil',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" strokeWidth={1.8} className="h-6 w-6">
        <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0a1 1 0 01-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 01-1 1h-2z" />
      </svg>
    ),
  },
  {
    to: '/chart',
    label: 'Courbe',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" strokeWidth={1.8} className="h-6 w-6">
        <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M7 21l5-5 4 4 5-9" />
        <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M3 3v18h18" />
      </svg>
    ),
  },
  {
    to: '/measurements',
    label: 'Mesures',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" strokeWidth={1.8} className="h-6 w-6">
        <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 10h10M4 14h12M4 18h8" />
      </svg>
    ),
  },
  {
    to: '/photos',
    label: 'Photos',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" strokeWidth={1.8} className="h-6 w-6">
        <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
        <circle stroke="currentColor" cx="12" cy="13" r="3" />
      </svg>
    ),
  },
  {
    to: '/workouts',
    label: 'Charges',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" strokeWidth={1.8} className="h-6 w-6">
        <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M6.5 6.5v11M3 9v6M17.5 6.5v11M21 9v6M6.5 12h11" />
      </svg>
    ),
  },
  {
    to: '/settings',
    label: 'Réglages',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" strokeWidth={1.8} className="h-6 w-6">
        <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <circle stroke="currentColor" cx="12" cy="12" r="3" />
      </svg>
    ),
  },
] as const

export function BottomNav() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-stone-200 bg-white/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-lg">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/'}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium transition-colors ${
                isActive
                  ? 'text-stone-900'
                  : 'text-stone-400 active:text-stone-600'
              }`
            }
          >
            {tab.icon}
            {tab.label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
