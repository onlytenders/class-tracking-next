# class-tracking

A small app for tracking a class in real time. The teacher creates a room and
gets a code; students join with that code. Each student has two buttons —
"got it" and "stuck". The teacher's dashboard shows everyone's current task
and whether they're working, thinking, or need help.

There's no backend of our own — the client talks to Supabase directly, and
realtime updates are pushed over Supabase's websocket channel.

## Stack

- Vite + React + TypeScript
- Tailwind v3
- Supabase (Postgres + Realtime)
- Deployed as a static SPA on Vercel

## Setup

1. Create a Supabase project at https://supabase.com.
2. Open the SQL Editor and run [`supabase_setup.sql`](./supabase_setup.sql).
   It creates the tables, RLS policies, and enables realtime. Re-running is
   safe.
3. Copy `.env.local.example` to `.env.local` and fill in your project URL and
   publishable (anon) key from Supabase → Project Settings → API.
4. `npm install`
5. `npm run dev`

## How it works

Two tables, `rooms` and `students`. A room is just a 5-character code.
A student row tracks the current task, status, and the time of their last
action.

The teacher's dashboard subscribes to changes on `students` filtered by room
code, so every insert/update is reflected immediately. Each student also
joins the room's realtime channel and tracks themselves via Supabase
Presence — when a tab closes or loses connection, the teacher's view drops
them within about 30 seconds.

Idle detection runs on the student's own client. After 5 seconds of no input
the status flips to `thinking`; after 20 seconds, to `needs_help`. Both
writes are guarded by a monotonic action counter and a server-side
`last_action_at` check so a stale write can't override a newer one.

Tasks are hardcoded in `src/lib/types.ts` — change the array, redeploy.

## Deploy to Vercel

Import the repo on Vercel. Framework preset is detected as Vite.

Set two environment variables in the project settings:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

`vercel.json` rewrites all routes to `index.html` so client-side routing
works on refresh.

## Caveats

- Anyone with the URL can create rooms and join them. There's no auth.
- The publishable key ships in the bundle. That's expected — Supabase's
  RLS is the actual access control. The policies in `supabase_setup.sql`
  allow inserts and selects but block deletes, and block updates on
  `rooms` entirely. Students can still update each other's rows; locking
  that down properly would require real auth.
- `sessionStorage` keeps the student's identity per tab. Close the tab and
  you'll need to rejoin (you'll get a new row).
- If you grow past a few hundred concurrent students per room, the
  unfiltered realtime fan-out will start to bite.

## Layout

```
src/
  lib/         supabase client, shared types and constants
  components/  shared UI bits
  pages/       Landing, Teacher{Create,Room}, Student{Join,Room}
supabase_setup.sql  database schema + RLS
vercel.json         SPA rewrite for client-side routes
```
