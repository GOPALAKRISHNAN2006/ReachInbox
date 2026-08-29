## Module 0 — Load the spec (run once, first)

Paste this first, in its own message, with the original requirements doc attached/pasted above it.

```
Before writing any code, read the full requirements doc I've pasted above and save it verbatim
as SPEC.md in the repo root. Do not start building yet.

Then create an empty IMPLEMENTATION_LOG.md in the repo root with just a title
"# Implementation Log" — every module from now on will append to this file.

Reply with:
1. A bullet list of every hard constraint you found (things marked "must", "required",
   "non-negotiable", or "❌").
2. Any requirement you find ambiguous or contradictory, with your proposed interpretation.
3. Confirm SPEC.md and IMPLEMENTATION_LOG.md were created.

Do not generate any implementation code in this step.
```

Read its ambiguity list carefully before proceeding — this is your cheapest checkpoint.

---

## Module 1 — Monorepo scaffold + Docker infra

```
Set up the project scaffold per SPEC.md. Do not implement business logic yet — this module is
infra only.

1. Create a monorepo: apps/backend (Express + TypeScript) and apps/frontend
   (Next.js + TypeScript + Tailwind).
2. Create docker-compose.yml with services: postgres, redis, elasticsearch (single-node,
   security disabled for local dev). Use named volumes so data survives `docker compose down`
   (not `down -v`).
3. Backend: TypeScript config, ESLint, a health-check route (GET /health) that pings Postgres,
   Redis, and Elasticsearch and reports each connection's status individually.
4. Frontend: Next.js app router, Tailwind configured, a placeholder home page.
5. .env.example files in both apps listing every env var you anticipate needing across the
   whole project (DB creds, REDIS_URL, ES_URL, GOOGLE_CLIENT_ID/SECRET, SLACK_CLIENT_ID/SECRET,
   SMTP creds, MAX_EMAILS_PER_HOUR, MIN_DELAY_SECONDS, worker concurrency) — even ones not used
   yet, so I know what I'll need to fill in later.
6. Root README.md with setup instructions: clone, docker compose up, install deps, run dev.

Acceptance check you must run and show me the output of:
- `docker compose up -d` then `curl localhost:<backend-port>/health` returns 200 with all
  three services reporting "connected".

After finishing, append a section to IMPLEMENTATION_LOG.md titled "## Module 1: Scaffold" with:
- Files/folders created
- Any decisions you made that weren't specified (port numbers, package manager, etc.) and why
- The exact commands I need to run to verify this module myself
- Anything you skipped or deferred and why

Then give me a short chat summary of the same.
```

---

## Module 2 — Database schema & migrations

```
Design and implement the relational schema per SPEC.md. Use [Postgres — confirm this matches
what we set up in Module 1] with [your ORM/query builder choice — tell me which and why].

Tables needed (adjust names/fields as you see fit, but justify deviations):
- senders: id, email, display_name, smtp credentials reference, created_at
- emails: id, sender_id, recipient_email, subject, body, status (scheduled/sent/failed),
  scheduled_at, sent_at, bullmq_job_id, idempotency_key (unique), created_at, updated_at
- rate_limit_windows or equivalent, if you're doing DB-backed counters instead of pure Redis
  (explain your choice either way — this gets implemented properly in Module 6, just make sure
  the schema supports it now)
- users: id, google_id, email, name, avatar_url — for Google OAuth (Module 9)
- slack_connections: id, user_id (or tenant/sender reference), team_id, access_token or
  webhook_url, connected_at — for Slack OAuth (Module 7)

Write migrations (not just a schema dump) so the schema is versioned and re-runnable.
Add a seed script that inserts 2-3 fake senders so I have something to test with.

Acceptance check: run migrations against the dockerized DB from Module 1, run the seed script,
and show me the output of a query listing the seeded senders.

Append "## Module 2: Database Schema" to IMPLEMENTATION_LOG.md with: final schema (table +
column list), why you chose this ORM/structure, how to run migrations, how to reset the DB
during dev, and any deviations from what I described above.

Then give me a short chat summary.
```

