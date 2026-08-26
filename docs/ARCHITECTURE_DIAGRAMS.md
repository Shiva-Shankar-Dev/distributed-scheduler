# Codity Queue - System Architecture Diagram

## High-Level System Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        WEB[Web Dashboard<br/>React + Vite]
        BROWSER[Modern Browser<br/>Chrome/Firefox/Safari]
    end

    subgraph "API Gateway"
        API[REST API Server<br/>Node.js + Express<br/>Port 5000]
        SSE[SSE Stream Handler<br/>Real-time Updates]
    end

    subgraph "Authentication"
        JWT[JWT Token Service<br/>24h Expiration]
        AUTH[Auth Middleware<br/>RBAC - ADMIN/DEVELOPER/VIEWER]
    end

    subgraph "Core Services"
        QUEUE_SVC[Queue Manager<br/>Priority + Concurrency Control]
        JOB_SVC[Job Controller<br/>CRUD + Lifecycle]
        WORKER_SVC[Worker Engine<br/>Polling + Execution]
        CRON_SVC[Cron Scheduler<br/>Recurring Jobs]
        DLQ_SVC[Dead Letter Queue<br/>Failure Handler]
        METRICS_SVC[Metrics Aggregator<br/>System Health]
    end

    subgraph "Background Services"
        ORPHAN[Orphan Recovery<br/>Heartbeat Monitor<br/>15s timeout]
        AI[AI Failure Analyzer<br/>Root Cause Detection]
    end

    subgraph "Data Layer"
        DB[(SQLite Database<br/>WAL Mode<br/>ACID Transactions)]
        ATOMIC[Atomic Job Claimer<br/>Transaction-based Lock]
    end

    subgraph "Worker Pool"
        W1[Worker Node 1<br/>Max 5 concurrent]
        W2[Worker Node 2<br/>Max 5 concurrent]
        W3[Worker Node N<br/>Max 5 concurrent]
    end

    BROWSER --> WEB
    WEB -->|HTTP REST| API
    WEB -->|SSE Subscribe| SSE
    
    API --> JWT
    API --> AUTH
    AUTH --> QUEUE_SVC
    AUTH --> JOB_SVC
    AUTH --> METRICS_SVC
    AUTH --> DLQ_SVC

    QUEUE_SVC --> DB
    JOB_SVC --> DB
    DLQ_SVC --> DB
    METRICS_SVC --> DB

    WORKER_SVC --> ATOMIC
    ATOMIC --> DB
    
    W1 --> WORKER_SVC
    W2 --> WORKER_SVC
    W3 --> WORKER_SVC

    WORKER_SVC -->|Heartbeat| DB
    ORPHAN -->|Monitor| DB
    ORPHAN -->|Recover| JOB_SVC

    WORKER_SVC -->|Failed Job| DLQ_SVC
    DLQ_SVC --> AI

    CRON_SVC -->|Enqueue| JOB_SVC
    CRON_SVC --> DB

    QUEUE_SVC -->|Broadcast| SSE
    JOB_SVC -->|Broadcast| SSE
    WORKER_SVC -->|Broadcast| SSE

    style WEB fill:#e0e7ff
    style API fill:#ddd6fe
    style DB fill:#fef3c7
    style WORKER_SVC fill:#bbf7d0
    style DLQ_SVC fill:#fecaca
    style SSE fill:#bfdbfe
