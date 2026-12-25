# 🧠 MindGames

A portal of mind games, built for **learning and improving**, not just playing. Chess comes first.

**Stack:** React + TypeScript + Vite · Tailwind CSS · chess.js · react-chessboard · Stockfish 19 (WASM, runs in the browser) · Supabase (auth + Postgres + Realtime)

## Phase 1 (play and review)

- **Portal shell:** home page, game catalog, sign in / sign up (email + Google), profile, and a ❤ **Support** button (UPI / WhatsApp / Telegram) in the header and footer
- **Play vs Computer:** 8 strength levels (~400 to 2800+), choose a color, **practice mode** (undo, hints, red arrow for the opponent's threat), click or drag to move, promotion picker, sounds, captured pieces, browse earlier moves
- **Game review:** Stockfish analyses every move. You get accuracy %, best / good / inaccuracy / mistake / blunder labels, the best alternative, an eval bar and graph, key moments, and ← → keyboard navigation
- **My games:** each finished game is saved (to Supabase when signed in, otherwise in the browser), with win/loss/draw filters, and you can review any of them
- **Analysis board:** paste any PGN to review it

## Phase 2 (puzzles and progress)

- **Puzzle trainer:** real Lichess puzzles matched to your level, with 20+ theme filters (forks, pins, mate in 2, endgames…), hints, and a show-solution button
- **Puzzle rating:** Glicko-2, the same system Lichess uses. Only your first try at a puzzle counts, and when signed in the rating is calculated on the server so it can't be edited
- **Review mode:** missed puzzles come back after 1, 3, 7 and 21 days (spaced repetition)
- **Daily puzzle:** the same puzzle for everyone each day
- **Puzzle Rush:** 3 minutes, rising difficulty, 3 strikes, with your personal best
- **Progress dashboard:** rating graph, training streak and activity heatmap, strongest and weakest themes, results by computer level, and suggestions for what to train next
- 2,600 puzzles are bundled (`public/puzzles/sample.json`) so everything works before you import the full database

## Phase 3 (play people online)

- **Play a friend:** pick a time control (bullet to classical, or unlimited), your color, and rated or casual. Share the link on WhatsApp or Telegram, and the game starts when they accept
- **Open games lobby:** join anyone's open game. The list updates live
- **Live games:** moves and clocks sync in real time (Supabase Realtime). The server keeps the clock, so nobody can fake their time. Every move is checked by the `chess-game` Edge Function
- Draw offers, takeback requests, resign, abort (before move 2), timeouts, and **claim victory** if your opponent disconnects for 60 seconds
- **Rematch** with colors swapped, one click for each player
- **Glicko-2 ratings** for bullet, blitz, rapid and classical, shown on the Progress page; finished online games appear in My games and can be reviewed with Stockfish

## Phase 4 (learn and stay motivated)

- **Lessons:** 15 interactive lessons from Beginner (how the pieces move, castling, en passant, checkmate vs stalemate, queen and rook mates) through Intermediate (opening principles, forks, pins, skewers, discovered attacks, back-rank mates) to Advanced (opposition, Lucena, Philidor). Some steps are "play it out against Stockfish" (mate it, promote, or hold the draw). `npm run validate:lessons` checks every position and answer with Stockfish
- **Opening trainer:** explorer with names and book moves for 3,600+ named openings (Lichess opening data, CC0) and an optional engine evaluation; save any line to your White or Black repertoire, or add a ready-made starter set (Italian, London, Queen's Gambit, Caro-Kann, Sicilian, QGD)
- **Drills with spaced repetition:** play your side of each line from memory. Perfect lines come back after 1, 3, then about 8+ days (SM-2); missed lines come back in 10 minutes
- **Quick pairing:** one click finds an opponent at the same time control near your rating. The range widens the longer you wait
- **Achievements and streaks:** 19 badges (first win, beat Expert, 100 puzzles, lesson paths, repertoire, 7- and 30-day streaks…) with pop-up notifications, plus a "Today's training" card on the home page
- Guests get all of this in the browser; signing in saves it to their account

**After pulling Phase 4:** run `supabase/setup.sql` again in the SQL Editor (it's safe to re-run). It adds the matchmaking queue, achievements, streaks and drill history.

## Phase 5 (community and more mind games)

- **Friends:** search players by username, send and accept requests, see who is online and what they are rating, challenge a friend directly, or watch their live game. Direct challenges pop up wherever the player is on the site
- **Public profiles** (`/u/username`): ratings for every time control, win/draw/loss record, recent games with a Review link, achievements, and buttons to challenge, add or report
- **Spectating:** anyone can watch live games between people
- **Leaderboards:** bullet, blitz, rapid, classical and puzzle ratings (established players only: 5+ games, 20+ for puzzles, settled rating), with a friends-only view, plus Sudoku and Memory boards
- **Arena tournaments:** join any time while one runs and get paired as soon as your game ends. Win 2, draw 1, loss 0, double points on a winning streak, live standings. The site runs a **Daily Blitz Arena** (3+2, 8 pm India time), a daily **Bullet Blast** (1+0) and a **Sunday Rapid Arena** (10+0). Signed-in players can create their own and share the link
- **Fair play:** report a player from a game or their profile (engine use, sandbagging, abuse). When 3 different players report the same account for engine use within 30 days, it is put on hold: hidden from leaderboards and kept out of rated tournaments until reviewed. Moves are already validated on the server, and clocks are kept by the server
- **Sudoku:** generated puzzles with exactly one solution in four levels, a daily puzzle that is the same for everyone, notes, undo, hints (+30 s), mistake highlighting, keyboard controls, auto-pause, saved progress, and leaderboards
- **Memory:** a pair-matching game in three sizes, scored by moves and then time, with leaderboards

**After pulling Phase 5:** run `supabase/setup.sql` again in the SQL Editor.

## Phase 6 (themes, kids' modes and one dashboard)

- **Themes:** 10 themes (Midnight, Daylight, Space, Ocean, Candy, Jungle, Sunset, Lemonade, Arcade, Mint), light / dark / auto mode, 10 accent colours, animated backgrounds (aurora, stars, bubbles, floating emoji, retro grid), and switches for animations, sounds and bigger text. Open it with **🎨** in the header. Signed-in players' choices are saved to their account (`profiles.preferences`).
- **Game styles:** 13 chess boards and team-colour pieces (Pink vs Blue, Fire vs Ice and more); Sudoku with numbers, animals, fruits, space or colours, plus **Tiny 4×4** and **Junior 6×6** for young players; Memory card packs (animals, dinos and sea, food, space, sports) with 3D card flips. Confetti for wins, solved puzzles and finished lessons.
- **One account, one dashboard** (`/dashboard`): a single sign-in covers every game. The dashboard shows overall and per-game levels and XP, play time per game (active time only), streak, badges and a 14-day chart. Guests get the same dashboard from this device's data.
- Database: `play_time` table, `add_play_time` and `my_dashboard` RPCs; the streak now also counts Sudoku and Memory.

## Phase 7 (AI coach, materials and a livelier portal)

- **AI coach vs the computer:** every move gets a rating (Brilliant !!, Great !, Best ★, Excellent, Good, Book, Inaccuracy ?!, Mistake ?, Missed win, Blunder ??) shown as a badge on the board, with a plain-language explanation (what the move does, what it allows, what was better), the expected continuation, buttons to show the better move (green arrow) and the punishing reply (red arrow), a live chance-to-win bar and graph, and an evaluation bar. It runs on a second Stockfish so the opponent is never slowed down, and it never appears in online games. The after-game review uses the same ratings and explanations.
- **Settings page** (`/settings`): General (mode, themes, accent, background, animations, sounds, text size) and a tab per game. Switches for coach arrows, threat arrows in practice, eval bar, coordinates and a tilted 3D board.
- **Materials:** chess boards in wood, marble, glass, metal, water (animated) and stone, plus colour and kids' boards; pieces in 2D, 3D shaded, glass, metal (silver vs gold), wood (maple vs walnut) or neon. Sudoku boards and Memory card backs in plain, wood, glass, metal, water, paper or rainbow.
- **Themes:** 🌈 Rainbow Kids (extra colourful, bigger text, animal symbols) and 🎯 Focus (calm, no effects).
- **Full screen** on every game page, with settings available inside full screen.
- **Home page:** a board replaying Morphy’s Opera Game, a Sudoku filling itself in, Memory cards flipping, live portal stats (`portal_stats()` RPC: players, online now, games, puzzles, lessons, hours) and a “Why play mind games?” section.

## Phase 8 (a platform for 100+ games)

- **Games are plugins.** Each game is a folder in `src/games/<key>/` with a `manifest.ts`; the registry finds it automatically. Routes, the catalog, the game bar, play time, XP, the dashboard and leaderboards all come from the manifests. See **[docs/ADDING_A_GAME.md](docs/ADDING_A_GAME.md)** and `npm run new-game`.
- **Game catalog** at `/games`: search, categories, favourites, kids and new filters, “continue playing”. The header shows Dashboard · Games · Leaderboard · Friends, however many games there are.
- **Game bar** on every game: sub-pages, how to play, leaderboard, ☆ favourite, **⚙️ the game’s own settings** (boards, pieces, symbols, card packs…), full screen. The portal settings (🎨 and `/settings`) now hold only the portal’s look.
- **Game SDK** (`src/platform/sdk.ts`): per-game settings, cloud saves (`game_saves` table), scores, sounds, confetti.
- Each game and page loads on demand, and a crashing game shows an error card instead of breaking the portal.
- **Database (rerun `supabase/setup.sql`):** any game key accepted for scores and play time, leaderboards for any game (higher-is-better supported), cloud saves, a generic dashboard, totals across games, and a rate limit on score saves.
- **Chess:** clicking to move now highlights the piece and shows dots on its possible moves (a bug had hidden all square highlights). The computer waits at least 1 second and its piece slides visibly; both are adjustable in Chess ⚙️ Settings.

## Phase 9 (eleven more games, bots and an admin page)
- **New games:** Word Guess, Starfield, Reversi, Checkers, Number Merge, Mahjong Tiles, Minefield, Picture Logic, Binary Grid, Math Sprint and Type Race. Reversi and Checkers can be played online with a room code.
- **Bots:** 60 computer players with realistic names appear on leaderboards as targets, and as "bots ready to play" on the home page. They always carry a 🤖 badge, get no rank, and are never added to player numbers.
- **Admin page (`/admin`):** real players (online now, active, new, hours, per game) and bots shown separately, a player list, and bot controls.

**After pulling Phase 9:** run `supabase/setup.sql` again, then make yourself an admin by running this once in the SQL Editor with your own sign-in email:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'you@example.com'
on conflict do nothing;
```

### Reviewing fair-play reports

In the Supabase SQL Editor:

```sql
select * from fair_play_review;                                                       -- accounts with open reports
update profiles set fair_play_hold = false where username = 'someone';                -- clear a hold
update reports set status = 'dismissed' where reported_id = (select id from profiles where username = 'someone');
update profiles set fair_play_hold = true where username = 'cheater';                 -- put an account on hold yourself
```

## Run locally

```bash
npm install
cp .env.example .env.local   # optional: add Supabase keys to turn on accounts
npm run dev
```

Without Supabase keys the app runs in guest mode, and games are saved in the browser.

## Connect Supabase

1. Create a project at supabase.com.
2. **SQL Editor** → **New query** → paste the whole of `supabase/setup.sql` → **Run**. It creates every table (profiles, games, ratings, puzzles, challenges, friendships, repertoire, lessons, achievements) with Row Level Security, plus the puzzle and online-game functions. It's safe to run again at any time, for example after pulling new changes. (It's generated from the migrations with `node scripts/build-setup-sql.mjs`.) (`supabase/migrations/` holds the same SQL split into steps for the Supabase CLI.)
3. The project URL and publishable key are already in `.env`.
4. **Authentication → URL Configuration**: add your site URL (e.g. `http://localhost:5173` and your production domain).
5. Optional: **Authentication → Providers → Google** to turn on Google sign-in.

### Deploy the move server (needed for online play)

Online moves are checked by a small Edge Function. Deploy it once:

**From the dashboard (no tools needed):** Edge Functions → **Deploy a new function** → **Via Editor**. Name it exactly `chess-game`, replace the sample code with everything in `supabase/functions/chess-game/index.ts`, click **Deploy**. Then open the function's **Settings** (Details), turn **off** "Verify JWT" (the function checks the player's token itself), and save.

**Or with the CLI:**

```bash
npx supabase login
npx supabase link --project-ref azcgleigmbvjamalrbwu
npx supabase functions deploy chess-game --no-verify-jwt
```

### Import the full puzzle database (optional, recommended)

The site uses the bundled 2,600 puzzles until you import more. On your own computer (Node 22.15+), using the **service_role** key from Project Settings → API Keys (keep it secret: never put it in `.env` or the browser):

```bash
SUPABASE_URL=https://azcgleigmbvjamalrbwu.supabase.co SUPABASE_SERVICE_ROLE_KEY=your-service-role-key node scripts/import-puzzles.mjs --supabase --limit 300000
```

This downloads the Lichess database (~300 MB, CC0) and imports 300k of the best-rated puzzles, which is about 100 MB and fits the free tier.

## Support / contribution settings

Edit `src/config.ts` → `SUPPORT`. If you add your UPI ID (VPA), e.g. `8193989452@ybl`, the dialog also shows a **Pay with UPI app** button and a QR code.

## Deploy

**GitHub Pages (set up):** every push to `main` runs `.github/workflows/deploy.yml`, which builds with `BASE_PATH=/<repo>/` and publishes to `https://<user>.github.io/<repo>/`. In the repository go to **Settings → Pages** and set **Source** to **GitHub Actions** (once). Then add the site URL in Supabase under **Authentication → URL Configuration** (Site URL and Redirect URLs) so sign-in links come back to it.

**Other hosts:** static build (`npm run build` → `dist/`). `vercel.json` (Vercel) and `public/_redirects` (Netlify) send every route to the app. `.env` already holds the public Supabase settings; you can also set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the host's environment variables.

## Roadmap

- ~~Phase 4: opening trainer with spaced repetition, lessons, matchmaking, achievements and streaks~~ ✓
- ~~Phase 5: friends, leaderboards, tournaments, fair play, Sudoku and Memory~~ ✓
- ~~Phase 6: themes, kids' modes, one dashboard for all games, GitHub Pages~~ ✓
- ~~Phase 7: AI coach, board materials and 3D pieces, settings page, full screen, live home page~~ ✓
- ~~Phase 8: game platform (manifests, catalog, game bar, SDK, generic database)~~ ✓
- **Next ideas:** Go, in-game chat with friends, Swiss tournaments, automatic engine-similarity checks for reported games, mobile app (PWA)

## License note
The Word Guess dictionary comes from the `word-list` package (MIT). Picture Logic pictures are made from Noto Color Emoji (SIL Open Font License).


The opening names (`public/openings.json`, built by `scripts/build-openings.mjs`) come from [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0). Stockfish is GPLv3. The engine files in `public/engine/` are distributed unmodified from the `stockfish` npm package.
