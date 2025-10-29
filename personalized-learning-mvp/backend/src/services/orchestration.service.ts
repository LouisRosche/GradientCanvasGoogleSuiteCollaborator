/**
 * Orchestration Service
 *
 * High-level service that coordinates the entire personalized learning flow:
 * 1. Match students to pathways
 * 2. Generate personalized assignments
 * 3. Deliver to Canvas
 * 4. Track progress
 * 5. Unlock next modules
 * 6. Provide analytics and interventions
 */

import { v4 as uuidv4 } from 'uuid';
import { GoogleSheetsBackendService } from './google-sheets-backend.service';
import { StudentProfileService } from './student-profile.service';
import { PathwayService } from './pathway.service';
import { AssignmentGeneratorService } from './assignment-generator.service';
import { CanvasOrchestratorService } from './canvas-orchestrator.service';
import { ProgressSyncService } from './progress-sync.service';
import { AnalyticsService } from './analytics.service';
import { FirestoreService } from './firestore.service';
import {
  ServiceResponse,
  PathwayAssignment,
  GeneratedAssignment,
  AssignPathwayRequest,
} from '../types';

export class OrchestrationService {
  constructor(
    private sheetsService: GoogleSheetsBackendService,
    private profileService: StudentProfileService,
    private pathwayService: PathwayService,
    private assignmentGenerator: AssignmentGeneratorService,
    private progressSync: ProgressSyncService,
    private analyticsService: AnalyticsService,
    private firestoreService: FirestoreService,
    private pathwayTemplatesSheetId: string,
    private progressTrackingSheetId: string
  ) {}

