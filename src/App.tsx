import { Suspense, lazy } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import { GAMES } from './platform/registry'
import GameShell, { Spinner } from './platform/GameShell'

const Login = lazy(() => import('./pages/Login'))
const Offline = lazy(() => import('./pages/Offline'))
const Profile = lazy(() => import('./pages/Profile'))
const Friends = lazy(() => import('./pages/Friends'))
const PlayerProfile = lazy(() => import('./pages/PlayerProfile'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const SettingsPage = lazy(() => import('./pages/Settings'))
const Admin = lazy(() => import('./pages/Admin'))
const Catalog = lazy(() => import('./pages/Catalog'))

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="games" element={<Catalog />} />
          <Route path="offline" element={<Offline />} />
          <Route path="login" element={<Login />} />
          <Route path="profile" element={<Profile />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="admin" element={<Admin />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="friends" element={<Friends />} />
          <Route path="u/:username" element={<PlayerProfile />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          {/* Every game from src/games/<key>/manifest.ts owns its path and everything below it. */}
          {GAMES.map((g) => (
            <Route key={g.key} path={`${g.path.replace(/^\//, '')}/*`} element={<GameShell game={g} />} />
          ))}
          <Route
            path="*"
            element={
              <div className="text-center">
                <p className="mb-4 text-slate-400">Page not found.</p>
                <Link to="/" className="btn-primary">Go home</Link>
              </div>
            }
          />
        </Route>
      </Routes>
    </Suspense>
  )
}