---

## Module 3 — BullMQ core: schedule + send (single email, no rate limiting yet)

```
Implement the core scheduling pipeline for a SINGLE email end-to-end, deliberately without
rate limiting, concurrency tuning, or Slack yet — those come later. Get the simplest version
correct first.

1. POST /api/emails/schedule — accepts sender_id, recipient_email, subject, body, scheduled_at.
   Inserts a row into `emails` with status=scheduled, then adds a BullMQ delayed job (delay =
   scheduled_at - now) to a queue named "email-send". Store the returned BullMQ job id back on
   the email row.
2. A BullMQ Worker (separate process/entrypoint, not inline in the API process — tell me how
   you're running it, e.g. `npm run worker`) that processes "email-send" jobs: sends via
   Nodemailer to Ethereal (use Ethereal's createTestAccount API to generate creds at startup if
   none are configured), then updates the email row to status=sent, sent_at=now.
   On failure, mark status=failed and let BullMQ's retry mechanism handle retries
   (configure a sane retry count + backoff, document what you chose).
3. GET /api/emails?status=scheduled|sent — lists emails from the DB (not from BullMQ directly)
   so the frontend can query without touching Redis.

Do NOT use any cron library or setInterval-based polling to trigger sends — the BullMQ delayed
job's own timer is the trigger. Confirm in your report that no cron/polling was used anywhere.

Acceptance check you must actually perform and show me:
- Schedule an email for ~30 seconds in the future via curl/Postman.
- Show the worker log picking it up and sending it via Ethereal (paste the Ethereal preview URL
  it returns — Nodemailer's Ethereal transport gives you a preview link per email).
- Show the DB row transitioning from scheduled to sent.

Append "## Module 3: Core Scheduling" to IMPLEMENTATION_LOG.md: architecture diagram in text
(API -> DB + queue -> Worker -> Ethereal -> DB update), how to run the worker, retry/backoff
config chosen, and the Ethereal preview URL from your test run.

Then give me a short chat summary.
```

---

## Module 4 — Restart-safety & idempotency

```
This module proves the two hardest non-negotiable constraints from SPEC.md: no job loss/
duplication across restarts, and idempotency.

1. Idempotency: add an idempotency_key to every scheduled email (generate one if the client
   doesn't supply it) and make the worker check-and-set atomically (e.g. a Redis SETNX or a DB
   unique constraint + conditional update) before sending, so a job that gets processed twice
   (e.g. due to a BullMQ retry after a crash mid-send) cannot send the email twice.
2. Confirm BullMQ's Redis-backed queue already survives process restarts by design (delayed
   jobs live in Redis, not in the Node process's memory) — but verify this isn't broken by your
   own code (e.g. don't cache scheduled jobs in an in-memory array anywhere).
3. Write an actual restart-safety test script (can be a shell script or a documented manual
   test) that:
   a. Schedules an email 60 seconds out.
   b. Kills the worker process (and optionally the API process) after 10 seconds.
   c. Restarts both.
   d. Confirms the email still sends at approximately the original scheduled time (not
      immediately, not never) and only once.

Run this test yourself and paste the real output/timestamps into your report — don't just
describe the logic.

Append "## Module 4: Restart Safety & Idempotency" to IMPLEMENTATION_LOG.md with the test
script, the actual output from running it, and an explanation of the idempotency mechanism.

Then give me a short chat summary, and explicitly flag if you found anything in Module 3 that
needed fixing to make this work.
```

---

## Module 5 — Worker concurrency + min delay between sends

