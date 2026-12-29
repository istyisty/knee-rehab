import { Suspense, lazy } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { configured } from './lib/supabase'
import { PlateProvider } from './lib/plates'
import { ActionsProvider, useActions } from './components/Actions'
import { Icon, type IconName } from './components/Icon'
import { Spinner } from './components/ui'
import { StaleBanner } from './components/Unreachable'
import Home from './pages/Home'
import SessionPage from './pages/Session'
import Log from './pages/Log'
// Charts are the heaviest dependency in the app — keep them off the first paint.
const Progress = lazy(() => import('./pages/Progress'))
import Settings from './pages/Settings'
import Programs from './pages/Programs'
import ProgramEdit from './pages/ProgramEdit'
import WorkoutEdit from './pages/WorkoutEdit'
const Report = lazy(() => import('./pages/Report'))

export default function App() {
  if (!configured) return <NotConfigured />
  return <PlateProvider><ActionsProvider><Shell /></ActionsProvider></PlateProvider>
}

function Shell() {
  const { pathname } = useLocation()
  const hideNav = /^\/(session|report|program|workout)(\/|$)/.test(pathname)

  return (
    <div className="min-h-full flex flex-col">
      <StaleBanner />
      <main className={`flex-1 ${hideNav ? '' : 'pb-28'}`}>
        <Suspense fallback={<Spinner />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/session/:id" element={<SessionPage />} />
          <Route path="/log" element={<Log key="log" />} />
          {/* Where the old tabs lived, and where Strava redirects back to. */}
          <Route path="/runs" element={<Log key="runs" />} />
          <Route path="/history" element={<Navigate to="/log" replace />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/report" element={<Report />} />
          <Route path="/programs" element={<Programs />} />
          <Route path="/program/:id" element={<ProgramEdit />} />
          <Route path="/workout/:id" element={<WorkoutEdit />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </main>
      {!hideNav && <TabBar pathname={pathname} />}
    </div>
  )
}

function TabBar({ pathname }: { pathname: string }) {
  const { add } = useActions()
  return (
    <nav aria-label="Main" className="fixed bottom-0 inset-x-0 z-40 bg-surface shadow-dock pb-dock">
      <div className="mx-auto max-w-md grid grid-cols-5 items-center px-1">
        <Tab to="/" label="Today" icon="today" />
        <Tab to="/log" label="Log" icon="log" on={pathname === '/runs'} />
        <button onClick={() => add()} aria-label="Start a workout or log a run"
          className="justify-self-center my-2 h-[52px] w-[52px] grid place-items-center rounded-full bg-ink text-ground active:scale-90 transition">
          <Icon name="plus" className="h-7 w-7" weight={2.6} />
        </button>
        <Tab to="/programs" label="Workouts" icon="workouts" />
        <Tab to="/progress" label="Progress" icon="progress" />
      </div>
    </nav>
  )
}

function Tab({ to, label, icon, on }: { to: string; label: string; icon: IconName; on?: boolean }) {
  return (
    <NavLink to={to} end={to === '/'} aria-current={on ? 'page' : undefined}
      className={({ isActive }) => `flex flex-col items-center justify-center gap-1 h-16 text-xs font-bold transition ${isActive || on ? 'text-ink' : 'text-muted'}`}>
      {({ isActive }) => <><Icon name={icon} weight={isActive || on ? 2.6 : 1.9} />{label}</>}
    </NavLink>
  )
}

function NotConfigured() {
  return (
    <div className="min-h-screen grid place-items-center p-6">
      <div className="card p-6 max-w-sm text-center">
        <h1 className="display text-xl">Not connected</h1>
        <p className="mt-2 text-sm text-muted leading-relaxed">
          The Supabase environment variables are missing. Set <code className="font-bold text-ink">VITE_SUPABASE_URL</code> and{' '}
          <code className="font-bold text-ink">VITE_SUPABASE_ANON_KEY</code> in Netlify, then redeploy.
        </p>
      </div>
    </div>
  )
}
