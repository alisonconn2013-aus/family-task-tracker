# Family Task Tracker

A shared to-do app for a family. Tasks have a **title**, an **assignee**, a **due date**, and a **done/not-done** status. Everyone in the family can create tasks and assign them to anyone. Email/password login, closed membership (admins add members), and automatic email reminders the **day before** and the **morning a task is due**.

**Stack:** Next.js (App Router) · Supabase (Postgres + Auth + RLS) · Resend (email) · Vercel (hosting + Cron).

---

## 1. Prerequisites

- **Node.js 18+** (to run/build locally). Install from <https://nodejs.org> or `brew install node`.
- A **Supabase** project and a **Vercel** account (you have these).
- A free **Resend** account: <https://resend.com>.

## 2. Configure Supabase

1. **Create the database schema.** In the Supabase dashboard → **SQL Editor**, paste the contents of [`supabase/schema.sql`](supabase/schema.sql) and run it. This creates `profiles` + `tasks`, row-level security, and a trigger that auto-creates a profile whenever you add a member.
2. **Turn off public signups** (closed system). Dashboard → **Authentication → Sign In / Providers → Email** (or **Auth → Settings**) and disable **"Allow new users to sign up."** Members are added by you instead.
3. **Grab your keys.** Dashboard → **Project Settings → API**: the Project URL, the `anon` public key, and the `service_role` secret key.

## 3. Local setup

```bash
cd family-task-tracker
npm install
cp .env.local.example .env.local   # then fill in the values
npm run dev                        # http://localhost:3000
```

Fill `.env.local`:

| Variable | Where to get it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API (secret) |
| `RESEND_API_KEY` | Resend → API Keys |
| `REMINDER_FROM_EMAIL` | `Family Tasks <onboarding@resend.dev>` for testing, or your verified domain |
| `CRON_SECRET` | any long random string you make up |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` locally; your Vercel URL in production |

## 4. Add family members

No public signup — add each member with the helper script:

```bash
node scripts/add-member.mjs "mom@example.com" "TempPass123!" "Mom"
node scripts/add-member.mjs "kid@example.com" "TempPass123!" "Alex"
```

They can sign in immediately at `/login` and change their password later. (You can also add users from the Supabase dashboard → **Authentication → Users → Add user**; the trigger creates their profile automatically.)

## 5. Deploy to Vercel

1. Push this folder to a Git repo and **Import** it in Vercel (or `vercel` via CLI).
2. In Vercel → **Project → Settings → Environment Variables**, add every variable from `.env.local`, but set `NEXT_PUBLIC_APP_URL` to your real Vercel URL.
3. Deploy. The cron in [`vercel.json`](vercel.json) automatically registers — it calls `/api/cron/reminders` daily and Vercel sends the `Authorization: Bearer $CRON_SECRET` header for you.

### Reminder timing / timezone

The cron runs at **13:00 UTC** (`0 13 * * *`) ≈ 8–9am US Eastern. Edit the `schedule` in `vercel.json` to match your timezone (the value is in UTC). Each task gets at most one "day before" and one "day of" email, tracked by flags on the row so it never double-sends.

> Note: due-date comparison in the cron uses UTC dates. If your family is far from UTC, set the cron hour so "today" in UTC lines up with your local morning.

## How it works

- **Auth & access** — Supabase email/password via `@supabase/ssr`. Middleware (`src/middleware.ts`) refreshes sessions and redirects signed-out visitors to `/login`. RLS only lets authenticated users read/write.
- **Tasks** — created/toggled/deleted via Server Actions (`src/app/tasks/actions.ts`); the UI lives in `src/components/TasksClient.tsx` with Open / Mine / Done / All filters.
- **Reminders** — `src/app/api/cron/reminders/route.ts` finds not-done tasks due tomorrow/today, emails the assignee through Resend, and sets the sent-flag.

## Testing the reminder job locally

```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/cron/reminders
```

Create a task due today or tomorrow (assigned to someone with a real inbox) first, then run the curl.
