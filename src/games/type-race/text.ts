import { WORDS } from './words'
import { shuffled } from '../../platform/kit'

// Written for this game.
const EASY = [
  'The sun is up and the park is wide awake. A small dog runs past the pond, and two ducks swim away as fast as they can.',
  'We packed a picnic with bread, cheese and red apples. Then the rain came, so we ate it all on the kitchen floor.',
  'My robot can wash cups, feed the cat and sing very loudly. It cannot find my socks, but nobody can.',
  'A tiny boat sailed over the bath sea. The captain was a rubber duck, and the crew were nine brave spoons.',
  'Grandpa planted one seed and gave it water every day. By summer the flower was taller than the garden wall.',
]
const NORMAL = [
  'Every strong habit begins as a very small one. Read a single page, walk around the block, or play one puzzle, and do it again tomorrow.',
  'The old lighthouse had not worked for thirty years, yet each evening someone climbed the stairs and polished the glass until it shone.',
  'A good chess player looks for the best move. A great one looks at the second best move too, and asks why it is not better.',
  'Bees tell each other where the flowers are by dancing. The angle shows the direction, and the length of the dance shows the distance.',
  'When the train finally stopped, the whole carriage smelled of oranges, and nobody would admit to having eaten them.',
  'Mountains look still, but some of them grow a few millimetres every year, about as fast as your fingernails grow in a month.',
  'The baker started work at three in the morning, when the only other lights in town belonged to the moon and one very hungry cat.',
]
const HARD = [
  'At 6:45 a.m., Priya checked the list: 3 maps, 12 biscuits, 1 torch (no batteries!), and a note that read, "Turn left at the crooked tree."',
  'Light takes about 8 minutes and 20 seconds to travel from the Sun to the Earth; look up, and you are seeing the past.',
  '"Is it broken?" asked Tom. "Not exactly," said the engineer, holding up two screws, a spring and half a teacup. "It is... resting."',
  'Octopuses have 3 hearts, blue blood and roughly 500 million neurons, two-thirds of which are in their arms, not their brain.',
  'The password had to contain 8 letters, 2 numbers & 1 symbol; so, naturally, everybody at No. 27 wrote theirs on the fridge.',
]
export type TextKind = 'easy' | 'normal' | 'hard' | 'words'
let last = ''
export function pickText(kind: TextKind): string {
  if (kind === 'words') return shuffled(WORDS).slice(0, 220).join(' ')
  const list = { easy: EASY, normal: NORMAL, hard: HARD }[kind]
  let t: string
  do t = list[Math.floor(Math.random() * list.length)]; while (t === last)
  return (last = t)
}
