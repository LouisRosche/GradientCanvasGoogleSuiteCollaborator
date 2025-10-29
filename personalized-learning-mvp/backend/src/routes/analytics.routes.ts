/**
 * Analytics Routes
 *
 * /api/analytics/*
 */

import { Router } from 'express';
import { AnalyticsService } from '../services/analytics.service';
import { asyncHandler } from '../middleware/error-handler';
import { validateParams, validateBody } from '../middleware/validation';
import { requireAuth } from '../middleware/auth';
import { FirestoreService } from '../services/firestore.service';

export function createAnalyticsRoutes(
  analyticsService: AnalyticsService,
  firestoreService: FirestoreService
): Router {
  const router = Router();

  // Protect all analytics routes
  router.use(requireAuth(firestoreService));

  /**
   * GET /api/analytics/student/:studentId
   * Get comprehensive analytics for a student
   */
  router.get(
    '/student/:studentId',
    validateParams(['studentId']),
    asyncHandler(async (req, res) => {
      const { studentId } = req.params;
      const pathwayId = req.query.pathwayId as string | undefined;

      const result = await analyticsService.getStudentAnalytics(
        studentId,
        pathwayId
      );

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json(result);
    })
  );

  /**
   * POST /api/analytics/cohort
   * Get cohort-level analytics
   */
  router.post(
    '/cohort',
    validateBody(['studentIds']),
    asyncHandler(async (req, res) => {
      const { studentIds } = req.body;

      if (!Array.isArray(studentIds)) {
        return res.status(400).json({
          success: false,
          error: 'studentIds must be an array',
        });
      }

      const result = await analyticsService.getCohortAnalytics(studentIds);

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json(result);
    })
  );

  /**
   * GET /api/analytics/interventions/:studentId
   * Get intervention recommendations for a student
   */
  router.get(
    '/interventions/:studentId',
    validateParams(['studentId']),
    asyncHandler(async (req, res) => {
      const { studentId } = req.params;

      const result = await analyticsService.getInterventionRecommendations(
        studentId
      );

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json(result);
    })
  );

  return router;
}
