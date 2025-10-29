/**
 * Authentication Middleware
 *
 * Protects routes that require authentication
 */

import { Request, Response, NextFunction } from 'express';
import { AppError } from './error-handler';
import { FirestoreService } from '../services/firestore.service';

// Extend Express Request type to include teacher
declare global {
  namespace Express {
    interface Request {
      teacherId?: string;
      teacher?: any;
    }
  }
}

export const requireAuth = (firestoreService: FirestoreService) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // In production, you'd implement proper JWT/session authentication
      // For now, we'll use a simple teacherId header

      const teacherId = req.headers['x-teacher-id'] as string;

      if (!teacherId) {
        throw new AppError(401, 'Authentication required');
      }

      // Verify teacher exists
      const teacherResponse = await firestoreService.getTeacher(teacherId);

      if (!teacherResponse.success || !teacherResponse.data) {
        throw new AppError(401, 'Invalid teacher credentials');
      }

      // Attach teacher to request
      req.teacherId = teacherId;
      req.teacher = teacherResponse.data;

      next();
    } catch (error) {
      next(error);
    }
  };
};

export const optionalAuth = (firestoreService: FirestoreService) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const teacherId = req.headers['x-teacher-id'] as string;

      if (teacherId) {
        const teacherResponse = await firestoreService.getTeacher(teacherId);

        if (teacherResponse.success && teacherResponse.data) {
          req.teacherId = teacherId;
          req.teacher = teacherResponse.data;
        }
      }

      next();
    } catch (error) {
      // Fail silently for optional auth
      next();
    }
  };
};
