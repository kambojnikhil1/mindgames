# 🧠 MindGames

A portal of mind games, built for **learning and improving**, not just playing. Chess comes first.

**Stack:** React + TypeScript + Vite · Tailwind CSS · chess.js · react-chessboard · Stockfish 19 (WASM, runs in the browser) · Supabase (auth + Postgres + Realtime)

## What works now (Phase 1)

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

Static build (`npm run build` → `dist/`). `vercel.json` (Vercel) and `public/_redirects` (Netlify) send every route to the app. `.env` already holds the public Supabase settings; you can also set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the host's environment variables.

## Roadmap

- ~~Phase 4: opening trainer with spaced repetition, lessons, matchmaking, achievements and streaks~~ ✓
- **Phase 5:** friends, leaderboards, tournaments, anti-cheat, more mind games

## License note

The opening names (`public/openings.json`, built by `scripts/build-openings.mjs`) come from [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0). Stockfish is GPLv3. The engine files in `public/engine/` are distributed unmodified from the `stockfish` npm package.
