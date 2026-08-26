# Codity Queue - Distributed Job Scheduling Platform

> Production-inspired, highly reliable distributed job scheduling platform built for asynchronous background job execution across multiple concurrent workers.

---

## Key Features

- 🔒 **Atomic Concurrency & Locking**: Race-free atomic job claiming supporting priority queues and per-queue concurrency limits.
- 🔁 **Configurable Retry Backoff**: Fixed delay, linear backoff, and exponential backoff with jitter.
- 💀 **Dead Letter Queue (DLQ) & AI Diagnostics**: Automated DLQ escalation with AI failure root-cause analysis and 1-click batch replay.
- ⏰ **Cron Recurring Schedules**: Crontab schedule parser enqueuing background tasks automatically.
- 🔗 **Workflow Dependencies**: Downstream task execution graph (`depends_on_job_id`).
- 🩺 **Worker Telemetry & Orphan Recovery**: Live CPU/Memory metrics and auto-recovery of stuck jobs from crashed worker nodes.
- 💻 **Real-Time Glassmorphic Web Dashboard**: Live SSE stream updating system throughput, active workers, queue saturation, and job execution logs.

---

## Quickstart Guide

### Prerequisites
- Node.js (v18+ or v22+)
- NPM (v9+ or v10+)

### 1. Install Dependencies & Seed Database
```bash
npm install
npm run seed
```

### 2. Launch Full-Stack Application
```bash
npm run dev
```
- **Web Dashboard**: [http://localhost:5173](http://localhost:5173)
- **Backend API**: [http://localhost:5000/api/v1](http://localhost:5000/api/v1)

### 3. Run Automated Test Suite
```bash
npm test
```

---

## Project Architecture & Documentation

- 📐 [Architecture Overview](docs/ARCHITECTURE.md)
- 🗄️ [Database Design & ER Diagram](docs/DATABASE_DESIGN.md)
- 🔌 [REST API Reference](docs/API_DOCS.md)
- 💡 [Design Decisions & Trade-Offs](docs/DESIGN_DECISIONS.md)
