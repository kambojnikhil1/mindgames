// Chess owns everything under /chess. Each page loads on demand.
import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'

const ChessHome = lazy(() => import('../../pages/chess/ChessHome'))
const PlayAI = lazy(() => import('../../pages/chess/PlayAI'))
const Analysis = lazy(() => import('../../pages/chess/Analysis'))
const History = lazy(() => import('../../pages/chess/History'))
const Puzzles = lazy(() => import('../../pages/chess/Puzzles'))
const PuzzleRush = lazy(() => import('../../pages/chess/PuzzleRush'))
const Progress = lazy(() => import('../../pages/chess/Progress'))
const Online = lazy(() => import('../../pages/chess/Online'))
const ChallengePage = lazy(() => import('../../pages/chess/ChallengePage'))
const LiveGamePage = lazy(() => import('../../pages/chess/LiveGame'))
const Lessons = lazy(() => import('../../pages/chess/Lessons'))
const LessonPlayer = lazy(() => import('../../pages/chess/LessonPlayer'))
const Openings = lazy(() => import('../../pages/chess/Openings'))
const Achievements = lazy(() => import('../../pages/chess/Achievements'))
const Tournaments = lazy(() => import('../../pages/chess/Tournaments'))
const TournamentPage = lazy(() => import('../../pages/chess/TournamentPage'))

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
