/**
 * Progress Sync Service
 *
 * Syncs student progress between Canvas and Google Sheets:
 * - Fetches submissions from Canvas
 * - Updates progress tracking sheet
 * - Triggers next module unlocking
 * - Identifies students needing intervention
 */

import { v4 as uuidv4 } from 'uuid';
import { GoogleSheetsBackendService } from './google-sheets-backend.service';
import { CanvasOrchestratorService } from './canvas-orchestrator.service';
import { FirestoreService } from './firestore.service';
import { ProgressRecord, ProgressStatus, ServiceResponse } from '../types';

export class ProgressSyncService {
  constructor(
    private sheetsService: GoogleSheetsBackendService,
    private firestoreService: FirestoreService,
    private progressTrackingSheetId: string
  ) {}

  /**
   * Sync progress for a specific student and pathway
   */
  async syncStudentProgress(
    studentId: string,
    pathwayId: string,
    canvasService: CanvasOrchestratorService,
    courseId: string
  ): Promise<ServiceResponse<{ recordsUpdated: number }>> {
    try {
      let recordsUpdated = 0;

      // Get all progress records for this student/pathway
      const progressRecords = await this.sheetsService.getStudentProgress(
        this.progressTrackingSheetId,
        studentId,
        pathwayId
      );

      // For each record, check Canvas for submission status
      for (const record of progressRecords) {
        // This assumes we've stored Canvas assignment IDs somewhere
        // In production, you'd need a mapping between activity IDs and Canvas assignment IDs
        // For now, we'll skip the actual Canvas sync but show the structure

        const updated = await this.updateProgressFromCanvas(
          record,
          canvasService,
          courseId,
          studentId
        );

        if (updated) {
          recordsUpdated++;
        }
      }

      return {
        success: true,
        data: { recordsUpdated },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to sync progress: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Update a single progress record from Canvas submission
   */
  private async updateProgressFromCanvas(
    record: ProgressRecord,
    canvasService: CanvasOrchestratorService,
    courseId: string,
    studentId: string
  ): Promise<boolean> {
    try {
      // In production, you'd need to map activity IDs to Canvas assignment IDs
      // This is a placeholder showing the structure

      // const submissionResponse = await canvasService.getStudentSubmission(
      //   courseId,
      //   canvasAssignmentId,
      //   studentId
      // );

      // if (!submissionResponse.success || !submissionResponse.data) {
      //   return false;
      // }

      // const submission = submissionResponse.data;

      // Update the record based on Canvas data
      const updates: Partial<ProgressRecord> = {
        // status: submission.workflow_state === 'graded' ? 'completed' : 'in_progress',
        // score: submission.score,
        // completionDate: submission.graded_at ? new Date(submission.graded_at) : undefined,
        updatedAt: new Date(),
      };

      await this.sheetsService.upsertProgressRecord(
        this.progressTrackingSheetId,
        {
          ...record,
          ...updates,
        }
      );

      return true;
    } catch (error) {
      console.error('Error updating progress from Canvas:', error);
      return false;
    }
  }

  /**
   * Create or update a progress record
   */
  async recordProgress(
    studentId: string,
    pathwayId: string,
    moduleId: string,
    activityId: string,
    status: ProgressStatus,
    score?: number,
    timeSpentMinutes?: number
  ): Promise<ServiceResponse<ProgressRecord>> {
    try {
      // Check if record exists
      const existingRecords = await this.sheetsService.getStudentProgress(
        this.progressTrackingSheetId,
        studentId,
        pathwayId
      );

      const existingRecord = existingRecords.find(
        (r) => r.moduleId === moduleId && r.activityId === activityId
      );

      const record: ProgressRecord = {
        id: existingRecord?.id || uuidv4(),
        studentId,
        pathwayId,
        moduleId,
        activityId,
        status,
        startDate: existingRecord?.startDate || new Date(),
        completionDate: status === 'completed' ? new Date() : undefined,
        score,
        attempts: (existingRecord?.attempts || 0) + 1,
        timeSpentMinutes: timeSpentMinutes || 0,
        createdAt: existingRecord?.createdAt || new Date(),
        updatedAt: new Date(),
      };

      await this.sheetsService.upsertProgressRecord(
        this.progressTrackingSheetId,
        record
      );

      return {
        success: true,
        data: record,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to record progress: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Check if student should advance to next module
   */
  async shouldUnlockNextModule(
    studentId: string,
    pathwayId: string,
    currentModuleId: string
  ): Promise<{ shouldUnlock: boolean; reason: string }> {
    try {
      const progressRecords = await this.sheetsService.getStudentProgress(
        this.progressTrackingSheetId,
        studentId,
        pathwayId
      );

      // Get all records for current module
      const moduleRecords = progressRecords.filter(
        (r) => r.moduleId === currentModuleId
      );

      if (moduleRecords.length === 0) {
        return {
          shouldUnlock: false,
          reason: 'No activities started in current module',
        };
      }

      // Check if all activities are completed
      const allCompleted = moduleRecords.every((r) => r.status === 'completed');

      if (!allCompleted) {
        return {
          shouldUnlock: false,
          reason: 'Not all activities completed in current module',
        };
      }

      // Check average score (must be above 70%)
      const scoresWithValues = moduleRecords.filter((r) => r.score !== undefined);
      if (scoresWithValues.length > 0) {
        const avgScore =
          scoresWithValues.reduce((sum, r) => sum + r.score!, 0) /
          scoresWithValues.length;

        if (avgScore < 70) {
          return {
            shouldUnlock: false,
            reason: `Average score ${avgScore.toFixed(1)}% is below 70% threshold`,
          };
        }
      }

      return {
        shouldUnlock: true,
        reason: 'All criteria met for module completion',
      };
    } catch (error) {
      return {
        shouldUnlock: false,
        reason: 'Error checking unlock criteria',
      };
    }
  }

  /**
   * Get overall progress percentage for a student in a pathway
   */
  async calculateOverallProgress(
    studentId: string,
    pathwayId: string,
    totalActivities: number
  ): Promise<number> {
    try {
      const progressRecords = await this.sheetsService.getStudentProgress(
        this.progressTrackingSheetId,
        studentId,
        pathwayId
      );

      const completedCount = progressRecords.filter(
        (r) => r.status === 'completed'
      ).length;

      return totalActivities > 0 ? (completedCount / totalActivities) * 100 : 0;
    } catch (error) {
      return 0;
    }
  }

  /**
   * Sync all active pathway assignments (scheduled job)
   */
  async syncAllActiveAssignments(): Promise<
    ServiceResponse<{ syncedCount: number; errors: string[] }>
  > {
    try {
      // In production, this would:
      // 1. Get all active pathway assignments from Firestore
      // 2. For each assignment, sync progress from Canvas
      // 3. Update Google Sheets
      // 4. Check for module unlocking
      // 5. Generate alerts for students needing intervention

      // Placeholder implementation
      return {
        success: true,
        data: {
          syncedCount: 0,
          errors: [],
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to sync all assignments: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }
}
