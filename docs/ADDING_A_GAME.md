# Adding a game

MindGames is built so that a new game is **one folder**. The platform supplies the
rest: routing, the catalog, search and categories, the game bar (how to play,
leaderboard, favourite, settings, full screen), play-time tracking, XP and levels on
the dashboard, leaderboards, cloud saves, and an error boundary so a broken game can't
take the portal down. No database change is needed.

## 1. Scaffold it

```bash
npm run new-game -- word-search "Word Search" 🔤 word
```

That creates `src/games/word-search/` with three files:

| File | What it is |
| --- | --- |
| `manifest.ts` | Everything the platform needs to know: name, emoji, card colours, category, path, leaderboard, XP rules |
| `Game.tsx` | The game (a playable starter to replace) |
| `settings.tsx` | The game's own options, shown in its ⚙️ Settings drawer |

Run `npm run dev` and open `/word-search`. It's already in the catalog, dashboard
and leaderboards: the registry (`src/platform/registry.ts`) finds every
`src/games/*/manifest.ts` on its own.

Categories: `strategy`, `logic`, `memory`, `word`, `math`, `speed`, `puzzle`, `kids`.

## 2. Build the game

Import what you need from the SDK:

```ts
import { useGameSettings, useGameSave, submitScore, celebrate, playSound, useAuth } from '../../platform/sdk'
```

