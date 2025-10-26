import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import AuthSuccess from './pages/AuthSuccess';
import ConfigureSync from './pages/ConfigureSync';

function App() {
  const [teacherId, setTeacherId] = useState<string | null>(
    localStorage.getItem('teacherId')
  );

  useEffect(() => {
    if (teacherId) {
      localStorage.setItem('teacherId', teacherId);
    } else {
      localStorage.removeItem('teacherId');
    }
  }, [teacherId]);

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/auth/success"
          element={<AuthSuccess onTeacherIdSet={setTeacherId} />}
        />
        <Route
          path="/dashboard"
          element={
            teacherId ? <Dashboard teacherId={teacherId} onLogout={() => setTeacherId(null)} /> : <Navigate to="/login" />
          }
        />
        <Route
          path="/configure"
          element={
            teacherId ? <ConfigureSync teacherId={teacherId} /> : <Navigate to="/login" />
          }
        />
        <Route path="/" element={<Navigate to={teacherId ? "/dashboard" : "/login"} />} />
      </Routes>
    </Router>
  );
}

export default App;
