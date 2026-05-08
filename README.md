# Team Task Management API

A backend REST API for managing projects and tasks across teams. Built with Node.js, Express, and TypeScript — using MongoDB for user authentication and PostgreSQL for project/task data.

---

## Why Two Databases?

This was an intentional design decision, not just a requirement I followed blindly.

**MongoDB for users** made sense because user profiles are naturally document-shaped. Auth data (name, email, hashed password) doesn't need joins or relational integrity with other users. MongoDB is also straightforward for auth flows — quick lookups by email, no schema migrations when you want to add a profile field later.

**PostgreSQL for projects and tasks** was the obvious choice the moment I thought about the reporting endpoint. Counting tasks by status, calculating completion rates, filtering by multiple fields — these are exactly the kinds of queries relational databases are built for. Trying to do this cleanly in MongoDB would mean either complex aggregation pipelines or pulling everything into memory and computing it in application code. Neither felt right.

**The cross-DB reference problem** — tasks in PostgreSQL need to know which user they're assigned to, but that user lives in MongoDB. I handled this by storing the MongoDB `_id` as a plain `TEXT` column (`assigned_to`, `owner_id`) in PostgreSQL. There's no database-level foreign key because Postgres can't enforce a constraint against Mongo. Instead, the application layer is responsible: when a task response or report needs user details (name, email), the API makes a separate MongoDB lookup using that stored ID. It's a manual join, but it's explicit and easy to reason about.

---

## Project Structure

```
src/
├── config/         # DB connection setup (mongo + postgres)
├── controllers/    # Route handler logic
├── jobs/           # Background cron job
├── middleware/     # JWT authentication
├── models/         # Mongoose User model
├── routes/         # Express routers
├── types/          # Extended Express Request type
├── utils/          # Shared helpers (asyncHandler, report logic, overdue logic)
└── __tests__/      # Unit tests
migrations/
└── 001_init.sql    # PostgreSQL schema (run once)
```

---

## Getting Started

### Prerequisites
- Node.js v20+
- Docker Desktop

### Option 1 — Docker Compose (recommended)

This spins up the app, MongoDB, and PostgreSQL together:

```bash
git clone <your-repo-url>
cd wobot-assignment

cp .env.example .env
# Open .env and set a real JWT_SECRET value

docker-compose up --build
```

The app will be running at `http://localhost:3000`. The PostgreSQL migration runs automatically on first start.

### Option 2 — Run Locally

```bash
npm install

cp .env.example .env
# Fill in your local MongoDB and PostgreSQL credentials

# Run the database migration
psql -U postgres -d wobot_tasks -f migrations/001_init.sql

npm run dev
```

---

## Environment Variables

