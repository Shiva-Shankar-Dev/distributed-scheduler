# Database Design & Relational Schema Documentation

## Entity Relationship (ER) Diagram

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ USERS : contains
    ORGANIZATIONS ||--o{ PROJECTS : owns
    PROJECTS ||--o{ RETRY_POLICIES : configures
    PROJECTS ||--o{ QUEUES : contains
    RETRY_POLICIES ||--o{ QUEUES : applies_to
    QUEUES ||--o{ JOBS : holds
    QUEUES ||--o{ SCHEDULED_JOBS : schedules
    JOBS ||--o{ JOB_EXECUTIONS : records
    WORKERS ||--o{ JOB_EXECUTIONS : executes
    WORKERS ||--o{ WORKER_HEARTBEATS : emits
    JOB_EXECUTIONS ||--o{ JOB_LOGS : logs
    JOBS ||--o| DEAD_LETTER_QUEUE : escalates_to
```

## Relational Schema & Normalization

### 1. `organizations`
- `id` (TEXT PRIMARY KEY)
- `name` (TEXT NOT NULL)
- `created_at` (TEXT NOT NULL)

### 2. `users`
- `id` (TEXT PRIMARY KEY)
- `org_id` (TEXT FK -> `organizations.id` ON DELETE CASCADE)
- `name` (TEXT NOT NULL)
- `email` (TEXT UNIQUE NOT NULL)
- `password_hash` (TEXT NOT NULL)
- `role` (TEXT CHECK `ADMIN` | `DEVELOPER` | `VIEWER`)
- `created_at` (TEXT NOT NULL)

### 3. `projects`
- `id` (TEXT PRIMARY KEY)
- `org_id` (TEXT FK -> `organizations.id` ON DELETE CASCADE)
- `name` (TEXT NOT NULL)
- `slug` (TEXT UNIQUE NOT NULL)
- `api_key` (TEXT UNIQUE NOT NULL)
- `created_at` (TEXT NOT NULL)

### 4. `retry_policies`
- `id` (TEXT PRIMARY KEY)
- `project_id` (TEXT FK -> `projects.id` ON DELETE CASCADE)
- `name` (TEXT NOT NULL)
- `strategy` (TEXT CHECK `FIXED` | `LINEAR` | `EXPONENTIAL`)
- `max_retries` (INTEGER DEFAULT 3)
- `initial_interval_ms` (INTEGER DEFAULT 1000)
- `max_interval_ms` (INTEGER DEFAULT 60000)
- `backoff_factor` (REAL DEFAULT 2.0)

### 5. `queues`
- `id` (TEXT PRIMARY KEY)
- `project_id` (TEXT FK -> `projects.id` ON DELETE CASCADE)
- `name` (TEXT NOT NULL)
- `priority` (INTEGER DEFAULT 5 CHECK 1-10)
- `concurrency_limit` (INTEGER DEFAULT 10)
- `status` (TEXT CHECK `ACTIVE` | `PAUSED`)
- `retry_policy_id` (TEXT FK -> `retry_policies.id` ON DELETE SET NULL)

### 6. `jobs`
- `id` (TEXT PRIMARY KEY)
- `queue_id` (TEXT FK -> `queues.id` ON DELETE CASCADE)
- `batch_id` (TEXT)
- `name` (TEXT NOT NULL)
- `payload` (TEXT JSON DEFAULT '{}')
- `status` (TEXT CHECK `QUEUED` | `SCHEDULED` | `CLAIMED` | `RUNNING` | `COMPLETED` | `FAILED` | `CANCELLED` | `DEAD_LETTER`)
- `priority` (INTEGER DEFAULT 5)
- `retry_count` (INTEGER DEFAULT 0)
- `max_retries` (INTEGER DEFAULT 3)
- `run_at` (TEXT NOT NULL)
- `idempotency_key` (TEXT UNIQUE)
- `depends_on_job_id` (TEXT FK -> `jobs.id` ON DELETE SET NULL)

### 7. `dead_letter_queue`
- `id` (TEXT PRIMARY KEY)
- `job_id` (TEXT UNIQUE FK -> `jobs.id` ON DELETE CASCADE)
- `queue_id` (TEXT FK -> `queues.id` ON DELETE CASCADE)
- `failed_reason` (TEXT NOT NULL)
- `retry_count` (INTEGER)
- `ai_failure_summary` (TEXT)
- `moved_at` (TEXT NOT NULL)
- `resolved_at` (TEXT)
- `status` (TEXT CHECK `PENDING` | `REPLAYED` | `DISCARDED`)

## Performance Considerations & Indexes

1. **Atomic Claim Index**: `idx_jobs_claim ON jobs(queue_id, status, run_at, priority DESC, created_at ASC)`
   - Allows $O(\log N)$ retrieval of candidate jobs by queue, status, priority, and submission timestamp.
2. **Idempotency Index**: `idx_jobs_idempotency ON jobs(idempotency_key)`
   - Guarantees $O(1)$ duplicate checking on API job submissions.
3. **Heartbeat Index**: `idx_workers_heartbeat ON workers(status, last_heartbeat_at)`
   - Enables fast $O(1)$ identification of stale workers during orphan recovery scans.
