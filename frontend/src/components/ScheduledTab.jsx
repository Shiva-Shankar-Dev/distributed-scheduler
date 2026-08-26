import React, { useState, useEffect } from 'react';
import { Calendar, Plus } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function ScheduledTab({ queues, onRefresh }) {
  const [scheduledJobs, setScheduledJobs] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [name, setName] = useState('');
  const [queueId, setQueueId] = useState(queues[0]?.id || '');
  const [cronExpr, setCronExpr] = useState('*/5 * * * *');

  const fetchScheduled = async () => {
    try {
      const res = await apiFetch('/scheduled-jobs');
      setScheduledJobs(res.scheduled_jobs || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchScheduled();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/scheduled-jobs', {
        method: 'POST',
        body: JSON.stringify({
          queue_id: queueId,
          name,
          cron_expression: cronExpr,
          payload: { task: 'CRON_RECURRING' }
        })
      });
      setShowAddModal(false);
      fetchScheduled();
      onRefresh();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>Recurring Cron Schedules</h2>
          <p style={{ fontSize: '0.825rem', color: '#64748b' }}>Automated background jobs triggered on scheduled crontab expressions.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowAddModal(true)}>
          <Plus size={15} />
          Create Cron Schedule
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
        {scheduledJobs.map(job => (
          <div key={job.id} className="glass-card" style={{ padding: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Calendar size={18} color="#7c3aed" />
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>{job.name}</h3>
              </div>
              <span className={`badge badge-${job.status.toLowerCase()}`}>{job.status}</span>
            </div>

            <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', padding: '8px 12px', borderRadius: '6px', fontFamily: 'var(--font-mono)', fontSize: '0.825rem', color: '#6b21a8', marginBottom: '12px' }}>
              Cron: {job.cron_expression}
            </div>

            <div style={{ fontSize: '0.775rem', color: '#64748b' }}>
              <div>Queue: {job.queue_name}</div>
              <div>Last Run: {job.last_run_at || 'Never'}</div>
              <div>Next Scheduled: {job.next_run_at}</div>
            </div>
          </div>
        ))}
      </div>

      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', marginBottom: '14px' }}>Create Scheduled Cron Job</h3>
            <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '0.775rem', fontWeight: 600, color: '#475569' }}>Schedule Name</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. Nightly Database Vacuum" style={{ width: '100%', padding: '9px 12px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#0f172a', fontSize: '0.85rem' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.775rem', fontWeight: 600, color: '#475569' }}>Queue</label>
                <select value={queueId} onChange={(e) => setQueueId(e.target.value)} style={{ width: '100%', padding: '9px 12px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#0f172a', fontSize: '0.85rem' }}>
                  {queues.map(q => <option key={q.id} value={q.id}>{q.name}</option>)}
                </select>
              </div>
              <div>
                <label style={{ fontSize: '0.775rem', fontWeight: 600, color: '#475569' }}>Cron Expression</label>
                <input type="text" value={cronExpr} onChange={(e) => setCronExpr(e.target.value)} required placeholder="e.g. 0 * * * *" style={{ width: '100%', padding: '9px 12px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#0f172a', fontSize: '0.85rem' }} />
                <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Format: Minute Hour Day Month DayOfWeek</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" className="btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Create Schedule</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
