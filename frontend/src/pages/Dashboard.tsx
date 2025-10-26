import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { dashboardApi, syncApi } from '../api/client';
import { formatDistanceToNow } from 'date-fns';

interface Props {
  teacherId: string;
  onLogout: () => void;
}

interface DashboardStats {
  totalConfigs: number;
  activeConfigs: number;
  totalSyncs: number;
  successRate: number;
  recentSyncs: any[];
}

interface SyncConfig {
  id: string;
  sheetName: string;
  canvasCourseId: string;
  canvasAssignmentId: string;
  enabled: boolean;
  lastSyncedAt?: string;
}

export default function Dashboard({ teacherId, onLogout }: Props) {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [configs, setConfigs] = useState<SyncConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [runningSync, setRunningSync] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, [teacherId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [statsRes, configsRes] = await Promise.all([
        dashboardApi.getStats(teacherId),
        syncApi.getConfigs(teacherId),
      ]);
      setStats(statsRes.data);
      setConfigs(configsRes.data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleRunSync = async (configId: string) => {
    try {
      setRunningSync(configId);
      await syncApi.runSync(configId);
      await loadData(); // Reload data
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to run sync');
    } finally {
      setRunningSync(null);
    }
  };

  const handleToggleConfig = async (configId: string, enabled: boolean) => {
    try {
      await syncApi.updateConfig(configId, { enabled });
      await loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update config');
    }
  };

  const handleDeleteConfig = async (configId: string) => {
    if (!confirm('Are you sure you want to delete this sync configuration?')) {
      return;
    }

    try {
      await syncApi.deleteConfig(configId);
      await loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete config');
    }
  };

  const getStatusBadge = (status: string) => {
    const className = `status-badge status-${status}`;
    return <span className={className}>{status}</span>;
  };

  if (loading) {
    return (
      <div className="container">
        <div className="loading">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
        <h1>Canvas-Google Sync Dashboard</h1>
        <button className="btn btn-secondary" onClick={onLogout}>
          Logout
        </button>
      </div>

      {error && <div className="error">{error}</div>}

      {stats && (
        <div className="stats-grid">
          <div className="stat-card">
            <h3>Total Syncs</h3>
            <div className="value">{stats.totalConfigs}</div>
          </div>
          <div className="stat-card" style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }}>
            <h3>Active Syncs</h3>
            <div className="value">{stats.activeConfigs}</div>
          </div>
          <div className="stat-card" style={{ background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)' }}>
            <h3>Recent Syncs</h3>
            <div className="value">{stats.totalSyncs}</div>
          </div>
          <div className="stat-card" style={{ background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)' }}>
            <h3>Success Rate</h3>
            <div className="value">{stats.successRate}%</div>
          </div>
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h2>Sync Configurations</h2>
          <button className="btn btn-primary" onClick={() => navigate('/configure')}>
            + New Sync
          </button>
        </div>

        {configs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
            <p>No sync configurations yet.</p>
            <p>Create one to start syncing Google Sheets to Canvas!</p>
            <button
              className="btn btn-primary"
              onClick={() => navigate('/configure')}
              style={{ marginTop: '20px' }}
            >
              Create First Sync
            </button>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Sheet Name</th>
                <th>Course ID</th>
                <th>Assignment ID</th>
                <th>Status</th>
                <th>Last Synced</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {configs.map((config) => (
                <tr key={config.id}>
                  <td>{config.sheetName}</td>
                  <td>{config.canvasCourseId}</td>
                  <td>{config.canvasAssignmentId}</td>
                  <td>
                    <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={config.enabled}
                        onChange={(e) => handleToggleConfig(config.id, e.target.checked)}
                        style={{ marginRight: '8px' }}
                      />
                      {config.enabled ? 'Enabled' : 'Disabled'}
                    </label>
                  </td>
                  <td>
                    {config.lastSyncedAt
                      ? formatDistanceToNow(new Date(config.lastSyncedAt), { addSuffix: true })
                      : 'Never'}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '5px' }}>
                      <button
                        className="btn btn-success"
                        onClick={() => handleRunSync(config.id)}
                        disabled={runningSync === config.id}
                        style={{ fontSize: '12px', padding: '5px 10px' }}
                      >
                        {runningSync === config.id ? 'Running...' : 'Run Now'}
                      </button>
                      <button
                        className="btn btn-danger"
                        onClick={() => handleDeleteConfig(config.id)}
                        style={{ fontSize: '12px', padding: '5px 10px' }}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {stats && stats.recentSyncs.length > 0 && (
        <div className="card">
          <h2>Recent Sync Activity</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Started</th>
                <th>Status</th>
                <th>Processed</th>
                <th>Succeeded</th>
                <th>Failed</th>
              </tr>
            </thead>
            <tbody>
              {stats.recentSyncs.map((sync) => (
                <tr key={sync.id}>
                  <td>{formatDistanceToNow(new Date(sync.startedAt), { addSuffix: true })}</td>
                  <td>{getStatusBadge(sync.status)}</td>
                  <td>{sync.recordsProcessed}</td>
                  <td style={{ color: '#27ae60' }}>{sync.recordsSucceeded}</td>
                  <td style={{ color: '#e74c3c' }}>{sync.recordsFailed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
