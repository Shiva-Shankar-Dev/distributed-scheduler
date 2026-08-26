const { db } = require('../db');
const { broadcastEvent } = require('../middleware/events');

function getDlqEntries(req, res) {
  const { status = 'PENDING', page = 1, limit = 20 } = req.query;
  const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  const total = db.prepare('SELECT COUNT(*) as count FROM dead_letter_queue WHERE status = ?').get(status).count;

  const dlqEntries = db.prepare(`
    SELECT dlq.*, j.name as job_name, j.payload as job_payload, q.name as queue_name
    FROM dead_letter_queue dlq
    JOIN jobs j ON dlq.job_id = j.id
    JOIN queues q ON dlq.queue_id = q.id
    WHERE dlq.status = ?
    ORDER BY dlq.moved_at DESC
    LIMIT ? OFFSET ?
  `).all(status, parseInt(limit, 10), offset);

  res.json({
    dlq_entries: dlqEntries,
    pagination: {
      total,
      page: parseInt(page, 10),
      limit: parseInt(limit, 10)
    }
  });
}

function replayDlqEntry(req, res) {
  const { id } = req.params;

  const dlq = db.prepare('SELECT * FROM dead_letter_queue WHERE id = ?').get(id);
  if (!dlq) {
    return res.status(404).json({ error: 'Dead Letter Queue entry not found' });
  }

  db.prepare(`
    UPDATE dead_letter_queue
    SET status = 'REPLAYED', resolved_at = datetime('now')
    WHERE id = ?
  `).run(id);

  db.prepare(`
    UPDATE jobs
    SET status = 'QUEUED', retry_count = 0, run_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ?
  `).run(dlq.job_id);

  broadcastEvent('DLQ_REPLAYED', { dlq_id: id, job_id: dlq.job_id });
  res.json({ message: 'Job successfully replayed from Dead Letter Queue', job_id: dlq.job_id });
}

function bulkReplayDlq(req, res) {
  const pendingEntries = db.prepare("SELECT id, job_id FROM dead_letter_queue WHERE status = 'PENDING'").all();

  const replayTx = db.transaction(() => {
    for (const entry of pendingEntries) {
      db.prepare(`
        UPDATE dead_letter_queue
        SET status = 'REPLAYED', resolved_at = datetime('now')
        WHERE id = ?
      `).run(entry.id);

      db.prepare(`
        UPDATE jobs
        SET status = 'QUEUED', retry_count = 0, run_at = datetime('now'), updated_at = datetime('now')
        WHERE id = ?
      `).run(entry.job_id);
    }
  });

  replayTx();
  broadcastEvent('DLQ_BULK_REPLAYED', { count: pendingEntries.length });
  res.json({ message: `Successfully replayed ${pendingEntries.length} jobs from Dead Letter Queue`, replayed_count: pendingEntries.length });
}

function discardDlqEntry(req, res) {
  const { id } = req.params;

  db.prepare(`
    UPDATE dead_letter_queue
    SET status = 'DISCARDED', resolved_at = datetime('now')
    WHERE id = ?
  `).run(id);

  res.json({ message: 'Dead Letter Queue entry discarded' });
}

module.exports = {
  getDlqEntries,
  replayDlqEntry,
  bulkReplayDlq,
  discardDlqEntry
};
