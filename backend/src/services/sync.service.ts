import { v4 as uuidv4 } from 'uuid';
import { GoogleSheetsService } from './google-sheets.service';
import { CanvasService } from './canvas.service';
import { FirestoreService } from './firestore.service';
import { SyncConfig, SyncLog, SyncError } from '../types';

export class SyncService {
  private firestoreService: FirestoreService;

  constructor() {
    this.firestoreService = new FirestoreService();
  }

  /**
   * Run sync for a specific configuration
   */
  async runSync(configId: string): Promise<SyncLog> {
    const config = await this.firestoreService.getSyncConfig(configId);
    if (!config) {
      throw new Error(`Sync config ${configId} not found`);
    }

    if (!config.enabled) {
      throw new Error(`Sync config ${configId} is disabled`);
    }

    const teacher = await this.firestoreService.getTeacher(config.teacherId);
    if (!teacher) {
      throw new Error(`Teacher ${config.teacherId} not found`);
    }

    // Initialize sync log
    const syncLog: SyncLog = {
      id: uuidv4(),
      configId: config.id,
      startedAt: new Date(),
      status: 'running',
      recordsProcessed: 0,
      recordsSucceeded: 0,
      recordsFailed: 0,
      errors: [],
    };

    await this.firestoreService.createSyncLog(syncLog);

    try {
      // Initialize services
      const sheetsService = new GoogleSheetsService(
        teacher.googleAccessToken,
        teacher.googleRefreshToken
      );
      const canvasService = new CanvasService(
        teacher.canvasAccessToken,
        teacher.canvasDomain
      );

      // Fetch sheet data
      console.log(`Fetching data from sheet ${config.sheetId}/${config.sheetName}`);
      const sheetData = await sheetsService.getSheetData(config.sheetId, config.sheetName);

      if (sheetData.length === 0) {
        console.log('No data found in sheet');
        syncLog.status = 'success';
        syncLog.completedAt = new Date();
        await this.firestoreService.updateSyncLog(syncLog.id, syncLog);
        return syncLog;
      }

      console.log(`Processing ${sheetData.length} rows`);

      // Get course students for lookup
      const students = await canvasService.getCourseStudents(config.canvasCourseId);
      const studentMap = new Map(students.map(s => [s.email || s.login_id, s]));

      // Process each row
      for (const row of sheetData) {
        syncLog.recordsProcessed++;

        const studentIdentifier = row[config.studentIdentifierColumn];
        const grade = row[config.gradeColumn];

        if (!studentIdentifier || grade === undefined || grade === '') {
          continue; // Skip rows without student identifier or grade
        }

        try {
          // Find student in Canvas
          const student = studentMap.get(studentIdentifier);
          if (!student) {
            throw new Error(`Student not found: ${studentIdentifier}`);
          }

          // Submit grade to Canvas
          await canvasService.submitGrade(
            config.canvasCourseId,
            config.canvasAssignmentId,
            student.id,
            grade
          );

          syncLog.recordsSucceeded++;
          console.log(`✓ Synced grade for ${studentIdentifier}: ${grade}`);
        } catch (error: any) {
          syncLog.recordsFailed++;
          const syncError: SyncError = {
            studentIdentifier,
            error: error.message,
            timestamp: new Date(),
          };
          syncLog.errors.push(syncError);
          console.error(`✗ Failed to sync grade for ${studentIdentifier}:`, error.message);
        }
      }

      // Finalize sync log
      syncLog.status = syncLog.recordsFailed > 0 ? 'partial' : 'success';
      syncLog.completedAt = new Date();

      // Update last synced timestamp on config
      await this.firestoreService.updateSyncConfig(config.id, {
        lastSyncedAt: new Date(),
      });

      console.log(`Sync completed: ${syncLog.recordsSucceeded} succeeded, ${syncLog.recordsFailed} failed`);
    } catch (error: any) {
      console.error('Sync failed:', error);
      syncLog.status = 'failed';
      syncLog.completedAt = new Date();
      syncLog.errors.push({
        studentIdentifier: 'SYSTEM',
        error: error.message,
        timestamp: new Date(),
      });
    }

    await this.firestoreService.updateSyncLog(syncLog.id, syncLog);
    return syncLog;
  }

  /**
   * Run all active syncs
   */
  async runAllSyncs(): Promise<SyncLog[]> {
    const configs = await this.firestoreService.getActiveSyncConfigs();
    console.log(`Running ${configs.length} active syncs`);

    const results: SyncLog[] = [];
    for (const config of configs) {
      try {
        const log = await this.runSync(config.id);
        results.push(log);
      } catch (error: any) {
        console.error(`Failed to run sync for config ${config.id}:`, error.message);
      }
    }

    return results;
  }

  /**
   * Test sync configuration without actually submitting grades
   */
  async testSync(configId: string): Promise<{ valid: boolean; message: string; previewData?: any[] }> {
    const config = await this.firestoreService.getSyncConfig(configId);
    if (!config) {
      return { valid: false, message: 'Sync config not found' };
    }

    const teacher = await this.firestoreService.getTeacher(config.teacherId);
    if (!teacher) {
      return { valid: false, message: 'Teacher not found' };
    }

    try {
      // Initialize services
      const sheetsService = new GoogleSheetsService(
        teacher.googleAccessToken,
        teacher.googleRefreshToken
      );
      const canvasService = new CanvasService(
        teacher.canvasAccessToken,
        teacher.canvasDomain
      );

      // Test sheet access
      const sheetData = await sheetsService.getSheetData(config.sheetId, config.sheetName);
      if (sheetData.length === 0) {
        return { valid: true, message: 'Sheet is accessible but contains no data', previewData: [] };
      }

      // Test Canvas access
      const assignment = await canvasService.getAssignment(
        config.canvasCourseId,
        config.canvasAssignmentId
      );

      // Preview first 5 rows
      const preview = sheetData.slice(0, 5).map(row => ({
        studentIdentifier: row[config.studentIdentifierColumn],
        grade: row[config.gradeColumn],
      }));

      return {
        valid: true,
        message: `Configuration is valid. Found ${sheetData.length} rows. Assignment: ${assignment.name}`,
        previewData: preview,
      };
    } catch (error: any) {
      return {
        valid: false,
        message: `Configuration test failed: ${error.message}`,
      };
    }
  }
}
