/**
 * Canvas Orchestrator Service
 *
 * Delivers personalized learning experiences to Canvas LMS:
 * - Creates modules for pathways
 * - Publishes assignments
 * - Tracks student progress
 * - Manages module unlocking
 * - Syncs completion data back to Google Sheets
 */

import axios, { AxiosInstance } from 'axios';
import {
  GeneratedAssignment,
  CanvasModule,
  CanvasAssignment,
  CanvasModuleItem,
  CanvasSubmission,
  Module,
  ServiceResponse,
} from '../types';

export class CanvasOrchestratorService {
  private client: AxiosInstance;

  constructor(
    private canvasAccessToken: string,
    private canvasDomain: string = 'gradient.instructure.com'
  ) {
    this.client = axios.create({
      baseURL: `https://${this.canvasDomain}/api/v1`,
      headers: {
        Authorization: `Bearer ${this.canvasAccessToken}`,
      },
    });
  }

  /**
   * Create a Canvas module for a learning pathway module
   */
  async createModule(
    courseId: string,
    module: Module,
    position: number,
    unlockDate?: Date
  ): Promise<ServiceResponse<CanvasModule>> {
    try {
      const moduleData: Partial<CanvasModule> = {
        name: module.title,
        position,
        require_sequential_progress: true,
        published: true,
      };

      if (unlockDate) {
        moduleData.unlock_at = unlockDate.toISOString();
      }

      const response = await this.client.post(`/courses/${courseId}/modules`, {
        module: moduleData,
      });

      return {
        success: true,
        data: response.data,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to create module: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Create a Canvas assignment from generated assignment
   */
  async createAssignment(
    courseId: string,
    assignment: GeneratedAssignment
  ): Promise<ServiceResponse<CanvasAssignment>> {
    try {
      const assignmentData: Partial<CanvasAssignment> = {
        name: assignment.title,
        description: assignment.description + '\n\n' + this.formatInstructions(assignment),
        points_possible: assignment.pointsPossible,
        grading_type: 'points',
        submission_types: assignment.submissionTypes,
        due_at: assignment.dueDate.toISOString(),
        published: true,
      };

      const response = await this.client.post(`/courses/${courseId}/assignments`, {
        assignment: assignmentData,
      });

      const createdAssignment = response.data;

      // If rubric exists, create it
      if (assignment.rubric) {
        await this.attachRubric(courseId, createdAssignment.id, assignment.rubric);
      }

      return {
        success: true,
        data: createdAssignment,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to create assignment: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Add assignment to a module
   */
  async addAssignmentToModule(
    courseId: string,
    canvasModuleId: number,
    assignmentId: number,
    position: number
  ): Promise<ServiceResponse<CanvasModuleItem>> {
    try {
      const itemData: Partial<CanvasModuleItem> = {
        type: 'Assignment',
        content_id: assignmentId,
        position,
        completion_requirement: {
          type: 'must_submit',
        },
      };

      const response = await this.client.post(
        `/courses/${courseId}/modules/${canvasModuleId}/items`,
        {
          module_item: itemData,
        }
      );

      return {
        success: true,
        data: response.data,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to add assignment to module: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Attach a rubric to an assignment
   */
  private async attachRubric(
    courseId: string,
    assignmentId: number,
    rubric: any
  ): Promise<void> {
    try {
      const rubricData = {
        rubric: rubric.criteria.map((criterion: any, index: number) => ({
          description: criterion.description,
          points: criterion.points,
          id: `criterion_${index}`,
          ratings: criterion.levels.map((level: any, levelIndex: number) => ({
            description: level.description,
            points: level.points,
            id: `rating_${levelIndex}`,
          })),
        })),
        rubric_association: {
          association_type: 'Assignment',
          association_id: assignmentId,
          use_for_grading: true,
          purpose: 'grading',
        },
      };

      await this.client.post(`/courses/${courseId}/rubrics`, rubricData);
    } catch (error: any) {
      console.error('Failed to attach rubric:', error.message);
      // Don't throw - rubric is optional
    }
  }

  /**
   * Get student submissions for an assignment
   */
  async getSubmissions(
    courseId: string,
    assignmentId: number
  ): Promise<ServiceResponse<CanvasSubmission[]>> {
    try {
      const response = await this.client.get(
        `/courses/${courseId}/assignments/${assignmentId}/submissions`
      );

      return {
        success: true,
        data: response.data,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to get submissions: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Get a specific student's submission
   */
  async getStudentSubmission(
    courseId: string,
    assignmentId: number,
    studentId: string
  ): Promise<ServiceResponse<CanvasSubmission>> {
    try {
      const response = await this.client.get(
        `/courses/${courseId}/assignments/${assignmentId}/submissions/${studentId}`
      );

      return {
        success: true,
        data: response.data,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to get student submission: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Check module completion for a student
   */
  async getModuleProgress(
    courseId: string,
    moduleId: number,
    studentId: string
  ): Promise<ServiceResponse<any>> {
    try {
      const response = await this.client.get(
        `/courses/${courseId}/modules/${moduleId}`,
        {
          params: {
            student_id: studentId,
            include: ['items', 'content_details'],
          },
        }
      );

      return {
        success: true,
        data: response.data,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to get module progress: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Unlock next module for a student
   */
  async unlockModule(
    courseId: string,
    moduleId: number
  ): Promise<ServiceResponse<void>> {
    try {
      await this.client.put(`/courses/${courseId}/modules/${moduleId}`, {
        module: {
          published: true,
          unlock_at: new Date().toISOString(),
        },
      });

      return {
        success: true,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to unlock module: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Deliver a complete pathway module to Canvas
   * Creates module, assignments, and links them together
   */
  async deliverModule(
    courseId: string,
    module: Module,
    assignments: GeneratedAssignment[],
    position: number
  ): Promise<ServiceResponse<{ moduleId: number; assignmentIds: number[] }>> {
    try {
      // 1. Create the Canvas module
      const moduleResponse = await this.createModule(courseId, module, position);

      if (!moduleResponse.success || !moduleResponse.data) {
        return {
          success: false,
          error: 'Failed to create module',
          timestamp: new Date(),
        };
      }

      const canvasModuleId = moduleResponse.data.id!;
      const assignmentIds: number[] = [];

      // 2. Create and add each assignment
      for (let i = 0; i < assignments.length; i++) {
        const assignment = assignments[i];

        const assignmentResponse = await this.createAssignment(courseId, assignment);

        if (assignmentResponse.success && assignmentResponse.data) {
          const assignmentId = assignmentResponse.data.id!;
          assignmentIds.push(assignmentId);

          // Add to module
          await this.addAssignmentToModule(courseId, canvasModuleId, assignmentId, i + 1);
        }

        // Small delay to avoid rate limiting
        await this.delay(500);
      }

      return {
        success: true,
        data: {
          moduleId: canvasModuleId,
          assignmentIds,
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
   * Format instructions and resources for Canvas HTML
   */
  private formatInstructions(assignment: GeneratedAssignment): string {
    let html = `<h3>Instructions</h3>`;
    html += `<p>${assignment.instructions.replace(/\n/g, '<br>')}</p>`;

    if (assignment.resources && assignment.resources.length > 0) {
      html += `<h3>Resources</h3>`;
      html += `<ul>`;

      for (const resource of assignment.resources) {
        if (resource.url) {
          html += `<li><a href="${resource.url}" target="_blank">${resource.title}</a> - ${resource.description}</li>`;
        } else {
          html += `<li><strong>${resource.title}</strong> - ${resource.description}</li>`;
        }
      }

      html += `</ul>`;
    }

    return html;
  }

  /**
   * Utility delay function
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get all modules for a course
   */
  async getCourseModules(courseId: string): Promise<ServiceResponse<CanvasModule[]>> {
    try {
      const response = await this.client.get(`/courses/${courseId}/modules`);

      return {
        success: true,
        data: response.data,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to get course modules: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Get enrolled students in a course
   */
  async getCourseStudents(courseId: string): Promise<ServiceResponse<any[]>> {
    try {
      const response = await this.client.get(`/courses/${courseId}/users`, {
        params: {
          enrollment_type: ['student'],
        },
      });

      return {
        success: true,
        data: response.data,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to get course students: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }
}
