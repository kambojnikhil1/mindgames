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

## Run locally

```bash
npm install
cp .env.example .env.local   # optional: add Supabase keys to turn on accounts
npm run dev
```

Without Supabase keys the app runs in guest mode, and games are saved in the browser.

## Connect Supabase

1. Create a project at supabase.com.
2. **SQL Editor** → **New query** → paste `supabase/migrations/20261224000000_init.sql` → **Run**. Then do the same with `supabase/migrations/20261224010000_puzzles.sql`. Together they create every table (profiles, games, ratings, puzzles, challenges, friendships, repertoire, lessons, achievements) with Row Level Security, plus the puzzle functions.
3. **Project Settings → API Keys**: copy the `anon` `public` key into `VITE_SUPABASE_ANON_KEY` in `.env` (the project URL is already filled in).
4. **Authentication → URL Configuration**: add your site URL (e.g. `http://localhost:5173` and your production domain).
5. Optional: **Authentication → Providers → Google** to turn on Google sign-in.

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

- **Phase 3:** play a friend in real time (Supabase Realtime), clocks, Glicko-2 ratings, moves checked by Edge Functions
- **Phase 4:** opening trainer with spaced repetition, lessons, matchmaking, achievements and streaks
- **Phase 5:** friends, leaderboards, tournaments, anti-cheat, more mind games

## License note

Stockfish is GPLv3. The engine files in `public/engine/` are distributed unmodified from the `stockfish` npm package.