| Variable | What it's for | Example |
|---|---|---|
| `PORT` | Port the server listens on | `3000` |
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017/wobot_users` |
| `JWT_SECRET` | Secret used to sign and verify JWTs | `some-long-random-string` |
| `JWT_EXPIRES_IN` | How long tokens stay valid | `7d` |
| `PG_HOST` | PostgreSQL host | `localhost` |
| `PG_PORT` | PostgreSQL port | `5432` |
| `PG_USER` | PostgreSQL username | `postgres` |
| `PG_PASSWORD` | PostgreSQL password | `postgres` |
| `PG_DATABASE` | PostgreSQL database name | `wobot_tasks` |

---

## API Reference

All routes except `/api/auth/*` require a `Bearer` token in the `Authorization` header.

### Auth

#### POST `/api/auth/register`
```json
// Request
{ "name": "Alice", "email": "alice@example.com", "password": "password123" }

// Response 201
{ "message": "User registered", "user": { "id": "...", "name": "Alice", "email": "alice@example.com" } }
```

#### POST `/api/auth/login`
```json
// Request
{ "email": "alice@example.com", "password": "password123" }

// Response 200
{ "token": "<jwt>" }
```

---

### Projects

#### POST `/api/projects`
```json
// Request
{ "name": "Project Alpha", "description": "First project" }

// Response 201
{ "id": "...", "name": "Project Alpha", "description": "...", "owner_id": "...", "created_at": "..." }
```

#### GET `/api/projects`
Returns all projects ordered by creation date.

#### GET `/api/projects/:id`
Returns a single project. `404` if not found.

#### PATCH `/api/projects/:id`
Partial update — only send the fields you want to change.
```json
{ "name": "New Name" }
```

#### DELETE `/api/projects/:id`
Only the project owner can delete. Returns `403` for anyone else, `204` on success.

---

### Tasks

#### POST `/api/projects/:id/tasks`
```json
// Request
{
  "title": "Fix login bug",
  "description": "Session expires too early",
  "status": "todo",
  "priority": "high",
  "assigned_to": "<mongodb-user-id>",
  "due_date": "2026-06-01T00:00:00Z"
}

// Response 201 — note assignee is resolved from MongoDB
{
  "id": "...",
  "title": "Fix login bug",
  "status": "todo",
  "priority": "high",
  "is_overdue": false,
  "assignee": { "name": "Alice", "email": "alice@example.com" }
}
```

`status` must be one of: `todo`, `in_progress`, `done`  
`priority` must be one of: `low`, `medium`, `high`

#### GET `/api/projects/:id/tasks`

Supports filtering and pagination via query params:

| Param | Example | Description |
|---|---|---|
| `status` | `?status=todo` | Filter by task status |
| `priority` | `?priority=high` | Filter by priority |
| `assigned_to` | `?assigned_to=<mongo-id>` | Filter by assigned user |
| `page` | `?page=2` | Page number (default: 1) |
| `limit` | `?limit=5` | Results per page (default: 10, max: 100) |

```json
// Response
{
  "data": [...],
  "pagination": { "total": 20, "page": 1, "limit": 10, "totalPages": 2 }
}
```

#### PATCH `/api/projects/:id/tasks/:taskId`
Same shape as create — all fields optional, only provided fields are updated.

#### DELETE `/api/projects/:id/tasks/:taskId`
Returns `204` on success, `404` if task doesn't exist.

---

### Report

#### GET `/api/projects/:id/report`

```json
{
  "project_id": "...",
  "total_tasks": 6,
  "by_status": { "todo": 2, "in_progress": 2, "done": 2 },
  "overdue_tasks": 1,
  "completion_rate_percent": 33.3,
  "high_priority_unresolved": [
    {
      "id": "...",
      "title": "Fix login bug",
      "status": "in_progress",
      "due_date": "...",
      "assignee": { "name": "Alice", "email": "alice@example.com" }
    }
  ]
}
```

The `high_priority_unresolved` list cross-references MongoDB to include assignee name and email in the response.

---

## Background Job — Overdue Detection

There's a cron job running inside the server that checks for overdue tasks every minute. It finds any task where:
- `status` is not `done`
- `due_date` is set and falls within the next 24 hours (or is already past)
- `is_overdue` is currently `false`

When it finds matching tasks, it flips `is_overdue` to `true` and logs to the console.

**To see it in action:** create a task with a `due_date` set in the past. Within a minute, you'll see this in the server logs:

```
[overdue-job] Marked 1 task(s) as overdue
```

Then fetch the task and `is_overdue` will be `true`.

> The job runs every minute (`* * * * *`) for demo purposes. In production I'd change this to hourly (`0 * * * *`) and run it as a separate worker process rather than embedding it in the API server.

---

## Running Tests

```bash
npm test
```

There are unit tests covering:
- **Report calculation logic** — totals, status breakdown, completion rate, overdue count
- **Overdue detection logic** — the rules that determine whether a task should be flagged

Both are tested as pure functions so no database mocking is needed.

---

## Things I'd Improve With More Time

A few honest tradeoffs I made given the scope:

- **Input validation** is done manually with `if` checks. I'd swap this for [Zod](https://zod.dev) which gives you schema-level validation, better error messages, and runtime type safety all in one.
- **The overdue job runs inside the API process.** That's fine for a single instance, but if you ever scale horizontally, multiple instances would all run the job simultaneously and race against each other. The right fix is to move it to a dedicated worker or use a distributed lock.
- **No refresh tokens.** The current auth only issues a single access token. For a real product you'd want short-lived access tokens paired with a refresh token flow.
- **Cross-DB reads on every task list response.** Each task resolves its assignee with a separate MongoDB query. For a small dataset this is fine, but at scale you'd want to batch the MongoDB lookups by collecting all unique `assigned_to` IDs from the result set and doing a single `User.find({ _id: { $in: ids } })` call.
- **Rate limiting on auth endpoints.** No protection against brute-force login attempts right now.
