/**
 * Firestore Service
 *
 * Provides database operations for:
 * - Teacher accounts
 * - Pathway assignments
 * - Sync logs
 * - Cache for performance
 */

import { Firestore } from '@google-cloud/firestore';
import { config } from '../config';
import {
  Teacher,
  PathwayAssignment,
  SyncLog,
  ServiceResponse,
} from '../types';

export class FirestoreService {
  private db: Firestore;

  constructor() {
    const firestoreConfig: any = {
      projectId: config.get().googleCloudProjectId,
    };

    // Use emulator in development if specified
    if (config.get().firestoreEmulatorHost) {
      process.env.FIRESTORE_EMULATOR_HOST = config.get().firestoreEmulatorHost;
    }

    this.db = new Firestore(firestoreConfig);
  }

  // ========================================================================
  // TEACHER OPERATIONS
  // ========================================================================

  async createTeacher(teacher: Teacher): Promise<ServiceResponse<Teacher>> {
    try {
      await this.db.collection('teachers').doc(teacher.id).set({
        ...teacher,
        createdAt: Firestore.FieldValue.serverTimestamp(),
        lastLoginAt: Firestore.FieldValue.serverTimestamp(),
      });

      return {
        success: true,
        data: teacher,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to create teacher: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  async getTeacher(teacherId: string): Promise<ServiceResponse<Teacher>> {
    try {
      const doc = await this.db.collection('teachers').doc(teacherId).get();

      if (!doc.exists) {
        return {
          success: false,
          error: 'Teacher not found',
          timestamp: new Date(),
        };
      }

      return {
        success: true,
        data: doc.data() as Teacher,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to get teacher: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  async getTeacherByEmail(email: string): Promise<ServiceResponse<Teacher>> {
    try {
      const snapshot = await this.db
        .collection('teachers')
        .where('email', '==', email)
        .limit(1)
        .get();

      if (snapshot.empty) {
        return {
          success: false,
          error: 'Teacher not found',
          timestamp: new Date(),
        };
      }

      return {
        success: true,
        data: snapshot.docs[0].data() as Teacher,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to get teacher by email: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  async updateTeacher(
    teacherId: string,
    updates: Partial<Teacher>
  ): Promise<ServiceResponse<void>> {
    try {
      await this.db.collection('teachers').doc(teacherId).update(updates);

      return {
        success: true,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to update teacher: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  async updateLastLogin(teacherId: string): Promise<void> {
    await this.db.collection('teachers').doc(teacherId).update({
      lastLoginAt: Firestore.FieldValue.serverTimestamp(),
    });
  }

  // ========================================================================
  // PATHWAY ASSIGNMENT OPERATIONS
  // ========================================================================

  async createPathwayAssignment(
    assignment: PathwayAssignment
  ): Promise<ServiceResponse<PathwayAssignment>> {
    try {
      await this.db.collection('pathway-assignments').doc(assignment.id).set({
        ...assignment,
        createdAt: Firestore.FieldValue.serverTimestamp(),
        updatedAt: Firestore.FieldValue.serverTimestamp(),
      });

      return {
        success: true,
        data: assignment,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to create pathway assignment: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  async getPathwayAssignment(
    assignmentId: string
  ): Promise<ServiceResponse<PathwayAssignment>> {
    try {
      const doc = await this.db
        .collection('pathway-assignments')
        .doc(assignmentId)
        .get();

      if (!doc.exists) {
        return {
          success: false,
          error: 'Pathway assignment not found',
          timestamp: new Date(),
        };
      }

      return {
        success: true,
        data: doc.data() as PathwayAssignment,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to get pathway assignment: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  async getStudentPathwayAssignments(
    studentId: string
  ): Promise<ServiceResponse<PathwayAssignment[]>> {
    try {
      const snapshot = await this.db
        .collection('pathway-assignments')
        .where('studentId', '==', studentId)
        .where('status', '==', 'active')
        .get();

      const assignments = snapshot.docs.map((doc) => doc.data() as PathwayAssignment);

      return {
        success: true,
        data: assignments,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to get student pathway assignments: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  async updatePathwayAssignment(
    assignmentId: string,
    updates: Partial<PathwayAssignment>
  ): Promise<ServiceResponse<void>> {
    try {
      await this.db
        .collection('pathway-assignments')
        .doc(assignmentId)
        .update({
          ...updates,
          updatedAt: Firestore.FieldValue.serverTimestamp(),
        });

      return {
        success: true,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to update pathway assignment: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  // ========================================================================
  // SYNC LOG OPERATIONS
  // ========================================================================

  async createSyncLog(log: SyncLog): Promise<ServiceResponse<SyncLog>> {
    try {
      await this.db.collection('sync-logs').doc(log.id).set({
        ...log,
        startedAt: Firestore.FieldValue.serverTimestamp(),
      });

      return {
        success: true,
        data: log,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to create sync log: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  async updateSyncLog(
    logId: string,
    updates: Partial<SyncLog>
  ): Promise<ServiceResponse<void>> {
    try {
      await this.db.collection('sync-logs').doc(logId).update(updates);

      return {
        success: true,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to update sync log: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  async getRecentSyncLogs(limit: number = 20): Promise<ServiceResponse<SyncLog[]>> {
    try {
      const snapshot = await this.db
        .collection('sync-logs')
        .orderBy('startedAt', 'desc')
        .limit(limit)
        .get();

      const logs = snapshot.docs.map((doc) => doc.data() as SyncLog);

      return {
        success: true,
        data: logs,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to get recent sync logs: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  // ========================================================================
  // CACHE OPERATIONS (for performance)
  // ========================================================================

  async cacheStudentProfile(studentId: string, profile: any): Promise<void> {
    await this.db
      .collection('cache-student-profiles')
      .doc(studentId)
      .set({
        ...profile,
        cachedAt: Firestore.FieldValue.serverTimestamp(),
      });
  }

  async getCachedStudentProfile(studentId: string): Promise<any | null> {
    const doc = await this.db
      .collection('cache-student-profiles')
      .doc(studentId)
      .get();

    if (!doc.exists) {
      return null;
    }

    const data = doc.data();
    // Check if cache is still fresh (1 hour)
    const cachedAt = data?.cachedAt?.toDate();
    if (cachedAt && Date.now() - cachedAt.getTime() < 3600000) {
      return data;
    }

    return null;
  }

  async clearCache(collection: string): Promise<void> {
    const snapshot = await this.db.collection(collection).get();
    const batch = this.db.batch();

    snapshot.docs.forEach((doc) => {
      batch.delete(doc.ref);
    });

    await batch.commit();
  }

  // ========================================================================
  // UTILITY METHODS
  // ========================================================================

  async healthCheck(): Promise<boolean> {
    try {
      // Try to read from a test collection
      await this.db.collection('health').doc('check').get();
      return true;
    } catch (error) {
      console.error('Firestore health check failed:', error);
      return false;
    }
  }

  getFirestore(): Firestore {
    return this.db;
  }
}
