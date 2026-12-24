# 🧠 MindGames

A portal of mind games, built for **learning and improving**, not just playing. Chess comes first.

**Stack:** React + TypeScript + Vite · Tailwind CSS · chess.js · react-chessboard · Stockfish 19 (WASM, runs in the browser) · Supabase (auth + Postgres + Realtime)

## What works now (Phase 1)

- **Portal shell:** home page, game catalog, sign in / sign up (email + Google), profile, and a ❤ **Support** button (UPI / WhatsApp / Telegram) in the header and footer
- **Play vs Computer:** 8 strength levels (~400 to 2800+), choose a color, **practice mode** (undo, hints, red arrow for the opponent's threat), click or drag to move, promotion picker, sounds, captured pieces, browse earlier moves
- **Game review:** Stockfish analyses every move. You get accuracy %, best / good / inaccuracy / mistake / blunder labels, the best alternative, an eval bar and graph, key moments, and ← → keyboard navigation
- **My games:** each finished game is saved (to Supabase when signed in, otherwise in the browser), with win/loss/draw filters, and you can review any of them
- **Analysis board:** paste any PGN to review it

## Run locally

```bash
npm install
cp .env.example .env.local   # optional: add Supabase keys to turn on accounts
npm run dev
```

Without Supabase keys the app runs in guest mode, and games are saved in the browser.

## Connect Supabase

1. Create a project at supabase.com.
2. **SQL Editor** → paste `supabase/migrations/20261224000000_init.sql` → **Run**. This creates every table (profiles, games, ratings, puzzles, challenges, friendships, repertoire, lessons, achievements) with Row Level Security.
3. **Project Settings → API**: copy the URL and the `anon` key into `.env.local`.
4. **Authentication → URL Configuration**: add your site URL (e.g. `http://localhost:5173` and your production domain).
5. Optional: **Authentication → Providers → Google** to turn on Google sign-in.

## Support / contribution settings

Edit `src/config.ts` → `SUPPORT`. If you add your UPI ID (VPA), e.g. `8193989452@ybl`, the dialog also shows a **Pay with UPI app** button and a QR code.

## Deploy

Static build (`npm run build` → `dist/`). `vercel.json` (Vercel) and `public/_redirects` (Netlify) send every route to the app. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the host's environment variables.

## Roadmap

- **Phase 2:** puzzles (Lichess CC0 database), puzzle rating, progress dashboard
- **Phase 3:** play a friend in real time (Supabase Realtime), clocks, Glicko-2 ratings, moves checked by Edge Functions
- **Phase 4:** opening trainer with spaced repetition, lessons, matchmaking, achievements and streaks
- **Phase 5:** friends, leaderboards, tournaments, anti-cheat, more mind games

## License note

Stockfish is GPLv3. The engine files in `public/engine/` are distributed unmodified from the `stockfish` npm package.
