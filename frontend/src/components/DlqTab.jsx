import React, { useState, useEffect } from 'react';
import { AlertTriangle, RefreshCw, Trash2, Bot, CheckCircle } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function DlqTab({ onRefresh }) {
  const [dlqEntries, setDlqEntries] = useState([]);

  const fetchDlq = async () => {
    try {
      const res = await apiFetch('/dlq?status=PENDING');
      setDlqEntries(res.dlq_entries || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDlq();
  }, []);

  const replaySingle = async (dlqId) => {
    try {
      await apiFetch(`/dlq/${dlqId}/replay`, { method: 'POST' });
      fetchDlq();
      onRefresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const bulkReplay = async () => {
    if (!confirm('Are you sure you want to replay ALL pending Dead Letter Queue jobs back into active queues?')) return;
    try {
      const res = await apiFetch('/dlq/bulk-replay', { method: 'POST' });
      alert(res.message);
      fetchDlq();
      onRefresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const discardEntry = async (dlqId) => {
    try {
      await apiFetch(`/dlq/${dlqId}/discard`, { method: 'POST' });
      fetchDlq();
      onRefresh();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AlertTriangle color="#db2777" size={22} />
            Dead Letter Queue (DLQ) & AI Failure Diagnostics
          </h2>
          <p style={{ fontSize: '0.825rem', color: '#64748b' }}>
            Jobs that have exhausted all retry backoff attempts are isolated here for root-cause analysis and manual replay.
          </p>
        </div>

        {dlqEntries.length > 0 && (
          <button className="btn-primary" onClick={bulkReplay} style={{ background: 'linear-gradient(135deg, #db2777, #7c3aed)' }}>
            <RefreshCw size={15} />
            Bulk Replay All ({dlqEntries.length} Jobs)
          </button>
        )}
      </div>

      {dlqEntries.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '60px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <CheckCircle size={44} color="#16a34a" />
          <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>Dead Letter Queue is Clean</h3>
          <p style={{ fontSize: '0.825rem', color: '#64748b' }}>No permanently failed jobs requiring intervention at this time.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px' }}>
          {dlqEntries.map(entry => (
            <div key={entry.id} className="glass-card" style={{ padding: '22px', borderLeft: '4px solid #db2777' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>{entry.job_name}</h3>
                    <span className="badge badge-dead_letter">Exhausted {entry.retry_count} Retries</span>
                  </div>
                  <div style={{ fontSize: '0.725rem', fontFamily: 'var(--font-mono)', color: '#64748b', marginTop: '2px' }}>
                    Job ID: {entry.job_id} | Queue: {entry.queue_name} | Moved to DLQ: {entry.moved_at}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button className="btn-primary" style={{ padding: '6px 12px', fontSize: '0.775rem' }} onClick={() => replaySingle(entry.id)}>
                    <RefreshCw size={13} />
                    Replay Job
                  </button>
                  <button className="btn-danger" style={{ padding: '6px 12px', fontSize: '0.775rem' }} onClick={() => discardEntry(entry.id)}>
                    <Trash2 size={13} />
                    Discard
                  </button>
                </div>
              </div>

              {/* Failed Reason */}
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '10px 14px', borderRadius: '8px', color: '#dc2626', fontSize: '0.825rem', marginBottom: '14px' }}>
                <strong>Error Message:</strong> {entry.failed_reason}
              </div>

              {/* AI Diagnostic Summary Box */}
              {entry.ai_failure_summary && (
                <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', padding: '14px 16px', borderRadius: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '0.825rem', color: '#6b21a8', marginBottom: '6px' }}>
                    <Bot size={16} />
                    AI Root Cause Analysis & Resolution Guide
                  </div>
                  <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--font-main)', fontSize: '0.8rem', color: '#3b0764', lineHeight: 1.5 }}>
                    {entry.ai_failure_summary}
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
