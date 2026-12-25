// Chess owns everything under /chess. Each page loads on demand.
import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'

const ChessHome = lazy(() => import('./pages/ChessHome'))
const PlayAI = lazy(() => import('./pages/PlayAI'))
const Analysis = lazy(() => import('./pages/Analysis'))
const History = lazy(() => import('./pages/History'))
const Puzzles = lazy(() => import('./pages/Puzzles'))
const PuzzleRush = lazy(() => import('./pages/PuzzleRush'))
const Progress = lazy(() => import('./pages/Progress'))
const Online = lazy(() => import('./pages/Online'))
const ChallengePage = lazy(() => import('./pages/ChallengePage'))
const LiveGamePage = lazy(() => import('./pages/LiveGame'))
const Lessons = lazy(() => import('./pages/Lessons'))
const LessonPlayer = lazy(() => import('./pages/LessonPlayer'))
const Openings = lazy(() => import('./pages/Openings'))
const Achievements = lazy(() => import('./pages/Achievements'))
const Tournaments = lazy(() => import('./pages/Tournaments'))
const TournamentPage = lazy(() => import('./pages/TournamentPage'))

export default function ChessApp() {
  return (
    <Routes>
      <Route index element={<ChessHome />} />
      <Route path="play" element={<PlayAI />} />
      <Route path="analysis" element={<Analysis />} />
      <Route path="history" element={<History />} />
      <Route path="puzzles" element={<Puzzles />} />
      <Route path="puzzles/rush" element={<PuzzleRush />} />
      <Route path="progress" element={<Progress />} />
      <Route path="online" element={<Online />} />
      <Route path="challenge/:id" element={<ChallengePage />} />
      <Route path="game/:id" element={<LiveGamePage />} />
      <Route path="lessons" element={<Lessons />} />
      <Route path="lessons/*" element={<LessonPlayer />} />
      <Route path="openings" element={<Openings />} />
      <Route path="achievements" element={<Achievements />} />
      <Route path="tournaments" element={<Tournaments />} />
      <Route path="tournaments/:id" element={<TournamentPage />} />
      <Route path="*" element={<p className="text-slate-400">This chess page doesn’t exist.</p>} />
    </Routes>
  )
}
