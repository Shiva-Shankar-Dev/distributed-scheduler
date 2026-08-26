# Key Design Decisions & Trade-Offs

## 1. Concurrency Control & Atomic Job Claiming
**Problem**: In a distributed queue with multiple concurrent worker processes, two workers must never claim or execute the exact same job (preventing duplicate execution and race conditions).

**Decision**:
We chose SQLite in WAL (Write-Ahead Logging) mode using `BEGIN IMMEDIATE` transactions combined with atomic conditional updates:
```sql
UPDATE jobs
SET status = 'CLAIMED', updated_at = datetime('now')
WHERE id = ? AND status IN ('QUEUED', 'SCHEDULED')
```
- **Trade-off**: SQLite handles high read throughput (~100k reads/sec) and moderate write concurrency. For hyper-scale multi-region setups, PostgreSQL `SELECT ... FOR UPDATE SKIP LOCKED` or Redis Lua scripts would be used. However, SQLite in WAL mode allows **zero external dependency setup** while preserving full relational integrity for placement evaluations.

---

## 2. Idempotency & De-duplication
**Problem**: Clients may retry job creation requests over unreliable networks, causing duplicate jobs.

**Decision**:
We enforced a unique `idempotency_key` constraint on the `jobs` database table. When a request presents an existing key, the backend returns the already created job record with `idempotent_reused: true` without re-enqueuing.

---

## 3. Dynamic Retry Strategies & Dead Letter Queue (DLQ)
**Problem**: Transient network glitches shouldn't permanently fail jobs, but persistent code/API errors should be isolated so workers don't waste CPU cycles.

**Decision**:
- Configurable per-queue retry policies supporting **Fixed Delay**, **Linear Backoff**, and **Exponential Backoff** with jitter.
- Exponential backoff formula: $t_{\text{delay}} = \min(t_{\text{initial}} \cdot 2^{\text{attempt}-1} + \text{jitter}, t_{\text{max}})$.
- Upon exhausting retries ($N = \text{max\_retries}$), jobs automatically transition to `DEAD_LETTER` state and move into the `dead_letter_queue` table.
- Integrated AI diagnostic summaries analyze error messages and stack traces to provide actionable root-cause advice.

---

## 4. Telemetry & Stale Worker Recovery
**Problem**: A worker process might crash (OOM, machine restart, SIGKILL) while holding a `RUNNING` job.

**Decision**:
- Workers send heartbeats every 5 seconds.
- The `OrphanRecovery` background process periodically scans for workers missing heartbeats for >15 seconds, marks them `OFFLINE`, and automatically requeues any uncompleted `RUNNING` jobs back to `QUEUED`.