```

## Component Architecture

```mermaid
graph LR
    subgraph "Frontend Components"
        APP[App.jsx<br/>Auth Router]
        LOGIN[LoginPage]
        REGISTER[RegisterPage]
        HEADER[Header<br/>User Profile]
        SIDEBAR[Sidebar<br/>Navigation]
        
        subgraph "Dashboard Tabs"
            OVERVIEW[OverviewTab<br/>System Metrics]
            QUEUES[QueuesTab<br/>Queue Management]
            JOBS[JobsTab<br/>Job Explorer]
            WORKERS[WorkersTab<br/>Worker Monitor]
            DLQ_TAB[DlqTab<br/>Failure Management]
            SCHEDULED[ScheduledTab<br/>Cron Jobs]
        end
        
        MODAL_JOB[CreateJobModal]
    end

    subgraph "Backend Controllers"
        AUTH_CTRL[authController<br/>Login/Register]
        PROJ_CTRL[projectsController<br/>Project CRUD]
        QUEUE_CTRL[queuesController<br/>Queue CRUD]
        JOB_CTRL[jobsController<br/>Job Lifecycle]
        DLQ_CTRL[dlqController<br/>DLQ Management]
        WORK_CTRL[workersController<br/>Worker Status]
        MET_CTRL[metricsController<br/>System Stats]
    end

    APP --> LOGIN
    APP --> REGISTER
    APP --> HEADER
    APP --> SIDEBAR
    SIDEBAR --> OVERVIEW
    SIDEBAR --> QUEUES
    SIDEBAR --> JOBS
    SIDEBAR --> WORKERS
    SIDEBAR --> DLQ_TAB
    SIDEBAR --> SCHEDULED

    OVERVIEW -->|API Call| MET_CTRL
    QUEUES -->|API Call| QUEUE_CTRL
    JOBS -->|API Call| JOB_CTRL
    WORKERS -->|API Call| WORK_CTRL
    DLQ_TAB -->|API Call| DLQ_CTRL
    MODAL_JOB -->|API Call| JOB_CTRL

    style APP fill:#e0e7ff
    style LOGIN fill:#ddd6fe
    style QUEUES fill:#bbf7d0
    style JOBS fill:#fde68a
    style DLQ_TAB fill:#fecaca
```

## Job Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> QUEUED: Job Created
    QUEUED --> SCHEDULED: Delay/Schedule Set
    SCHEDULED --> QUEUED: Run Time Reached
    QUEUED --> CLAIMED: Worker Claims
    CLAIMED --> RUNNING: Execution Starts
    
    RUNNING --> COMPLETED: Success
    RUNNING --> FAILED: Error (Retry < Max)
    
    FAILED --> SCHEDULED: Backoff Retry
    SCHEDULED --> CLAIMED: Retry Attempt
    
    RUNNING --> DEAD_LETTER: Max Retries Exceeded
    DEAD_LETTER --> QUEUED: Manual Replay
    
    QUEUED --> CANCELLED: User Cancels
    SCHEDULED --> CANCELLED: User Cancels
    
    COMPLETED --> [*]
    CANCELLED --> [*]

    note right of RUNNING
        Worker sends heartbeats
        Logs execution steps
        Handles timeouts
    end note

    note right of FAILED
        Retry Strategies:
        - FIXED: Constant delay
        - LINEAR: N × base
        - EXPONENTIAL: base × 2^N
    end note

    note right of DEAD_LETTER
        AI analyzes failure:
        - Timeout
        - Auth Error
        - Rate Limit
        - Code Error
    end note
```

