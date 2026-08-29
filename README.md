# ReachInbox Production-Grade Email Scheduler

A complete, production-grade email scheduling platform built for the **ReachInbox Hiring Assignment**. This monorepo consists of a Node.js/Express backend and a React/Vite frontend. It uses MySQL for authoritative state, Redis for distributed rate-limiting and job persistence, BullMQ for robust job scheduling, and Elasticsearch for fast email searching.

---

## 📊 System Architecture & Diagram

```mermaid
flowchart LR
    Frontend --> Express
    Express --> MySQL
    Express --> Redis
    Express --> Elasticsearch
    Express --> BullMQ
    BullMQ --> Redis
    BullMQ --> Worker
    Worker --> Ethereal
    Worker --> MySQL
    Worker --> Elasticsearch
    Worker --> Redis
    Worker --> Slack
```

---

## 🛠️ Local Prerequisites & Infrastructure Setup

This application runs directly on your local machine. **Docker is strictly forbidden in this configuration.**

### 1. Prerequisites
- **Node.js** (v18.x or later)
- **MySQL** (v8.0 or later)
- **Redis** (v6.x or later)
- **Elasticsearch** (v8.x or later)

### 2. MySQL Database Setup
Connect to your local MySQL instance and create the database:
```sql
CREATE DATABASE reachinbox;
```

### 3. Redis Setup
Start your local Redis server. By default, it runs on port `6379`.
- **Windows (native executable/Memurai):** The service starts automatically after installation.
- **Linux/WSL:**
  ```bash
  sudo service redis-server start
  ```

### 4. Elasticsearch Setup
Start your local Elasticsearch server (running on `http://localhost:9200`). Ensure it is running in HTTP mode with security disabled for local development, or update connection variables inside the `.env` configuration file.

---

## ⚙️ Environment Configuration

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and configure:
```env
NODE_ENV=development
PORT=5000
DATABASE_URL="mysql://root:YourPassword@localhost:3306/reachinbox"
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
ELASTICSEARCH_URL=http://localhost:9200
GOOGLE_CLIENT_ID=your-google-oauth-client-id
GOOGLE_CLIENT_SECRET=your-google-oauth-client-secret
GOOGLE_CALLBACK_URL=http://localhost:5000/auth/google/callback
SESSION_SECRET=a-secure-random-session-secret-key
ETHEREAL_HOST=smtp.ethereal.email
ETHEREAL_PORT=587
ETHEREAL_USER=your-ethereal-username
ETHEREAL_PASSWORD=your-ethereal-password
SLACK_CLIENT_ID=your-slack-app-client-id
SLACK_CLIENT_SECRET=your-slack-app-client-secret
SLACK_REDIRECT_URI=http://localhost:5000/integrations/slack/callback
FRONTEND_URL=http://localhost:5173
WORKER_CONCURRENCY=5
MIN_EMAIL_DELAY_MS=2000
MAX_EMAILS_PER_HOUR=200
EMAIL_JOB_ATTEMPTS=3
EMAIL_JOB_BACKOFF_MS=5000
```

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:
```env
VITE_API_URL=http://localhost:5000
```

---

## 🚀 Startup Instructions

### 1. Initialize Prisma & Run Migrations
From the `backend/` directory, run these commands to set up the MySQL database schema:
```bash
# Generate the Prisma Client
npx prisma generate

# Create and apply migrations
npx prisma migrate dev --name init
```

### 2. Start the Backend Server
```bash
cd backend
npm install
npm run dev
```
*(The server will boot on port `5000` and automatically index Elasticsearch mappings, initialize BullMQ, and start the background email worker).*

### 3. Start the Frontend
```bash
cd frontend
npm install
npm run dev
```
*(Open `http://localhost:5173` to view the web application).*

---

## 📐 Detailed Architecture Design

### 1. Robust BullMQ Scheduling
Instead of unsafe in-memory timers or database polling, email scheduling is managed using **BullMQ Delayed Jobs** backed by Redis.
- Creating a campaign calculates `scheduledAt` times for each lead based on the start time and the configured inter-email delay.
- The backend pushes these jobs to Redis with a dynamic `delay` option.
- The Redis instance guarantees persistence of the queued jobs across restarts.

### 2. Concurrency & Restart Persistence
- **Worker Concurrency:** Configured via `WORKER_CONCURRENCY=5`. The BullMQ worker processes up to 5 jobs in parallel, preventing bottlenecks.
- **Persistence Strategy:** MySQL remains the source of truth for the email records (`EmailStatus`). Redis persists the job queues. If the backend server stops, delayed jobs remain parked in Redis. On server startup, the worker seamlessly connects to Redis and continues processing.

