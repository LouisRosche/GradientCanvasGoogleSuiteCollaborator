import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/client';

interface Props {
  onTeacherIdSet: (teacherId: string) => void;
}

export default function AuthSuccess({ onTeacherIdSet }: Props) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [canvasToken, setCanvasToken] = useState('');
  const [canvasDomain, setCanvasDomain] = useState('gradient.instructure.com');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const teacherId = searchParams.get('teacherId');

  useEffect(() => {
    if (teacherId) {
      onTeacherIdSet(teacherId);
    }
  }, [teacherId, onTeacherIdSet]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherId || !canvasToken) return;

    setLoading(true);
    setError('');

    try {
      await authApi.setCanvasCredentials(teacherId, canvasToken, canvasDomain);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to save Canvas credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = () => {
    navigate('/dashboard');
  };

  if (!teacherId) {
    return (
      <div className="container">
        <div className="error">Invalid authentication state</div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="card" style={{ maxWidth: '600px', width: '90%' }}>
        <h2>Google Authentication Successful!</h2>
        <p style={{ marginBottom: '20px', color: '#666' }}>
          Now add your Canvas access token to enable grade syncing.
        </p>

        {error && <div className="error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Canvas Domain</label>
            <input
              type="text"
              value={canvasDomain}
              onChange={(e) => setCanvasDomain(e.target.value)}
              placeholder="e.g., gradient.instructure.com"
            />
          </div>

          <div className="form-group">
            <label>Canvas Access Token</label>
            <input
              type="password"
              value={canvasToken}
              onChange={(e) => setCanvasToken(e.target.value)}
              placeholder="Paste your Canvas access token here"
              required
            />
            <small style={{ color: '#666', fontSize: '12px' }}>
              Get your token from Canvas: Account → Settings → New Access Token
            </small>
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
            <button type="submit" className="btn btn-primary" disabled={loading || !canvasToken}>
              {loading ? 'Saving...' : 'Save & Continue'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleSkip}>
              Skip for now
            </button>
          </div>
        </form>

        <div style={{ marginTop: '20px', padding: '15px', background: '#fff3cd', borderRadius: '5px' }}>
          <strong>Note:</strong> You'll need to add your Canvas token before you can sync grades.
          You can add it later from the dashboard settings.
        </div>
      </div>
    </div>
  );
}