## Database Schema Relationships

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ USERS : contains
    ORGANIZATIONS ||--o{ PROJECTS : owns
    PROJECTS ||--o{ RETRY_POLICIES : configures
    PROJECTS ||--o{ QUEUES : contains
    RETRY_POLICIES ||--o{ QUEUES : "applies to"
    QUEUES ||--o{ JOBS : holds
    QUEUES ||--o{ SCHEDULED_JOBS : schedules
    QUEUES ||--o{ DEAD_LETTER_QUEUE : escalates
    JOBS ||--o{ JOB_EXECUTIONS : records
    JOBS ||--o| JOBS : "depends on (workflow)"
    WORKERS ||--o{ JOB_EXECUTIONS : executes
    WORKERS ||--o{ WORKER_HEARTBEATS : emits
    JOB_EXECUTIONS ||--o{ JOB_LOGS : logs
    JOBS ||--o| DEAD_LETTER_QUEUE : "escalates to"

    ORGANIZATIONS {
        string id PK
        string name
        datetime created_at
    }

    USERS {
        string id PK
        string org_id FK
        string name
        string email UK
        string password_hash
        enum role
        datetime created_at
    }

    PROJECTS {
        string id PK
        string org_id FK
        string name
        string slug UK
        string api_key UK
        datetime created_at
    }

    RETRY_POLICIES {
        string id PK
        string project_id FK
        string name
        enum strategy
        int max_retries
        int initial_interval_ms
        int max_interval_ms
        real backoff_factor
    }

    QUEUES {
        string id PK
        string project_id FK
        string name
        int priority
        int concurrency_limit
        enum status
        string retry_policy_id FK
        datetime created_at
    }

    JOBS {
        string id PK
        string queue_id FK
        string batch_id
        string name
        json payload
        enum status
        int priority
        int retry_count
        int max_retries
        datetime run_at
        string idempotency_key UK
        string depends_on_job_id FK
        datetime created_at
        datetime updated_at
    }

    JOB_EXECUTIONS {
        string id PK
        string job_id FK
        string worker_id FK
        int attempt_number
        enum status
        datetime started_at
        datetime completed_at
        int duration_ms
        text error_message
        text error_stack
    }

    WORKERS {
        string id PK
        string name
        string hostname
        string ip_address
        enum status
        int current_concurrency
        int max_concurrency
        datetime last_heartbeat_at
        datetime started_at
    }

    DEAD_LETTER_QUEUE {
        string id PK
        string job_id FK UK
        string queue_id FK
        text failed_reason
        int retry_count
        text ai_failure_summary
        datetime moved_at
        datetime resolved_at
        enum status
    }
```

## Worker Execution Flow

```mermaid
sequenceDiagram
    participant W as Worker Node
    participant DB as Database (WAL)
    participant Q as Queue
    participant J as Job
    participant L as Logger
    participant DLQ as Dead Letter Queue
    participant AI as AI Analyzer

    loop Every 1 second
        W->>DB: Poll for available jobs
        DB->>DB: BEGIN IMMEDIATE Transaction
        DB->>DB: SELECT candidate job<br/>(priority, concurrency check)
        alt Job Available
            DB->>DB: UPDATE job SET status='CLAIMED'
            DB->>DB: COMMIT
            DB-->>W: Return claimed job
            
            W->>DB: INSERT job_execution (RUNNING)
            W->>DB: UPDATE job SET status='RUNNING'
            W->>L: Log "Execution started"
            
            W->>W: Execute job payload
            W->>DB: Send heartbeat (every 5s)
            
            alt Success
                W->>DB: UPDATE job SET status='COMPLETED'
                W->>DB: UPDATE execution SET status='COMPLETED'
                W->>L: Log "Execution completed"
            else Failure (Retry < Max)
                W->>DB: UPDATE job SET status='SCHEDULED'<br/>SET run_at = now + backoff
                W->>DB: UPDATE execution SET status='FAILED'
                W->>L: Log "Retry scheduled"
            else Failure (Max Retries)
                W->>DB: UPDATE job SET status='DEAD_LETTER'
                W->>DLQ: INSERT dead_letter_queue entry
                W->>AI: Analyze failure
                AI-->>DLQ: Store AI summary
                W->>L: Log "Moved to DLQ"
            end
        else No Job Available
            DB->>DB: ROLLBACK
        end
    end
```

## Concurrency Control Mechanism

```mermaid
graph TB
    START[Worker Polling Loop] --> CHECK_CAPACITY{Worker at<br/>max capacity?}
    CHECK_CAPACITY -->|Yes| WAIT[Wait 1s]
    CHECK_CAPACITY -->|No| BEGIN_TX[BEGIN IMMEDIATE<br/>Transaction]
    
    BEGIN_TX --> QUERY[Query Candidate Jobs:<br/>- Queue ACTIVE<br/>- Status QUEUED/SCHEDULED<br/>- run_at <= now<br/>- Dependencies met<br/>- Queue concurrency < limit]
    
    QUERY --> FOUND{Job<br/>Found?}
    FOUND -->|No| ROLLBACK[ROLLBACK]
    ROLLBACK --> WAIT
    
    FOUND -->|Yes| ATOMIC_UPDATE[UPDATE jobs<br/>SET status = 'CLAIMED'<br/>WHERE id = ? AND status IN<br/>QUEUED, SCHEDULED]
    
    ATOMIC_UPDATE --> CHECK_ROWS{Rows<br/>Updated?}
    CHECK_ROWS -->|0 - Race Lost| ROLLBACK
    CHECK_ROWS -->|1 - Success| COMMIT[COMMIT]
    
    COMMIT --> EXECUTE[Execute Job<br/>Concurrently]
    EXECUTE --> START
    
    WAIT --> START

    style BEGIN_TX fill:#bbf7d0
    style ATOMIC_UPDATE fill:#fde68a
    style COMMIT fill:#bbf7d0
    style ROLLBACK fill:#fecaca
```

## Deployment Architecture

```mermaid
graph TB
    subgraph "Production Environment"
        subgraph "Frontend Server"
            NGINX[Nginx<br/>Static File Server]
            DIST[Built Assets<br/>dist/]
        end
        
        subgraph "Backend Cluster"
            API1[API Server 1<br/>Node.js]
            API2[API Server 2<br/>Node.js]
            API3[API Server N<br/>Node.js]
        end
        
        subgraph "Worker Cluster"
            W1[Worker 1]
            W2[Worker 2]
            W3[Worker N]
        end
        
        subgraph "Data Persistence"
            DB[(SQLite WAL<br/>Persistent Storage)]
            BACKUP[(Backup<br/>Hourly Snapshots)]
        end
        
        subgraph "Monitoring"
            LOGS[Application Logs<br/>Structured JSON]
            METRICS[System Metrics<br/>CPU/Memory/Jobs]
        end
    end

    LB[Load Balancer] --> API1
    LB --> API2
    LB --> API3
    
    NGINX --> DIST
    
    API1 --> DB
    API2 --> DB
    API3 --> DB
    
    W1 --> DB
    W2 --> DB
    W3 --> DB
    
    DB --> BACKUP
    
    API1 --> LOGS
    API2 --> LOGS
    API3 --> LOGS
    W1 --> LOGS
    W2 --> LOGS
    W3 --> LOGS
    
    DB --> METRICS
    W1 --> METRICS
    W2 --> METRICS
    W3 --> METRICS

    style NGINX fill:#e0e7ff
    style DB fill:#fef3c7
    style LB fill:#bfdbfe
    style BACKUP fill:#d1fae5
```

---

## Key Architecture Decisions

### 1. **SQLite with WAL Mode**
- **Why**: Zero-config, ACID transactions, excellent read concurrency
- **Trade-off**: Single-writer limitation (acceptable for moderate scale)
- **Scaling Path**: Migrate to PostgreSQL for multi-region deployment

### 2. **Atomic Job Claiming via Transactions**
- **Why**: Prevents duplicate execution without Redis/distributed locks
- **How**: `BEGIN IMMEDIATE` + conditional UPDATE + row check
- **Result**: Race-free job claiming with database guarantees

### 3. **Server-Sent Events (SSE) for Real-time**
- **Why**: Simpler than WebSockets, uni-directional push
- **Trade-off**: Only server→client (sufficient for dashboard updates)
- **Fallback**: 3-second polling for missed events

### 4. **Separate Worker Processes**
- **Why**: Isolate execution failures from API server
- **Benefit**: API remains responsive even if workers crash
- **Scaling**: Horizontal scaling via multiple worker nodes

### 5. **In-Process Background Services**
- **Cron Scheduler**: Runs in API process, enqueues jobs
- **Orphan Recovery**: Runs in API process, requeues stuck jobs
- **Why**: Simple deployment, adequate for small-medium scale

---

*Architecture diagrams for Codity Queue - Distributed Job Scheduler*  
*Last updated: August 26, 2026, 05:53 AM*
