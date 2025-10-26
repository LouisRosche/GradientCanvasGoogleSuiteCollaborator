import axios, { AxiosInstance } from 'axios';
import { CanvasStudent, CanvasAssignment, CanvasSubmission } from '../types';

export class CanvasService {
  private api: AxiosInstance;
  private baseUrl: string;

  constructor(accessToken: string, domain: string = 'gradient.instructure.com') {
    this.baseUrl = `https://${domain}/api/v1`;
    this.api = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });
  }

  /**
   * Get all students in a course
   */
  async getCourseStudents(courseId: string): Promise<CanvasStudent[]> {
    try {
      const response = await this.api.get(`/courses/${courseId}/users`, {
        params: {
          enrollment_type: ['student'],
          per_page: 100,
        },
      });

      return response.data;
    } catch (error: any) {
      console.error('Error fetching course students:', error.message);
      throw new Error(`Failed to fetch course students: ${error.message}`);
    }
  }

  /**
   * Get assignment details
   */
  async getAssignment(courseId: string, assignmentId: string): Promise<CanvasAssignment> {
    try {
      const response = await this.api.get(`/courses/${courseId}/assignments/${assignmentId}`);
      return response.data;
    } catch (error: any) {
      console.error('Error fetching assignment:', error.message);
      throw new Error(`Failed to fetch assignment: ${error.message}`);
    }
  }

  /**
   * List all assignments in a course
   */
  async getCourseAssignments(courseId: string): Promise<CanvasAssignment[]> {
    try {
      const response = await this.api.get(`/courses/${courseId}/assignments`, {
        params: {
          per_page: 100,
        },
      });

      return response.data;
    } catch (error: any) {
      console.error('Error fetching course assignments:', error.message);
      throw new Error(`Failed to fetch course assignments: ${error.message}`);
    }
  }

  /**
   * Submit a grade for a student
   */
  async submitGrade(
    courseId: string,
    assignmentId: string,
    studentId: number,
    grade: string | number
  ): Promise<void> {
    try {
      await this.api.put(
        `/courses/${courseId}/assignments/${assignmentId}/submissions/${studentId}`,
        {
          submission: {
            posted_grade: grade,
          },
        }
      );
    } catch (error: any) {
      console.error(`Error submitting grade for student ${studentId}:`, error.message);
      throw new Error(`Failed to submit grade: ${error.message}`);
    }
  }

  /**
   * Bulk update grades for multiple students
   */
  async bulkSubmitGrades(
    courseId: string,
    assignmentId: string,
    grades: Array<{ studentId: number; grade: string | number }>
  ): Promise<{ succeeded: number; failed: number; errors: any[] }> {
    let succeeded = 0;
    let failed = 0;
    const errors: any[] = [];

    for (const { studentId, grade } of grades) {
      try {
        await this.submitGrade(courseId, assignmentId, studentId, grade);
        succeeded++;
      } catch (error: any) {
        failed++;
        errors.push({
          studentId,
          error: error.message,
        });
      }
    }

    return { succeeded, failed, errors };
  }

  /**
   * Get all submissions for an assignment
   */
  async getAssignmentSubmissions(
    courseId: string,
    assignmentId: string
  ): Promise<CanvasSubmission[]> {
    try {
      const response = await this.api.get(
        `/courses/${courseId}/assignments/${assignmentId}/submissions`,
        {
          params: {
            per_page: 100,
          },
        }
      );

      return response.data;
    } catch (error: any) {
      console.error('Error fetching submissions:', error.message);
      throw new Error(`Failed to fetch submissions: ${error.message}`);
    }
  }

  /**
   * Get user's courses
   */
  async getUserCourses(): Promise<any[]> {
    try {
      const response = await this.api.get('/courses', {
        params: {
          enrollment_type: 'teacher',
          enrollment_state: 'active',
          per_page: 100,
        },
      });

      return response.data;
    } catch (error: any) {
      console.error('Error fetching user courses:', error.message);
      throw new Error(`Failed to fetch user courses: ${error.message}`);
    }
  }

  /**
   * Find student by email
   */
  async findStudentByEmail(courseId: string, email: string): Promise<CanvasStudent | null> {
    const students = await this.getCourseStudents(courseId);
    return students.find(s => s.email === email || s.login_id === email) || null;
  }

  /**
   * Find student by SIS ID
   */
  async findStudentBySisId(courseId: string, sisId: string): Promise<CanvasStudent | null> {
    const students = await this.getCourseStudents(courseId);
    return students.find(s => s.sis_user_id === sisId) || null;
  }
}
