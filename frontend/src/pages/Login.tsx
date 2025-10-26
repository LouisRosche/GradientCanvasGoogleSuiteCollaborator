import { useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

export default function Login() {
  const [canvasToken, setCanvasToken] = useState('');

  const handleGoogleLogin = () => {
    window.location.href = `${API_URL}/api/auth/google`;
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="card" style={{ maxWidth: '500px', width: '90%' }}>
        <h1 style={{ marginBottom: '20px', textAlign: 'center' }}>
          Canvas-Google Sync
        </h1>
        <p style={{ marginBottom: '30px', textAlign: 'center', color: '#666' }}>
          Automatically sync Google Forms submissions to Canvas gradebook
        </p>

        <div style={{ textAlign: 'center' }}>
          <button className="btn btn-primary" onClick={handleGoogleLogin} style={{ width: '100%', fontSize: '16px' }}>
            Sign in with Google
          </button>

          <p style={{ margin: '20px 0', color: '#999' }}>
            You'll be able to add your Canvas credentials after signing in
          </p>
        </div>

        <div style={{ marginTop: '30px', padding: '15px', background: '#f8f9fa', borderRadius: '5px' }}>
          <h3 style={{ fontSize: '14px', marginBottom: '10px' }}>What you'll be able to do:</h3>
          <ul style={{ fontSize: '14px', color: '#666', paddingLeft: '20px' }}>
            <li>Connect Google Sheets with Canvas assignments</li>
            <li>Automatically sync grades from Sheets to Canvas</li>
            <li>Monitor sync status in real-time</li>
            <li>Schedule automatic syncs</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
