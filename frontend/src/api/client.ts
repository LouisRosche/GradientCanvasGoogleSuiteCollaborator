import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Auth
export const authApi = {
  getTeacher: (teacherId: string) => api.get(`/auth/teacher/${teacherId}`),
  setCanvasCredentials: (teacherId: string, canvasAccessToken: string, canvasDomain?: string) =>
    api.post('/auth/canvas', { teacherId, canvasAccessToken, canvasDomain }),
};

// Sync configs
export const syncApi = {
  getConfigs: (teacherId: string) => api.get(`/sync/teacher/${teacherId}`),
  getConfig: (configId: string) => api.get(`/sync/${configId}`),
  createConfig: (data: any) => api.post('/sync', data),
  updateConfig: (configId: string, data: any) => api.put(`/sync/${configId}`, data),
  deleteConfig: (configId: string) => api.delete(`/sync/${configId}`),
  runSync: (configId: string) => api.post(`/sync/${configId}/run`),
  testSync: (configId: string) => api.post(`/sync/${configId}/test`),
  getLogs: (configId: string, limit?: number) =>
    api.get(`/sync/${configId}/logs`, { params: { limit } }),
  previewSheets: (teacherId: string, spreadsheetId: string) =>
    api.post('/sync/preview/sheets', { teacherId, spreadsheetId }),
  previewData: (teacherId: string, spreadsheetId: string, sheetName: string) =>
    api.post('/sync/preview/data', { teacherId, spreadsheetId, sheetName }),
  getCanvasCourses: (teacherId: string) => api.get(`/sync/canvas/courses/${teacherId}`),
  getCanvasAssignments: (courseId: string, teacherId: string) =>
    api.get(`/sync/canvas/courses/${courseId}/assignments/${teacherId}`),
};

// Dashboard
export const dashboardApi = {
  getStats: (teacherId: string) => api.get(`/dashboard/stats/${teacherId}`),
  getLogs: (teacherId: string, limit?: number) =>
    api.get(`/dashboard/logs/${teacherId}`, { params: { limit } }),
};
