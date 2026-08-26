# Distributed Job Scheduler Architecture (`Codity Queue`)

## System Overview Diagram

```mermaid
graph TD
    Client[Web Dashboard / REST Client] -->|HTTP / SSE| API[Backend API Server Node.js / Express]
    API -->|Transactions & Queries| DB[(Relational SQLite WAL Database)]
    WorkerPool[Worker Cluster Nodes 1..N] -->|Atomic Job Claiming| DB
    WorkerPool -->|Telemetry Heartbeats| DB
    CronService[Cron Scheduler Loop] -->|Scheduled Job Enqueue| DB
    OrphanService[Orphan Recovery Loop] -->|Stale Worker Recovery| DB
    WorkerPool -->|Exhausted Retries| DLQ[Dead Letter Queue & AI Diagnostics]
```

## Component Breakdown

1. **Backend API Gateway**:
   - Exposes RESTful endpoints for Auth, Project/Queue management, Job lifecycle execution, Worker status monitoring, and System Telemetry.
   - Provides a Server-Sent Events (SSE) broadcast channel (`/api/v1/events`) pushing real-time metrics, queue saturation rates, and job state transitions to the Web Dashboard.

2. **Database & Atomic Lock Engine**:
   - Built on SQLite operating under Write-Ahead Logging (`PRAGMA journal_mode = WAL`) and `synchronous = NORMAL`.
   - Atomic job claiming uses `BEGIN IMMEDIATE` transactions with multi-condition candidate queries (queue status, priority order, per-queue concurrency limits, and dependency checks).

3. **Worker Cluster Engine (`WorkerEngine`)**:
   - Autonomous background processing nodes.
   - Handles priority polling, concurrent worker task pools, execution timeout enforcement, execution logging, fixed/linear/exponential backoff retry scheduling, and DLQ routing.
   - Sends telemetry heartbeats (CPU, Memory, Active Jobs) every 5 seconds.

4. **Reliability Subsystems**:
   - **Stale Worker Recovery**: Detects workers missing heartbeats for >15s, marks them `OFFLINE`, and resets orphaned `CLAIMED`/`RUNNING` jobs back to `QUEUED`.
   - **Cron Scheduler**: Evaluates `scheduled_jobs` crontab expressions and enqueues jobs on schedule.
   - **Workflow Dependencies**: Downstream jobs with `depends_on_job_id` remain blocked until the parent job transitions to `COMPLETED`.

5. **AI Root-Cause Diagnostic Engine**:
   - Categorizes execution failures (Network Timeout, Null Reference, Auth Rejection, Rate Limits) and generates human-readable diagnostic summaries to streamline debugging.