  /**
   * Complete flow: Assign pathway to student and deliver first module
   */
  async assignPathwayToStudent(
    request: AssignPathwayRequest,
    canvasService: CanvasOrchestratorService,
    courseId: string
  ): Promise<
    ServiceResponse<{
      assignmentId: string;
      pathwayAssignment: PathwayAssignment;
      canvasModuleId?: number;
      message: string;
    }>
  > {
    try {
      const { studentId, pathwayId, startDate, customizations } = request;

      // 1. Get pathway details
      const pathwayResponse = await this.pathwayService.getPathway(pathwayId);
      if (!pathwayResponse.success || !pathwayResponse.data) {
        return {
          success: false,
          error: 'Pathway not found',
          timestamp: new Date(),
        };
      }

      const pathway = pathwayResponse.data;

      // 2. Check prerequisites
      const prereqCheck = await this.pathwayService.checkPrerequisites(
        studentId,
        pathwayId
      );

      if (!prereqCheck.success || !prereqCheck.data?.meets) {
        return {
          success: false,
          error: `Prerequisites not met: ${prereqCheck.data?.missing.join(', ')}`,
          timestamp: new Date(),
        };
      }

      // 3. Create pathway assignment in Firestore
      const pathwayAssignment: PathwayAssignment = {
        id: uuidv4(),
        studentId,
        pathwayId,
        teacherId: '', // Should be passed in request
        courseId,
        startDate: startDate || new Date(),
        expectedEndDate: this.calculateExpectedEndDate(
          pathway.estimatedDurationWeeks
        ),
        status: 'active',
        currentModuleId: pathway.modules[0].moduleId,
        completedModules: [],
        customizations: customizations || {},
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const assignmentResult = await this.firestoreService.createPathwayAssignment(
        pathwayAssignment
      );

      if (!assignmentResult.success) {
        return {
          success: false,
          error: 'Failed to create pathway assignment',
          timestamp: new Date(),
        };
      }

      // 4. Update student profile with current pathway
      await this.profileService.updateProfile(studentId, {
        currentPathwayId: pathwayId,
      });

      // 5. Generate and deliver first module
      const firstModule = pathway.modules[0];
      const deliveryResult = await this.deliverModuleToStudent(
        studentId,
        pathwayId,
        firstModule.moduleId,
        canvasService,
        courseId
      );

      if (!deliveryResult.success) {
        return {
          success: false,
          error: `Pathway assigned but failed to deliver first module: ${deliveryResult.error}`,
          timestamp: new Date(),
        };
      }

      return {
        success: true,
        data: {
          assignmentId: pathwayAssignment.id,
          pathwayAssignment,
          canvasModuleId: deliveryResult.data?.moduleId,
          message: `Successfully assigned pathway "${pathway.name}" and delivered first module to Canvas`,
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to assign pathway: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Generate and deliver a module to Canvas for a student
   */
  async deliverModuleToStudent(
    studentId: string,
    pathwayId: string,
    moduleId: string,
    canvasService: CanvasOrchestratorService,
    courseId: string
  ): Promise<
    ServiceResponse<{ moduleId: number; assignmentIds: number[]; assignments: GeneratedAssignment[] }>
  > {
    try {
      // 1. Get pathway and module
      const pathwayResponse = await this.pathwayService.getPathway(pathwayId);
      if (!pathwayResponse.success || !pathwayResponse.data) {
        return {
          success: false,
          error: 'Pathway not found',
          timestamp: new Date(),
        };
      }

      const pathway = pathwayResponse.data;
      const module = pathway.modules.find((m) => m.moduleId === moduleId);

      if (!module) {
        return {
          success: false,
          error: 'Module not found in pathway',
          timestamp: new Date(),
        };
      }

      // 2. Generate personalized assignments for all activities
      const generatedAssignments: GeneratedAssignment[] = [];

      for (let i = 0; i < module.activities.length; i++) {
        const activity = module.activities[i];
        const dueInDays = (i + 1) * 3; // Stagger due dates

        const assignmentResponse = await this.assignmentGenerator.generateAssignment(
          {
            studentId,
            activityId: activity.id,
            dueInDays,
            deliverToCanvas: false,
          },
          activity,
          pathwayId,
          moduleId
        );

        if (assignmentResponse.success && assignmentResponse.data) {
          generatedAssignments.push(assignmentResponse.data);
        }
      }

      // 3. Deliver to Canvas
      const position = pathway.modules.findIndex((m) => m.moduleId === moduleId) + 1;

      const deliveryResponse = await canvasService.deliverModule(
        courseId,
        module,
        generatedAssignments,
        position
      );

      if (!deliveryResponse.success || !deliveryResponse.data) {
        return {
          success: false,
          error: 'Failed to deliver module to Canvas',
          timestamp: new Date(),
        };
      }

      // 4. Initialize progress records
      for (const activity of module.activities) {
        await this.progressSync.recordProgress(
          studentId,
          pathwayId,
          moduleId,
          activity.id,
          'not_started'
        );
      }

      return {
        success: true,
        data: {
          ...deliveryResponse.data,
          assignments: generatedAssignments,
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to deliver module: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Check progress and unlock next module if criteria met
   */
  async checkAndUnlockNextModule(
    studentId: string,
    pathwayId: string,
    currentModuleId: string,
    canvasService: CanvasOrchestratorService,
    courseId: string
  ): Promise<
    ServiceResponse<{
      unlocked: boolean;
      nextModuleId?: string;
      reason: string;
    }>
  > {
    try {
      // 1. Check if student should advance
      const unlockCheck = await this.progressSync.shouldUnlockNextModule(
        studentId,
        pathwayId,
        currentModuleId
      );

      if (!unlockCheck.shouldUnlock) {
        return {
          success: true,
          data: {
            unlocked: false,
            reason: unlockCheck.reason,
          },
          timestamp: new Date(),
        };
      }

      // 2. Get next module
      const pathwayResponse = await this.pathwayService.getPathway(pathwayId);
      if (!pathwayResponse.success || !pathwayResponse.data) {
        return {
          success: false,
          error: 'Pathway not found',
          timestamp: new Date(),
        };
      }

      const pathway = pathwayResponse.data;
      const currentIndex = pathway.modules.findIndex(
        (m) => m.moduleId === currentModuleId
      );

      if (currentIndex === -1 || currentIndex === pathway.modules.length - 1) {
        return {
          success: true,
          data: {
            unlocked: false,
            reason: 'No more modules in pathway',
          },
          timestamp: new Date(),
        };
      }

      const nextModule = pathway.modules[currentIndex + 1];

      // 3. Check for branch points
      const currentModule = pathway.modules[currentIndex];
      let nextModuleId = nextModule.moduleId;

      if (currentModule.branchPoint) {
        const branchResult = await this.pathwayService.resolveBranchPoint(
          pathwayId,
          currentModuleId,
          studentId
        );

        if (branchResult.success && branchResult.data) {
          nextModuleId = branchResult.data;
        }
      }

      // 4. Deliver next module
      const deliveryResult = await this.deliverModuleToStudent(
        studentId,
        pathwayId,
        nextModuleId,
        canvasService,
        courseId
      );

      if (!deliveryResult.success) {
        return {
          success: false,
          error: 'Failed to deliver next module',
          timestamp: new Date(),
        };
      }

      // 5. Update pathway assignment
      const assignmentResponse = await this.firestoreService.getStudentPathwayAssignments(
        studentId
      );

      if (assignmentResponse.success && assignmentResponse.data && assignmentResponse.data.length > 0) {
        const assignment = assignmentResponse.data[0];
        await this.firestoreService.updatePathwayAssignment(assignment.id, {
          currentModuleId: nextModuleId,
          completedModules: [...assignment.completedModules, currentModuleId],
        });
      }

      return {
        success: true,
        data: {
          unlocked: true,
          nextModuleId,
          reason: 'Module unlocked successfully',
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to check and unlock next module: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Get student's personalized dashboard data
   */
  async getStudentDashboard(
    studentId: string
  ): Promise<
    ServiceResponse<{
      profile: any;
      currentPathway: any;
      progress: number;
      analytics: any;
      nextMilestone: string;
      recommendations: string[];
    }>
  > {
    try {
      // Get profile
      const profileResponse = await this.profileService.getProfile(studentId);
      if (!profileResponse.success) {
        return {
          success: false,
          error: 'Profile not found',
          timestamp: new Date(),
        };
      }

      const profile = profileResponse.data!;

      // Get current pathway
      let currentPathway = null;
      if (profile.currentPathwayId) {
        const pathwayResponse = await this.pathwayService.getPathway(
          profile.currentPathwayId
        );
        if (pathwayResponse.success) {
          currentPathway = pathwayResponse.data;
        }
      }

      // Get analytics
      const analyticsResponse = await this.analyticsService.getStudentAnalytics(
        studentId
      );
      const analytics = analyticsResponse.success ? analyticsResponse.data : null;

      // Get intervention recommendations
      const interventionResponse = await this.analyticsService.getInterventionRecommendations(
        studentId
      );
      const recommendations = interventionResponse.success
        ? interventionResponse.data?.recommendations || []
        : [];

      return {
        success: true,
        data: {
          profile,
          currentPathway,
          progress: profile.progressPercentage,
          analytics,
          nextMilestone: profile.nextMilestone || 'Complete next activity',
          recommendations,
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to get student dashboard: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Recommend pathways for a student
   */
  async recommendPathways(
    studentId: string,
    limit: number = 3
  ): Promise<ServiceResponse<any[]>> {
    return this.pathwayService.getPathwayRecommendations(studentId, limit);
  }

  /**
   * Calculate expected end date based on duration
   */
  private calculateExpectedEndDate(durationWeeks: number): Date {
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + durationWeeks * 7);
    return endDate;
  }
}
