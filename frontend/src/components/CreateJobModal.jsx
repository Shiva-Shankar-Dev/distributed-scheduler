import React, { useState } from 'react';
import { XCircle, PlusCircle } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function CreateJobModal({ queues, onClose, onSuccess }) {
  const [queueId, setQueueId] = useState(queues[0]?.id || '');
  const [name, setName] = useState('');
  const [priority, setPriority] = useState(5);
  const [delayMs, setDelayMs] = useState(0);
  const [maxRetries, setMaxRetries] = useState(3);
  const [taskType, setTaskType] = useState('DEFAULT');
  const [forceFail, setForceFail] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !queueId) return alert('Name and Queue are required');

    setLoading(true);
    try {
      const payload = {
        task: taskType,
        force_fail: forceFail,
        created_by: 'Dashboard Workbench'
      };

      await apiFetch('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          queue_id: queueId,
          name,
          priority: parseInt(priority, 10),
          delay_ms: delayMs ? parseInt(delayMs, 10) : undefined,
          max_retries: parseInt(maxRetries, 10),
          idempotency_key: idempotencyKey || undefined,
          payload
        })
      });

      onSuccess();
      onClose();
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', borderBottom: '1px solid #e2e8f0', paddingBottom: '14px' }}>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>Enqueue Background Job</h3>
          <button style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }} onClick={onClose}>
            <XCircle size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ fontSize: '0.775rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '5px' }}>Job Name</label>
            <input
              type="text"
              placeholder="e.g. Process Order Invoice #9842"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              style={{ width: '100%', padding: '9px 12px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#0f172a', fontSize: '0.85rem' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            <div>
              <label style={{ fontSize: '0.775rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '5px' }}>Target Queue</label>
              <select
                value={queueId}
                onChange={(e) => setQueueId(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#0f172a', fontSize: '0.85rem' }}
              >
                {queues.map(q => (
                  <option key={q.id} value={q.id}>{q.name} (P{q.priority})</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ fontSize: '0.775rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '5px' }}>Task Type</label>
              <select
                value={taskType}
                onChange={(e) => setTaskType(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#0f172a', fontSize: '0.85rem' }}
              >
                <option value="DEFAULT">Standard Task (500ms)</option>
                <option value="HTTP_REQUEST">HTTP Webhook Request</option>
                <option value="MATH_CALCULATION">CPU Math Matrix Task</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ fontSize: '0.775rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '5px' }}>Priority (1-10)</label>
              <input
                type="number"
                min="1"
                max="10"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#0f172a', fontSize: '0.85rem' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.775rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '5px' }}>Delay (ms)</label>
              <input
                type="number"
                min="0"
                step="1000"
                placeholder="0"
                value={delayMs}
                onChange={(e) => setDelayMs(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#0f172a', fontSize: '0.85rem' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.775rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '5px' }}>Max Retries</label>
              <input
                type="number"
                min="0"
                max="10"
                value={maxRetries}
                onChange={(e) => setMaxRetries(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#0f172a', fontSize: '0.85rem' }}
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: '0.775rem', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '5px' }}>Idempotency Key (Optional)</label>
            <input
              type="text"
              placeholder="e.g. idempotency_tx_9281"
              value={idempotencyKey}
              onChange={(e) => setIdempotencyKey(e.target.value)}
              style={{ width: '100%', padding: '9px 12px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#0f172a', fontSize: '0.85rem' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#fef2f2', padding: '10px 12px', borderRadius: '8px', border: '1px solid #fecaca' }}>
            <input
              type="checkbox"
              id="forceFailCheck"
              checked={forceFail}
              onChange={(e) => setForceFail(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: '#dc2626' }}
            />
            <label htmlFor="forceFailCheck" style={{ fontSize: '0.8rem', color: '#b91c1c', fontWeight: 600, cursor: 'pointer' }}>
              Simulate Execution Error (Triggers Retry Backoff & DLQ Escalation)
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={loading}>
              <PlusCircle size={15} />
              {loading ? 'Enqueuing...' : 'Submit Job'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