```
Add configurable throughput controls to the worker from Module 3, per SPEC.md section 2.

1. Worker concurrency: make it configurable via env var (e.g. WORKER_CONCURRENCY), passed into
   BullMQ's Worker options. Confirm/document that your send + idempotency-check logic
   (Module 4) is safe when multiple jobs run concurrently — no shared mutable state race
   conditions.
2. Minimum delay between individual sends: implement via BullMQ's limiter option on the Worker
   (preferred, since it's built for this) — set max: 1, duration: <MIN_DELAY_MS>, configurable
   via env var. If you choose custom in-worker delay logic instead, justify why over the
   built-in limiter.

Acceptance check: schedule 5 emails for the same instant, run with concurrency=2 and a 2-second
min delay, and show me worker logs with timestamps proving sends are spaced out correctly.

Append "## Module 5: Concurrency & Delay" to IMPLEMENTATION_LOG.md with the exact config used,
why you chose limiter vs custom delay, and the timestamped log output from your test.

Then give me a short chat summary.
```

---

## Module 6 — Per-sender hourly rate limiting + requeue behavior

```
Implement the hourly rate limit per SPEC.md — this is the trickiest correctness requirement,
so before writing code, first explain your plan to me in plain English (a few sentences) and
wait for me to say "go" before implementing. [If you're pasting this and want it to just
proceed, delete this sentence and the word "go" instruction below.]

Requirements:
1. Per-sender limit, configurable via env (e.g. MAX_EMAILS_PER_HOUR_PER_SENDER), not hardcoded.
2. Counters must be Redis- or DB-backed, keyed by (sender_id + hour_window), safe across
   multiple worker instances — no in-memory counting.
3. When a sender's hourly limit is hit: do NOT fail or drop the job. Instead reschedule it into
   the next available hour window (re-add as a new/updated BullMQ delayed job with adjusted
   delay), preserving relative send order among that sender's queued emails as much as
   possible.
4. This must behave correctly for a burst (SPEC.md mentions 1000+ emails scheduled at once) —
   you don't need to actually send 1000 via Ethereal, but write a test that schedules e.g. 20
   emails for one sender with a limit of 5/hour and shows the first 5 sending and the rest
   getting pushed to the next window in order.

Acceptance check: run the 20-email/5-per-hour test above and show me the DB state afterward —
5 sent, 15 rescheduled with scheduled_at times in the next window(s), still in original order.

Append "## Module 6: Rate Limiting" to IMPLEMENTATION_LOG.md with: the Redis/DB key scheme,
the requeue algorithm explained, trade-offs (e.g. what happens to fairness across senders if
one sender floods the queue), and the test output.

Then give me a short chat summary.
```

---

## Module 7 — Slack OAuth + rate-limit notification

```
Implement live Slack notifications per SPEC.md. This must be a real OAuth flow and a real
Slack API call — no webhook URL pasted manually, no console.log standing in for a notification.

1. Backend: Slack OAuth routes (/api/slack/connect redirects to Slack's authorize URL,
   /api/slack/callback exchanges the code for a token and stores it against the relevant
   user/tenant/sender in the slack_connections table from Module 2).
2. When the rate limiter (Module 6) hits a sender's hourly cap, look up whether that
   sender/tenant has a connected Slack integration. If yes, call the Slack API
   (chat.postMessage, or an incoming webhook if that's what you stored) with a message like
   "Sender <email> hit its hourly limit (<limit>/hr). N emails rescheduled to <next window>."
   If no connection exists, skip silently — do not throw or crash.
3. Handle reconnect: if a user disconnects and later reconnects, notifications should resume
   without restarting the server (i.e. don't cache the "no token" result forever — check fresh
   or invalidate any cache on reconnect).

Note: you'll need a real Slack app's client ID/secret for this — tell me exactly what to set up
in the Slack API dashboard (OAuth scopes, redirect URI) if I haven't given you credentials yet,
and stop there until I provide them.

Acceptance check once credentials are in place: connect Slack via the real OAuth flow, trigger
a rate-limit hit (reuse the Module 6 test), and paste a screenshot or the API response showing
the message actually landed in Slack.

Append "## Module 7: Slack Integration" to IMPLEMENTATION_LOG.md with the OAuth scopes used,
where tokens are stored, the notification trigger logic, and proof of a real message sent.

Then give me a short chat summary.
```

