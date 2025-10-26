export interface SyncConfig {
  id: string;
  teacherId: string;
  sheetId: string;
  sheetName: string;
  canvasCourseId: string;
  canvasAssignmentId: string;
  columnMappings: ColumnMapping[];
  studentIdentifierColumn: string; // Column containing student email or Canvas ID
  gradeColumn: string; // Column containing the grade
  enabled: boolean;
  lastSyncedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ColumnMapping {
  sheetColumn: string;
  canvasField: string;
}

export interface Teacher {
  id: string;
  email: string;
  name: string;
  googleAccessToken: string;
  googleRefreshToken: string;
  canvasAccessToken: string;
  canvasDomain: string; // e.g., "canvas.instructure.com" or custom domain
  createdAt: Date;
  lastLoginAt: Date;
}

export interface SyncLog {
  id: string;
  configId: string;
  startedAt: Date;
  completedAt?: Date;
  status: 'running' | 'success' | 'failed' | 'partial';
  recordsProcessed: number;
  recordsSucceeded: number;
  recordsFailed: number;
  errors: SyncError[];
}

export interface SyncError {
  studentIdentifier: string;
  error: string;
  timestamp: Date;
}

export interface SheetRow {
  [key: string]: any;
}

export interface CanvasSubmission {
  assignment_id: number;
  user_id: number;
  grade?: string | number;
  submitted_at?: string;
  score?: number;
}

export interface CanvasStudent {
  id: number;
  name: string;
  sortable_name: string;
  short_name: string;
  sis_user_id?: string;
  login_id: string;
  email?: string;
}

export interface CanvasAssignment {
  id: number;
  name: string;
  points_possible: number;
  grading_type: string;
  course_id: number;
}

export interface DashboardStats {
  totalConfigs: number;
  activeConfigs: number;
  totalSyncs: number;
  recentSyncs: SyncLog[];
  successRate: number;
}
