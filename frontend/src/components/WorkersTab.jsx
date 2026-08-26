import React from 'react';
import { Cpu, HardDrive, Power, Activity } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function WorkersTab({ workers, onRefresh }) {
  const drainWorker = async (workerId) => {
    if (!confirm('Are you sure you want to set this worker node to DRAINING mode? It will finish active jobs and stop claiming new jobs.')) return;
    try {
      await apiFetch(`/workers/${workerId}/drain`, { method: 'PATCH' });
      onRefresh();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0f172a' }}>Worker Cluster & Telemetry</h2>
        <p style={{ fontSize: '0.825rem', color: '#64748b' }}>Monitor worker node heartbeat telemetry, CPU/Memory resource consumption, and trigger graceful shutdowns.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
        {workers.map(w => {
          const telemetry = w.recent_telemetry && w.recent_telemetry.length > 0 ? w.recent_telemetry[0] : { cpu: 0, memory: 0 };
          const activePercent = Math.round((w.current_concurrency / w.max_concurrency) * 100);

          return (
            <div key={w.id} className="glass-card" style={{ padding: '22px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Cpu size={20} color="#16a34a" />
                    <div>
                      <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#0f172a' }}>{w.name}</h3>
                      <div style={{ fontSize: '0.725rem', color: '#64748b', fontFamily: 'var(--font-mono)' }}>{w.hostname} ({w.ip_address})</div>
                    </div>
                  </div>
                  <span className={`badge badge-${w.status.toLowerCase()}`}>{w.status}</span>
                </div>

                {/* Resource Telemetry Meters */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.725rem', color: '#64748b', marginBottom: '4px' }}>
                      <span><Activity size={11} inline /> CPU Load</span>
                      <span style={{ fontWeight: 600, color: '#0f172a' }}>{telemetry.cpu || 0}%</span>
                    </div>
                    <div style={{ width: '100%', height: '4px', background: '#e2e8f0', borderRadius: '2px', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.min(100, telemetry.cpu || 0)}%`, height: '100%', background: '#16a34a' }} />
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.725rem', color: '#64748b', marginBottom: '4px' }}>
                      <span><HardDrive size={11} inline /> Memory</span>
                      <span style={{ fontWeight: 600, color: '#0f172a' }}>{telemetry.memory || 0}%</span>
                    </div>
                    <div style={{ width: '100%', height: '4px', background: '#e2e8f0', borderRadius: '2px', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.min(100, telemetry.memory || 0)}%`, height: '100%', background: '#2563eb' }} />
                    </div>
                  </div>
                </div>

                {/* Worker Concurrency Slots */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.775rem', color: '#475569', marginBottom: '6px' }}>
                    <span>Active Concurrency Capacity</span>
                    <span style={{ fontWeight: 700, color: '#0f172a' }}>{w.current_concurrency} / {w.max_concurrency} jobs</span>
                  </div>
                  <div style={{ width: '100%', height: '7px', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                    <div style={{ width: `${activePercent}%`, height: '100%', background: 'linear-gradient(90deg, #2563eb, #4f46e5)', transition: 'width 0.3s' }} />
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '12px', borderTop: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '0.725rem', color: '#64748b' }}>Heartbeat: {w.last_heartbeat_at}</span>
                {w.status !== 'DRAINING' && w.status !== 'OFFLINE' && (
                  <button className="btn-danger" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }} onClick={() => drainWorker(w.id)}>
                    <Power size={13} />
                    Drain Worker Node
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