---

## Module 8 — Elasticsearch indexing + search

```
Make scheduled/sent emails searchable per SPEC.md.

1. On every email create and every status update (scheduled -> sent/failed), index/update the
   corresponding document in Elasticsearch (index name e.g. "emails"). Fields: recipient_email,
   subject, body, sender_email, status, scheduled_at, sent_at.
2. GET /api/emails/search?q=<query>&status=<optional> — searches subject/body/recipient via ES
   and returns matching email records (merge with or read straight from ES, your call —
   document which).
3. Handle ES being briefly unavailable gracefully — indexing failures should not fail the
   email scheduling/sending flow itself (log and continue, maybe a retry queue if you want to
   go further, but don't block core email functionality on ES health).

Acceptance check: schedule and send a couple of test emails with distinctive subject text, then
curl the search endpoint with a partial match and show me the results.

Append "## Module 8: Search" to IMPLEMENTATION_LOG.md with index mapping, when indexing
happens, the ES-down fallback behavior, and the test search output.

Then give me a short chat summary.
```

---

## Module 9 — Bull-board (live queue dashboard)

```
Expose a live BullMQ dashboard per SPEC.md, using @bull-board (or an equivalent maintained
library — tell me which and why if different) mounted at e.g. /admin/queues on the backend.

Requirements:
- Show the "email-send" queue with live job counts (waiting/delayed/active/completed/failed).
- Basic auth or a simple gate on this route (don't leave it wide open) — simplest reasonable
  approach is fine, document it.

Acceptance check: schedule a batch of test emails, open the dashboard in a browser, and
describe/screenshot what you see (delayed jobs counting down, moving to completed as they send).

Append "## Module 9: Queue Dashboard" to IMPLEMENTATION_LOG.md with the route, the auth
mechanism, and a screenshot or description of it working.

Then give me a short chat summary.
```

---

## Module 10 — Frontend shell: Google OAuth + layout matching Figma

```
Build the frontend shell per SPEC.md and the attached wireframe screenshots. Match the
wireframes closely — specifics below are taken directly from the screenshots.

1. Login screen (screenshot 1): centered card on a white background, "Login" heading, a
   "Login with Google" button (light green background, Google "G" icon, rounded), a divider
   line with "or sign up through email" text, an "Email ID" input, a "Password" input, and a
   solid green full-width "Login" button below. Implement REAL Google OAuth (not the email/
   password fields — those can be non-functional placeholders per SPEC.md's "no mock" note
   applying to the Google flow specifically; tell me if you think email/password should also be
   functional and why).
2. After Google login, redirect to the dashboard (screenshots 2/3):
   - Left sidebar: "ONB" wordmark/logo at top, below it a user card showing avatar, name
     ("Oliver Brown"), and email, with a dropdown affordance next to it (this should show the
     real logged-in user's name/email/avatar from Google, and the dropdown should contain
     Logout).
   - A green outlined pill "Compose" button below the user card.
   - A "CORE" section label, then two nav items with icons and counts: "Scheduled" (clock icon)
     and "Sent" (paper-plane icon), each showing a live count badge.
   - Main panel: a top search bar with a search icon, a filter icon, and a refresh icon, then a
     list of email rows below.

Use Next.js app router, Tailwind, TypeScript throughout. Structure reusable components (Sidebar,
UserCard, NavItem, SearchBar) — no business logic (email list data) in this module yet, that's
Module 12; wire the layout with placeholder/empty data for now.

Acceptance check: show me the login page and the post-login shell rendering, with real Google
account info populating the sidebar user card after a real OAuth login.

Append "## Module 10: Frontend Shell & Auth" to IMPLEMENTATION_LOG.md with component structure,
how Google OAuth is wired (NextAuth.js or custom — state your choice and why), and how
logout works.

Then give me a short chat summary.
```

---

## Module 11 — Scheduled & Sent list views + email detail view

