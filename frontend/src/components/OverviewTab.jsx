import React from 'react';
import { Activity, CheckCircle2, Clock, AlertTriangle, Layers, PlayCircle, ShieldAlert, PackagePlus } from 'lucide-react';

export default function OverviewTab({ metrics, queues, workers, onTriggerJob, onRefresh }) {
  const statusCounts = metrics?.status_counts || {};

  const kpis = [
    { label: 'Queued Jobs', value: statusCounts.QUEUED || 0, icon: Clock, color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
    { label: 'Running Now', value: statusCounts.RUNNING || 0, icon: Activity, color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
    { label: 'Completed Jobs', value: statusCounts.COMPLETED || 0, icon: CheckCircle2, color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
    { label: 'Dead Letter (DLQ)', value: statusCounts.DEAD_LETTER || 0, icon: AlertTriangle, color: '#db2777', bg: '#fdf2f8', border: '#fbcfe8' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Quick Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div key={idx} className="glass-card" style={{ padding: '18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: `1px solid ${kpi.border}` }}>
              <div>
                <div style={{ fontSize: '0.775rem', color: '#64748b', fontWeight: 500 }}>{kpi.label}</div>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '2px', color: '#0f172a' }}>{kpi.value}</div>
              </div>
              <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: kpi.bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={22} color={kpi.color} />
              </div>
            </div>
          );
        })}
      </div>

      {/* System Telemetry & Quick Action Toolbar */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px' }}>
        {/* System Health Card */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Activity size={18} color="#4f46e5" />
              System Execution Telemetry
            </h3>
            <span style={{ fontSize: '0.725rem', color: '#94a3b8' }}>Auto-refreshed via SSE</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '18px' }}>
            <div>
              <div style={{ fontSize: '0.725rem', color: '#64748b' }}>Active Workers</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#16a34a', marginTop: '2px' }}>{metrics?.active_workers || 0}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.725rem', color: '#64748b' }}>Active Queues</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#2563eb', marginTop: '2px' }}>{metrics?.active_queues || 0}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.725rem', color: '#64748b' }}>Avg Latency</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#7c3aed', marginTop: '2px' }}>{metrics?.avg_duration_ms || 0} ms</div>
            </div>
          </div>

          {/* Active Queues Quick Table */}
          <div style={{ fontSize: '0.825rem', fontWeight: 600, color: '#475569', marginBottom: '10px' }}>Queue Saturation</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {queues.map(q => {
              const activeJobs = (q.queued_jobs || 0) + (q.running_jobs || 0);
              const percentage = Math.min(100, Math.round((activeJobs / (q.concurrency_limit || 1)) * 100));
              return (
                <div key={q.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderRadius: '8px', background: '#ffffff', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Layers size={16} color="#4f46e5" />
                    <span style={{ fontWeight: 600, fontSize: '0.85rem', color: '#0f172a' }}>{q.name}</span>
                    <span className={`badge badge-${q.status.toLowerCase()}`}>{q.status}</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '0.775rem', fontWeight: 600, color: '#334155' }}>{activeJobs} / {q.concurrency_limit} cap</span>
                    </div>
                    <div style={{ width: '80px', height: '6px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                      <div style={{ width: `${percentage}%`, height: '100%', background: percentage > 80 ? '#dc2626' : '#4f46e5', transition: 'width 0.3s ease' }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Simulator Actions */}
        <div className="glass-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <PlayCircle size={18} color="#0891b2" />
            Evaluation Test Workbench
          </h3>
          <p style={{ fontSize: '0.775rem', color: '#64748b' }}>
            Instantly trigger job scenarios to test worker concurrency, atomic claiming, retries, and DLQ handling.
          </p>

          <button className="btn-secondary" style={{ justifyContent: 'flex-start' }} onClick={() => onTriggerJob('SAMPLE_SUCCESS')}>
            <PlayCircle size={16} color="#16a34a" />
            Trigger Normal Job (High Priority)
          </button>

          <button className="btn-secondary" style={{ justifyContent: 'flex-start' }} onClick={() => onTriggerJob('TRIGGER_FAIL_DLQ')}>
            <ShieldAlert size={16} color="#db2777" />
            Trigger Failing Job (Retry & DLQ Test)
          </button>

          <button className="btn-secondary" style={{ justifyContent: 'flex-start' }} onClick={() => onTriggerJob('TRIGGER_BATCH')}>
            <PackagePlus size={16} color="#2563eb" />
            Trigger Batch Jobs (10 Concurrent Jobs)
          </button>
        </div>
      </div>
    </div>
  );
}