### 3. Strict Idempotency Strategy
To prevent double-sends from concurrent workers or restarts:
- Every email record has a deterministic `idempotencyKey` formatted as `campaignId:emailId`.
- Prior to sending, the worker performs an atomic database state transition from `SCHEDULED` to `PROCESSING` using Prisma transaction query matches:
  ```typescript
  const result = await prisma.email.updateMany({
    where: { id, status: EmailStatus.SCHEDULED },
    data: { status: EmailStatus.PROCESSING, attempts: { increment: 1 } }
  });
  const isClaimed = result.count === 1;
  ```
- Only the worker that successfully receives `isClaimed = true` is permitted to send the email. If the status is already `PROCESSING` or `SENT`, the job terminates immediately.

### 4. Distributed Redis Rate Limiting & Rescheduling
- The limit is checked and tracked *per sender profile* to enable multi-tenant sending.
- A **Redis Lua Script** executes atomically on each job:
  - It checks the total emails sent in the current hourly window (`email-rate:{senderId}:{YYYY-MM-DD-HH}`).
  - If the limit has not been reached, it increments the counter and returns `1` (Allowed).
  - If reached, it returns `0` (Denied).
- **Rescheduling:** Denied emails are rescheduled for the start of the next hour window (`getDelayUntilNextWindow()` calculates the remaining ms in the hour) and added back to BullMQ as a delayed job.

### 5. Slack Rate-Limit Notifications
- If a sender exhausts their hourly capacity, a real Slack API alert is triggered if the user has connected their Slack workspace.
- **Anti-Spam Control:** To prevent flooding channels with notifications, a Redis lock (`slack-rate-limit-notified:{senderId}:{hourWindow}`) guarantees that only **one alert** is sent per sender per hourly window.

### 6. Elasticsearch Indexing & Search
- Every email's lifecycle changes (`SCHEDULED`, `SENT`, `FAILED`) are synced to the Elasticsearch `emails` index.
- Search queries hit `/api/emails/search?q=` and execute a fuzzy `multi_match` query across the fields: `recipient`, `subject`, `body`, and `status`.
- **Fault Tolerance:** If Elasticsearch goes down temporarily, the core worker continues sending emails, and logs a warning. An background indexing check ensures alignment.

---

## 🛡️ Validation & Security Best Practices
- **Input Validation:** Done using Zod schemas for all client endpoints and parsed CSV/TXT lead uploads.
- **Sensitive Credentials Encrypted:** SMTP passwords and Slack access tokens are encrypted in MySQL and never returned to the client.
- **Security Middlewares:** Uses `helmet` for HTTP headers, strict `CORS` with credentials verification, and HTTP-Only session cookies to secure session IDs.

---

## 🧪 Running Tests
We use **Vitest** for running our unit and mock testing suites.
To run all tests:
```bash
cd backend
npm run test
```
The suite runs unit tests verifying:
- Email validation & campaign creation payload schema parsing.
- Atomic claims / Idempotency database status transitions.
- Redis Lua script distributed rate limiting simulations.

---

## 📋 Implemented Features Checklist

- [x] Clean monorepo structure separating frontend and backend.
- [x] Relational MySQL database schema with indexes and foreign keys using Prisma.
- [x] Full-fledged local Email/Password authentication & signup alongside Google OAuth 2.0.
- [x] CSV and TXT lead file parser on frontend with rows validation, invalid count, and duplicates removal.
- [x] BullMQ Delayed Queue scheduling for campaigns respecting inter-email delays.
- [x] Distributed rate-limiting via Redis Lua script + automated window rescheduling.
- [x] Idempotency checks and atomic claims preventing double sending.
- [x] Persistent queues surviving backend/worker restarts.
- [x] Multi-sender SMTP integration via Nodemailer/Ethereal.
- [x] Slack OAuth connection flow and rate-limit alert message dispatch.
- [x] Slack notification lock preventing notification spam.
- [x] Elasticsearch integration syncing and searching email data.
- [x] Bull Board live queue monitoring UI dashboard at `/admin/queues`.
- [x] Centralized Express error handler and structured logging using Pino.
- [x] Production-grade health checks verify DB, Redis, and Elasticsearch connectivity.
- [x] Graceful shutdown sequences handling SIGINT/SIGTERM.

---

## ⚠️ Repository Submission Note
Please create a private repository for your code submission and grant access to:
**Mitrajit Yadav036**