```
Build out the two list views and the detail view, per SPEC.md and the wireframe screenshots.

1. Scheduled tab (screenshot 2) and Sent tab (screenshot 3): each row shows recipient
   ("To: <name>"), a small colored status/time badge (e.g. orange badge with the scheduled
   timestamp like "Tue 9:15:12 AM" for scheduled items, green "Sent" badge for sent items),
   the subject in bold followed by a truncated preview of the body, and a star icon on the far
   right. Match this row layout for both tabs.
2. Both lists need: a loading state (skeleton rows), an empty state (per SPEC.md — friendly
   message + icon when there are no scheduled/sent emails), and real data fetched from the
   GET /api/emails?status=... endpoint from Module 3.
3. Detail view (screenshot 4): clicking a row opens a detail view with a back arrow and the
   subject as the header (SPEC.md doesn't require a message-ID suffix like in the mock — you
   can omit "| MJWYT44 BM#52W01" unless you want to add a real internal reference), top-right
   icons (star, archive, delete — archive/delete can be no-ops or real per your judgement,
   tell me which), sender avatar/initial, sender name + email, "to me", timestamp, and the body
   text. Any file attachments (if the email had an uploaded list or images associated) shown
   as thumbnail cards with filename + size below the body.

Acceptance check: show scheduled and sent tabs populated with real data from your Module 3/6
test runs, both loading and empty states (temporarily clear the DB or filter to prove empty
state), and a working detail view.

Append "## Module 11: List & Detail Views" to IMPLEMENTATION_LOG.md with component structure
and data flow (API -> React Query/SWR/fetch — state your choice).

Then give me a short chat summary.
```

---

## Module 12 — Compose New Email flow (the big one)

```
Build the Compose flow per SPEC.md and screenshots 5, 6, and 7 — this is the most detailed
screen in the wireframes, match it closely.

Layout (screenshots 5-7):
- Header: back arrow, "Compose New Email" title, top-right icons: paperclip (attach), clock
  (opens the "Send Later" popover), and a green "Send Later" pill button (label changes to
  "Send" when no future time is picked — screenshot 5 shows the popover open with "Send" as the
  main button, screenshots 6/7 show "Send Later" as the idle label; implement whichever labeling
  logic makes sense and tell me your reasoning).
- "From" field: dropdown of the logged-in user's configured sender addresses (from the `senders`
  table — for now, just the seeded senders from Module 2, until real per-user sender management
  exists).
- "To" field: starts as a plain text input with placeholder "recipient@example.com" and an
  "Upload List" link on the right (screenshot 6). After uploading a CSV/text file of leads, it
  converts to email chips (screenshot 7: first 3 emails shown as pill chips, then a "+4" overflow
  chip for the rest). Parse the file and show the total count of valid email addresses detected
  (SPEC.md requirement) — validate emails and tell me how you handle invalid rows (skip + report
  count, vs reject the whole file).
- "Subject" field.
- "Delay between 2 emails" and "Hourly Limit" — two small numeric inputs side by side, both
  defaulting to "00" placeholder, both required per SPEC.md (these map to the backend's
  MIN_DELAY and per-sender hourly limit for THIS specific send batch — confirm with me whether
  these should override the global env defaults per-batch or just display them; recommend
  per-batch override since the UI clearly exposes them as editable).
- Rich text toolbar above the body: undo/redo, font size, bold/italic/underline, alignment,
  ordered/unordered list, indent/outdent, blockquote, code block, strikethrough. A basic rich
  text editor (e.g. Tiptap) satisfies this — doesn't need every button to be pixel-perfect, but
  should be functionally real, not decorative icons.
- Body textarea below.
- Attached image thumbnails at the bottom if files were attached (screenshot 6/7 show a tennis
  photo attachment — this can be a generic file-attach feature, not literally about images).

"Send Later" popover (screenshot 5): a date/time picker input at top, then quick-pick options
("Tomorrow", "Tomorrow, 10:00 AM", "Tomorrow, 11:00 AM", "Tomorrow, 3:00 PM"), and Cancel/Done
buttons at the bottom.

Submit behavior: clicking Send/Send Later calls the backend schedule API (Module 3) once per
recipient in the "To" list, passing subject, body, scheduled_at (now if no send-later time
picked, else the picked time), and the per-batch delay/hourly-limit values.

Acceptance check: show me composing an email, uploading a small CSV of 5 test emails, seeing
the chip UI with overflow, picking a Send Later time from the quick-pick list, submitting, and
the new emails appearing in the Scheduled tab from Module 11.

Append "## Module 12: Compose Flow" to IMPLEMENTATION_LOG.md with: CSV parsing approach and
validation rules, rich text editor library chosen, and exactly how batch delay/hourly-limit
values interact with the backend's rate limiter from Module 6.

Then give me a short chat summary.
```