| API | Use it for |
| --- | --- |
| `useGameSettings(key, defaults)` | This game's options (theme, difficulty, symbols…). Saved per game and synced to the account. |
| `useGameSave(key, initial, slot?)` | Progress that survives a reload and follows the player to other devices (unfinished puzzle, unlocked levels). Small JSON. |
| `submitScore(userId, key, mode, timeMs, score?, higherIsBetter?)` | Call when a round ends. Feeds the leaderboard, the dashboard and XP. Works for guests too (saved on the device). |
| `celebrate()`, `playSound('win' \| 'pop' \| 'match' \| 'miss')` | Confetti and sounds (they respect the player's animation and sound settings). |
| `Section`, `Switch`, `chip`, `SurfacePicker` | Building blocks for `settings.tsx`, so every game's settings look alike. |
| `useTheme()` | Portal mode/colours, if the game needs to match them. |

Style with the existing Tailwind classes (`card`, `btn-primary`, `btn-ghost`,
`input`, `slate-*`, `emerald-*`). They follow the player's theme automatically.

### Rules of thumb

- **Game-specific settings go in the game**, through `useGameSettings` and
  `settings.tsx`. The portal settings page is only for the portal's look.
- A game owns everything under its `path`. For several pages, render nested
  `<Routes>` in the game and list them in `nav` (see `src/games/chess`).
- Keep heavy code (engines, word lists) behind dynamic imports so the game loads
  quickly and nothing loads for players who never open it. `load` is already lazy.
- Use `kids: true` for games suitable for young children and keep big tap targets.
- Set `idleMinutes` for thinking games, so long pauses still count as play time.

## 3. The manifest

```ts
const game: GameManifest = {
  key: 'word-search',            // URL-safe, also the database key. Never change it later.
  name: 'Word Search',
  emoji: '🔤',
  tagline: 'Find the hidden words',
  description: 'Two sentences for the catalog and the how-to-play panel.',
  category: 'word',
  tags: ['letters', 'daily'],     // extra search words
  status: 'beta',                 // 'live' | 'beta' | 'soon' (card only, no game)
  added: '2027-01-15',            // "New" badge for 30 days
  kids: true,
  colors: ['#38bdf8', '#1d4ed8'], // card gradient
  path: '/word-search',
  load: () => import('./Game'),
  settings: () => import('./settings'),
  preview: () => import('./preview'),   // animated thumbnail filling the top of the game's card
  resizable: { default: 560 },          // optional: player can resize the board (see below)
  featured: 4,                          // optional: show on the home page
  nav: [{ to: '', label: 'Play' }, { to: 'daily', label: 'Daily' }],
  howToPlay: ['Find every word in the grid.', 'Drag across the letters.'],
  leaderboard: {
    kind: 'score',
    rank: 'time',                 // 'time' | 'score_asc' (fewest moves) | 'score_desc' (most points)
    modes: () => [{ key: 'easy', label: 'Easy' }, { key: 'hard', label: 'Hard' }],
    note: 'Fastest time to find every word.',
  },
  xpHelp: 'Easy 10 · Hard 25',
  xp: (s) => (s.modes.easy?.plays ?? 0) * 10 + (s.modes.hard?.plays ?? 0) * 25,
  summary: (s) => [['Grids solved', String(s.plays)]],
}
```

`xp` and `summary` get the player's history: `plays` and, per mode,
`{ plays, best_time, best_low, best_high }`.

## 4. Card thumbnail, resizing, shared pieces

- **`preview.tsx`** is the animated picture on the game's card (home page and catalog).
  It is placed in an absolutely positioned box, so render a full-bleed scene
  (`<div className="absolute inset-0">…`). Use CSS animations or `useTicker` from
  `src/platform/motion.ts`; keep WebGL out of thumbnails. `.tile-3d` / `.tile-3d-plane`
  give you a tilted 3D stage. Without a preview the card shows a floating emoji.
- **Resizable board**: add `resizable` to the manifest, lay the page out with
  `<div className="stage-grid"><div className="stage-board">board…</div><div>side panel</div></div>`
  and drop `<ResizeHandle />` (from `src/platform/stage.tsx`) inside the board's box.
  The game bar then shows − / Size / + with presets and Fit to screen.
- **Playing cards**: `src/platform/cards/PlayingCard.tsx` (3D flip, card backs, jokers, felt table) and `src/platform/cards/deck.ts` (decks and shuffling, no React: import this one from engines).
- **3D games** (Ludo, Carrom) use three.js, imported only from the game's own `scene.ts`
  through a dynamic `import('./scene')`, so nobody downloads it until they open the game.

### Ready-made pieces for puzzle and board games

- `platform/kit.tsx` (exported by the SDK): `StartScreen`, `ResultCard`, `useClock` (pauses in a hidden tab), `useFinish`, `ShareButton`, and `rng` / `dayKey` for daily puzzles that are the same for everyone.
- `platform/duel.ts` + `DuelLobby.tsx`: describe the rules of a two-player game (`Rules`) and get four computer levels, two players on one device, and online rooms with a share code. See `src/games/reversi`.
- Bots on the leaderboard: add a row per mode to `bot_boards` in a new migration. Bots are always badged and never ranked.

## Offline play

Every game can be downloaded for offline play with no extra work. At build time
`scripts/offline-plugin.ts` works out which files each game needs (everything its manifest's
`load`/`settings` pull in) and writes `dist/offline.json` and the service worker `dist/sw.js`
(from `src/platform/offline/sw.js`). The ⬇️ Offline button in the game bar and the
`/offline` page (`src/pages/Offline.tsx`) use `src/platform/offline/offline.ts`.

- If your game fetches files from `public/` or fonts from a URL, list them in the manifest:
  `offlineFiles: ['/engine/x.wasm', 'https://fonts.googleapis.com/css2?family=…']`
  (plain string literals; the build reads them from the file).
- If part of the game needs the internet, say so: `onlineOnly: 'Live games against other people'`.
- Card thumbnails (`preview.tsx`) and home-page demos (`demo.tsx`) are always available offline.
- Turning offline support off for everyone: delete `src/platform/offline/sw.js`'s fetch handler,
  or stop emitting `sw.js`. Browsers drop a service worker whose file returns 404.

## Where each game lives

Everything a game needs is inside `src/games/<key>/`. To change one game, only open its folder:

| Game | Folder | Main files |
| --- | --- | --- |
| Chess | `src/games/chess` | `ChessApp.tsx` (routes), `pages/` (each screen), `core/` (board, engine, coach, puzzles, online) |
| Sudoku | `src/games/sudoku` | `Sudoku.tsx`, `engine.ts`, `look.tsx` (fonts, sizes, colours) |
| Memory | `src/games/memory` | `Memory.tsx` |
| Ludo 3D | `src/games/ludo` | `Ludo.tsx` (turns, UI), `engine.ts` (rules, computer), `scene.ts` (3D) |
| Carrom 3D | `src/games/carrom` | `Carrom.tsx` (rules, controls), `physics.ts` (physics, computer), `scene.ts` (3D) |
| Solitaire | `src/games/solitaire` | `Solitaire.tsx`, `engine.ts` |
| Word Guess | `src/games/word-guess` | `WordGuess.tsx`, `engine.ts`, `answers.ts` (only append), `dict4/5/6.ts` |
| Starfield | `src/games/starfield` | `Starfield.tsx`, `engine.ts` (single-solution generator) |
| Reversi | `src/games/reversi` | `Reversi.tsx`, `engine.ts` (rules for `platform/duel.ts`) |
| Checkers | `src/games/checkers` | `Checkers.tsx`, `engine.ts` (three rule sets) |
| Number Merge | `src/games/number-merge` | `NumberMerge.tsx`, `engine.ts` |
| Mahjong Tiles | `src/games/mahjong-tiles` | `MahjongTiles.tsx`, `Face.tsx`, `engine.ts` (layouts, winnable deals) |
| Minefield | `src/games/minefield` | `Minefield.tsx`, `engine.ts` (no-guess fields) |
| Picture Logic | `src/games/picture-logic` | `PictureLogic.tsx`, `engine.ts`, `pictures.ts` |
| Binary Grid | `src/games/binary-grid` | `BinaryGrid.tsx`, `engine.ts` |
| Math Sprint | `src/games/math-sprint` | `MathSprint.tsx`, `engine.ts` |
| Type Race | `src/games/type-race` | `TypeRace.tsx`, `text.ts`, `words.ts` |
| Crazy Eights | `src/games/crazy-eights` | `CrazyEights.tsx`, `engine.ts` |
| Rummy | `src/games/rummy` | `Rummy.tsx`, `engine.ts` (melds, best arrangement, computer) |
| Teen Patti | `src/games/teen-patti` | `TeenPatti.tsx`, `engine.ts` (hand ranks, betting, computer) |
| Mind your Farm | `src/games/farm` | `data.ts` (levels, prices, upgrades, difficulty), `engine.ts` (the rules), `tech.ts` (robots, belts and other machines), `villages.ts` (stops on the stage map pictures), `Farm.tsx` and `screens.tsx` (stage map, store, badges, menus, buttons), `TripMap.tsx` (the truck's road to market, with `route.ts`), `scene.ts` (draws the rules, taps), `critters.ts` (animals), `grass.ts`, `world.ts` (land, village, weather), `layout.ts` (where things stand), `sound.ts`. Models and sounds: `public/farm`, made by `scripts/farm-assets` |

## 5. Ship it

`npm run lint && npm run build`, commit, push to `main`. GitHub Pages deploys it.
Change `status` to `'live'` when it's ready.
