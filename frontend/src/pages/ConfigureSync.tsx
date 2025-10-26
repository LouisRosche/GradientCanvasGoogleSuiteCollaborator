import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { syncApi } from '../api/client';

interface Props {
  teacherId: string;
}

export default function ConfigureSync({ teacherId }: Props) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form state
  const [spreadsheetId, setSpreadsheetId] = useState('');
  const [sheetName, setSheetName] = useState('');
  const [canvasCourseId, setCanvasCourseId] = useState('');
  const [canvasAssignmentId, setCanvasAssignmentId] = useState('');
  const [studentIdentifierColumn, setStudentIdentifierColumn] = useState('');
  const [gradeColumn, setGradeColumn] = useState('');

  // Preview data
  const [sheets, setSheets] = useState<string[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);

  useEffect(() => {
    loadCanvasCourses();
  }, []);

  const loadCanvasCourses = async () => {
    try {
      const response = await syncApi.getCanvasCourses(teacherId);
      setCourses(response.data);
    } catch (err: any) {
      console.error('Failed to load Canvas courses:', err);
    }
  };

  const loadCanvasAssignments = async (courseId: string) => {
    try {
      const response = await syncApi.getCanvasAssignments(courseId, teacherId);
      setAssignments(response.data);
    } catch (err: any) {
      console.error('Failed to load Canvas assignments:', err);
    }
  };

  const handleSpreadsheetIdChange = async (id: string) => {
    setSpreadsheetId(id);
    setSheets([]);
    setSheetName('');

    if (!id) return;

    try {
      const response = await syncApi.previewSheets(teacherId, id);
      setSheets(response.data.sheets);
    } catch (err: any) {
      setError('Failed to load sheets from spreadsheet. Check the ID and permissions.');
    }
  };

  const handleSheetNameChange = async (name: string) => {
    setSheetName(name);
    setColumns([]);
    setPreviewData([]);

    if (!name || !spreadsheetId) return;

    try {
      const response = await syncApi.previewData(teacherId, spreadsheetId, name);
      setColumns(response.data.columns);
      setPreviewData(response.data.preview);
    } catch (err: any) {
      setError('Failed to load data from sheet.');
    }
  };

  const handleCourseChange = (courseId: string) => {
    setCanvasCourseId(courseId);
    setCanvasAssignmentId('');
    setAssignments([]);

    if (courseId) {
      loadCanvasAssignments(courseId);
    }
  };

  const handleTestConfig = async () => {
    if (!validateForm()) return;

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      // Create a temporary config for testing
      const testConfigData = {
        teacherId,
        sheetId: spreadsheetId,
        sheetName,
        canvasCourseId,
        canvasAssignmentId,
        studentIdentifierColumn,
        gradeColumn,
      };

      const createResponse = await syncApi.createConfig(testConfigData);
      const configId = createResponse.data.id;

      // Test the config
      const testResponse = await syncApi.testSync(configId);

      if (testResponse.data.valid) {
        setSuccess(testResponse.data.message);
      } else {
        setError(testResponse.data.message);
        // Delete the failed config
        await syncApi.deleteConfig(configId);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Test failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setLoading(true);
    setError('');

    try {
      await syncApi.createConfig({
        teacherId,
        sheetId: spreadsheetId,
        sheetName,
        canvasCourseId,
        canvasAssignmentId,
        studentIdentifierColumn,
        gradeColumn,
      });

      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create sync configuration');
      setLoading(false);
    }
  };

  const validateForm = () => {
    if (!spreadsheetId || !sheetName || !canvasCourseId || !canvasAssignmentId || !studentIdentifierColumn || !gradeColumn) {
      setError('Please fill in all required fields');
      return false;
    }
    return true;
  };

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
        <h1>Configure New Sync</h1>
        <button className="btn btn-secondary" onClick={() => navigate('/dashboard')}>
          Back to Dashboard
        </button>
      </div>

      {error && <div className="error">{error}</div>}
      {success && <div className="success">{success}</div>}

      <form onSubmit={handleSubmit}>
        <div className="card">
          <h2>Google Sheets Configuration</h2>

          <div className="form-group">
            <label>Spreadsheet ID *</label>
            <input
              type="text"
              value={spreadsheetId}
              onChange={(e) => handleSpreadsheetIdChange(e.target.value)}
              placeholder="e.g., 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
            />
            <small style={{ color: '#666', fontSize: '12px' }}>
              Find this in your Google Sheets URL: docs.google.com/spreadsheets/d/<strong>[SPREADSHEET_ID]</strong>/edit
            </small>
          </div>

          {sheets.length > 0 && (
            <div className="form-group">
              <label>Sheet Name *</label>
              <select value={sheetName} onChange={(e) => handleSheetNameChange(e.target.value)} required>
                <option value="">Select a sheet...</option>
                {sheets.map((sheet) => (
                  <option key={sheet} value={sheet}>
                    {sheet}
                  </option>
                ))}
              </select>
            </div>
          )}

          {columns.length > 0 && (
            <>
              <div className="form-group">
                <label>Student Identifier Column *</label>
                <select
                  value={studentIdentifierColumn}
                  onChange={(e) => setStudentIdentifierColumn(e.target.value)}
                  required
                >
                  <option value="">Select column...</option>
                  {columns.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
                <small style={{ color: '#666', fontSize: '12px' }}>
                  Column containing student email or Canvas login ID
                </small>
              </div>

              <div className="form-group">
                <label>Grade Column *</label>
                <select value={gradeColumn} onChange={(e) => setGradeColumn(e.target.value)} required>
                  <option value="">Select column...</option>
                  {columns.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
                <small style={{ color: '#666', fontSize: '12px' }}>
                  Column containing the grade value
                </small>
              </div>
            </>
          )}
        </div>

        <div className="card">
          <h2>Canvas Configuration</h2>

          <div className="form-group">
            <label>Canvas Course *</label>
            <select value={canvasCourseId} onChange={(e) => handleCourseChange(e.target.value)} required>
              <option value="">Select a course...</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </select>
          </div>

          {assignments.length > 0 && (
            <div className="form-group">
              <label>Canvas Assignment *</label>
              <select
                value={canvasAssignmentId}
                onChange={(e) => setCanvasAssignmentId(e.target.value)}
                required
              >
                <option value="">Select an assignment...</option>
                {assignments.map((assignment) => (
                  <option key={assignment.id} value={assignment.id}>
                    {assignment.name} ({assignment.points_possible} points)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {previewData.length > 0 && (
          <div className="card">
            <h3>Preview Data (first 5 rows)</h3>
            <table className="table">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewData.map((row, idx) => (
                  <tr key={idx}>
                    {columns.map((col) => (
                      <td key={col}>{row[col]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Creating...' : 'Create Sync Configuration'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleTestConfig}
            disabled={loading}
          >
            Test Configuration
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/dashboard')}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