---

## Module 13 — Polish pass: error handling, toasts, code quality cleanup

```
Do a cleanup/hardening pass across the whole frontend and backend per SPEC.md section 6
(Frontend Code Quality) and general production-readiness.

1. Frontend: add toast notifications for success/error on schedule, upload, and Slack connect
   actions. Audit for duplicated component logic and extract shared UI components if you find
   copy-pasted table/card/button code. Confirm TypeScript types/interfaces exist for every API
   response shape and component prop set — flag and fix any `any` types you find.
2. Backend: audit error handling on every route — consistent error response shape, proper HTTP
   status codes, no unhandled promise rejections. Add basic input validation on the schedule
   endpoint (reject malformed emails, missing fields) with clear error messages.
3. Run through SPEC.md one more time end to end and list any requirement you haven't yet
   satisfied, however minor.

Append "## Module 13: Polish & Hardening" to IMPLEMENTATION_LOG.md listing every fix made and
the outstanding-requirements list from step 3 (should ideally be empty — if not, tell me what's
left).

Then give me a short chat summary.
```

---

## Module 14 — Final report (run last)

```
Read through IMPLEMENTATION_LOG.md in full. Produce a single consolidated FINAL_REPORT.md at
the repo root covering:

1. Architecture overview — a text diagram of how the pieces connect (frontend, API, DB, Redis/
   BullMQ, worker, Ethereal, Elasticsearch, Slack).
2. For each SPEC.md requirement (go through the doc section by section), state where in the
   codebase it's implemented and how, in plain language a reviewer could follow without reading
   the code.
3. The specific answers SPEC.md explicitly asks for in the README: the min-delay-between-sends
   value chosen, and the full explanation of the rate-limiting mechanism and its trade-offs.
4. Setup/run instructions consolidated in one place (docker compose, migrations, seeding, env
   vars needed, starting API + worker + frontend).
5. Known limitations or anything simplified versus a true production system, stated plainly.

Then update the root README.md to point to FINAL_REPORT.md and SPEC.md, and to contain the
setup instructions from point 4 above (README should be what a new dev reads first).

Give me the full contents of FINAL_REPORT.md in your chat reply as well, not just the file.
```

---

## Notes on using this doc

- **Attach the 7 wireframe screenshots** to Module 10 and Module 12's prompts specifically —
  those are the ones that reference them by screenshot number.
- If Antigravity's response to any module skips the acceptance-check step or hand-waves it
  ("this should work"), push back immediately and ask it to actually run/prove the check before
  you move to the next module — this is the main way agent-built systems silently rot.
  Foundational bugs (Module 3/4/6 especially) are much cheaper to catch before Module 12 is
  built on top of them.
- The Slack (Module 7) and Google OAuth (Module 10) modules need real credentials from you
  first — set those up in the Google Cloud Console and Slack API dashboard before you reach
  those modules so you're not blocked mid-session.
- If a module's output looks thin or it clearly skipped part of the prompt, just reply "you
  didn't do X from the prompt, do that now" — don't move to the next module with gaps.
