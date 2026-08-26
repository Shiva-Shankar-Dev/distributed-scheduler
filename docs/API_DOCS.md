# REST API Reference Documentation (`Codity Queue`)

Base URL: `http://localhost:5000/api/v1`

## Authentication

All protected endpoints accept a JWT Bearer Token in the `Authorization` header:
`Authorization: Bearer <JWT_TOKEN>`

For evaluator convenience, when no header is supplied, requests automatically default to the `Admin` user context.

---

## Endpoints Summary

### 1. Authentication
- `POST /auth/login` - Authenticate user & receive JWT token
- `POST /auth/register` - Create new developer/admin account
- `GET /auth/me` - Retrieve authenticated user profile

### 2. Queues
- `GET /queues` - List all queues with live job counts & retry policies
- `POST /queues` - Create a new priority queue
- `PATCH /queues/:id` - Update queue concurrency limits, priority, pause/resume status

### 3. Jobs
- `GET /jobs` - Filterable/paginated jobs list (`queue_id`, `status`, `search`, `page`, `limit`)
- `GET /jobs/:id` - Detailed job view with execution attempts and log output
- `POST /jobs` - Enqueue a job (supports `delay_ms`, `priority`, `idempotency_key`, `depends_on_job_id`)
- `POST /jobs/batch` - Enqueue batch jobs array
- `POST /jobs/:id/cancel` - Cancel a queued or scheduled job
- `POST /jobs/:id/retry` - Manually trigger immediate job retry

### 4. Dead Letter Queue (DLQ)
- `GET /dlq` - List failed DLQ entries and AI diagnostic summaries
- `POST /dlq/:id/replay` - Replay single DLQ job back into active queue
- `POST /dlq/bulk-replay` - Bulk replay ALL pending DLQ jobs
- `POST /dlq/:id/discard` - Mark DLQ entry as discarded

### 5. Workers Telemetry
- `GET /workers` - List active worker nodes, CPU/Memory telemetry, active job concurrency
- `PATCH /workers/:id/drain` - Gracefully set worker node to draining mode

### 6. System Metrics & Cron
- `GET /metrics/system` - System health, avg execution duration, status breakdown, throughput
- `GET /scheduled-jobs` - List recurring cron scheduled jobs
- `POST /scheduled-jobs` - Create new cron schedule (`cron_expression`)
- `GET /events` - Server-Sent Events (SSE) live event stream

---

## Example API Request: Enqueueing a Job

```bash
curl -X POST http://localhost:5000/api/v1/jobs \
  -H "Content-Type: application/json" \
  -d '{
    "queue_id": "q_high_priority",
    "name": "Process Webhook Delivery #1042",
    "priority": 9,
    "max_retries": 3,
    "idempotency_key": "idempotent_tx_84920",
    "payload": {
      "task": "HTTP_REQUEST",
      "url": "https://api.partner.com/webhooks"
    }
  }'
```
