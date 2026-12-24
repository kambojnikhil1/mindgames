import { Link, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Login from './pages/Login'
import Profile from './pages/Profile'
import ChessHome from './pages/chess/ChessHome'
import PlayAI from './pages/chess/PlayAI'
import Analysis from './pages/chess/Analysis'
import History from './pages/chess/History'
import Puzzles from './pages/chess/Puzzles'
import PuzzleRush from './pages/chess/PuzzleRush'
import Progress from './pages/chess/Progress'
import Online from './pages/chess/Online'
import ChallengePage from './pages/chess/ChallengePage'
import LiveGamePage from './pages/chess/LiveGame'
import Lessons from './pages/chess/Lessons'
import LessonPlayer from './pages/chess/LessonPlayer'
import Openings from './pages/chess/Openings'
import Achievements from './pages/chess/Achievements'
import Tournaments from './pages/chess/Tournaments'
import TournamentPage from './pages/chess/TournamentPage'
import Friends from './pages/Friends'
import PlayerProfile from './pages/PlayerProfile'
import Leaderboard from './pages/Leaderboard'
import Sudoku from './games/sudoku/Sudoku'
import Memory from './games/memory/Memory'
import Dashboard from './pages/Dashboard'
import SettingsPage from './pages/Settings'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="profile" element={<Profile />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="chess" element={<ChessHome />} />
        <Route path="chess/play" element={<PlayAI />} />
        <Route path="chess/analysis" element={<Analysis />} />
        <Route path="chess/history" element={<History />} />
        <Route path="chess/puzzles" element={<Puzzles />} />
        <Route path="chess/puzzles/rush" element={<PuzzleRush />} />
        <Route path="chess/progress" element={<Progress />} />
        <Route path="chess/online" element={<Online />} />
        <Route path="chess/challenge/:id" element={<ChallengePage />} />
        <Route path="chess/game/:id" element={<LiveGamePage />} />
        <Route path="chess/lessons" element={<Lessons />} />
        <Route path="chess/lessons/*" element={<LessonPlayer />} />
        <Route path="chess/openings" element={<Openings />} />
        <Route path="chess/achievements" element={<Achievements />} />
        <Route path="chess/tournaments" element={<Tournaments />} />
        <Route path="chess/tournaments/:id" element={<TournamentPage />} />
        <Route path="friends" element={<Friends />} />
        <Route path="u/:username" element={<PlayerProfile />} />
        <Route path="leaderboard" element={<Leaderboard />} />
        <Route path="sudoku" element={<Sudoku />} />
        <Route path="memory" element={<Memory />} />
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
  )
}
