import { useEffect } from 'react'
import { celebrate } from '../lib/celebrate'
import { sounds } from '../chess/sound'

/** Drop this in JSX: it fires confetti (and a fanfare) once when `when` turns true. */
export default function Celebrate({ when, sound = true }: { when: boolean; sound?: boolean }) {
  useEffect(() => {
    if (!when) return
    celebrate()
    if (sound) sounds.win()
  }, [when, sound])
  return null
}
