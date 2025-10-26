import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { FirestoreService } from '../services/firestore.service';
import { SyncService } from '../services/sync.service';
import { GoogleSheetsService } from '../services/google-sheets.service';
import { CanvasService } from '../services/canvas.service';
import { SyncConfig } from '../types';

const router = express.Router();
const firestoreService = new FirestoreService();
const syncService = new SyncService();

/**
 * Get all sync configs for a teacher
 */
router.get('/teacher/:teacherId', async (req, res) => {
  try {
    const configs = await firestoreService.getSyncConfigsByTeacher(req.params.teacherId);
    res.json(configs);
  } catch (error: any) {
    console.error('Error fetching sync configs:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get a specific sync config
 */
router.get('/:configId', async (req, res) => {
  try {
    const config = await firestoreService.getSyncConfig(req.params.configId);
    if (!config) {
      return res.status(404).json({ error: 'Sync config not found' });
    }
    res.json(config);
  } catch (error: any) {
    console.error('Error fetching sync config:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Create a new sync config
 */
router.post('/', async (req, res) => {
  try {
    const {
      teacherId,
      sheetId,
      sheetName,
      canvasCourseId,
      canvasAssignmentId,
      studentIdentifierColumn,
      gradeColumn,
      columnMappings = [],
    } = req.body;

    if (!teacherId || !sheetId || !sheetName || !canvasCourseId || !canvasAssignmentId || !studentIdentifierColumn || !gradeColumn) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const config: SyncConfig = {
      id: uuidv4(),
      teacherId,
      sheetId,
      sheetName,
      canvasCourseId,
      canvasAssignmentId,
      columnMappings,
      studentIdentifierColumn,
      gradeColumn,
      enabled: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await firestoreService.createSyncConfig(config);
    res.status(201).json(config);
  } catch (error: any) {
    console.error('Error creating sync config:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Update a sync config
 */
router.put('/:configId', async (req, res) => {
  try {
    const { configId } = req.params;
    const updates = req.body;

    // Don't allow updating certain fields
    delete updates.id;
    delete updates.teacherId;
    delete updates.createdAt;

    await firestoreService.updateSyncConfig(configId, updates);

    const updatedConfig = await firestoreService.getSyncConfig(configId);
    res.json(updatedConfig);
  } catch (error: any) {
    console.error('Error updating sync config:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Delete a sync config
 */
router.delete('/:configId', async (req, res) => {
  try {
    await firestoreService.deleteSyncConfig(req.params.configId);
    res.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting sync config:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Run a sync manually
 */
router.post('/:configId/run', async (req, res) => {
  try {
    const log = await syncService.runSync(req.params.configId);
    res.json(log);
  } catch (error: any) {
    console.error('Error running sync:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Test a sync configuration
 */
router.post('/:configId/test', async (req, res) => {
  try {
    const result = await syncService.testSync(req.params.configId);
    res.json(result);
  } catch (error: any) {
    console.error('Error testing sync:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get sync logs for a config
 */
router.get('/:configId/logs', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const logs = await firestoreService.getSyncLogsByConfig(req.params.configId, limit);
    res.json(logs);
  } catch (error: any) {
    console.error('Error fetching sync logs:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get available sheets from a spreadsheet
 */
router.post('/preview/sheets', async (req, res) => {
  try {
    const { teacherId, spreadsheetId } = req.body;

    if (!teacherId || !spreadsheetId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const teacher = await firestoreService.getTeacher(teacherId);
    if (!teacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const sheetsService = new GoogleSheetsService(
      teacher.googleAccessToken,
      teacher.googleRefreshToken
    );

    const sheets = await sheetsService.listSheets(spreadsheetId);
    res.json({ sheets });
  } catch (error: any) {
    console.error('Error fetching sheets:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get preview data from a sheet
 */
router.post('/preview/data', async (req, res) => {
  try {
    const { teacherId, spreadsheetId, sheetName } = req.body;

    if (!teacherId || !spreadsheetId || !sheetName) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const teacher = await firestoreService.getTeacher(teacherId);
    if (!teacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const sheetsService = new GoogleSheetsService(
      teacher.googleAccessToken,
      teacher.googleRefreshToken
    );

    const data = await sheetsService.getSheetData(spreadsheetId, sheetName);
    const preview = data.slice(0, 5); // First 5 rows
    const columns = data.length > 0 ? Object.keys(data[0]) : [];

    res.json({ columns, preview, totalRows: data.length });
  } catch (error: any) {
    console.error('Error fetching sheet data:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get Canvas courses for a teacher
 */
router.get('/canvas/courses/:teacherId', async (req, res) => {
  try {
    const teacher = await firestoreService.getTeacher(req.params.teacherId);
    if (!teacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const canvasService = new CanvasService(
      teacher.canvasAccessToken,
      teacher.canvasDomain
    );

    const courses = await canvasService.getUserCourses();
    res.json(courses);
  } catch (error: any) {
    console.error('Error fetching Canvas courses:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get Canvas assignments for a course
 */
router.get('/canvas/courses/:courseId/assignments/:teacherId', async (req, res) => {
  try {
    const teacher = await firestoreService.getTeacher(req.params.teacherId);
    if (!teacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const canvasService = new CanvasService(
      teacher.canvasAccessToken,
      teacher.canvasDomain
    );

    const assignments = await canvasService.getCourseAssignments(req.params.courseId);
    res.json(assignments);
  } catch (error: any) {
    console.error('Error fetching Canvas assignments:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
