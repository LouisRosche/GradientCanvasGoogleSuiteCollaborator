/**
 * Orchestration Routes
 *
 * /api/orchestrate/*
 *
 * High-level operations that coordinate multiple services
 */

import { Router } from 'express';
import { OrchestrationService } from '../services/orchestration.service';
import { CanvasOrchestratorService } from '../services/canvas-orchestrator.service';
import { asyncHandler, AppError } from '../middleware/error-handler';
import { validateBody, validateParams, validatePathwayAssignment } from '../middleware/validation';
import { requireAuth } from '../middleware/auth';
import { FirestoreService } from '../services/firestore.service';

export function createOrchestrationRoutes(
  orchestrationService: OrchestrationService,
  firestoreService: FirestoreService
): Router {
  const router = Router();

  // Protect all orchestration routes
  router.use(requireAuth(firestoreService));

  /**
   * POST /api/orchestrate/assign-pathway
   * Assign a pathway to a student and deliver first module
   */
  router.post(
    '/assign-pathway',
    validateBody(['studentId', 'pathwayId', 'courseId']),
    asyncHandler(async (req, res) => {
      const errors = validatePathwayAssignment(req.body);

      if (errors.length > 0) {
        throw new AppError(400, `Validation errors: ${errors.join(', ')}`);
      }

      const { courseId, ...assignmentRequest } = req.body;

      // Get teacher's Canvas credentials
      if (!req.teacher || !req.teacher.canvasAccessToken) {
        throw new AppError(400, 'Canvas credentials not found. Please set up Canvas integration.');
      }

      const canvasService = new CanvasOrchestratorService(
        req.teacher.canvasAccessToken,
        req.teacher.canvasDomain
      );

      const result = await orchestrationService.assignPathwayToStudent(
        assignmentRequest,
        canvasService,
        courseId
      );

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.status(201).json(result);
    })
  );

  /**
   * POST /api/orchestrate/deliver-module
   * Deliver a specific module to a student
   */
  router.post(
    '/deliver-module',
    validateBody(['studentId', 'pathwayId', 'moduleId', 'courseId']),
    asyncHandler(async (req, res) => {
      const { studentId, pathwayId, moduleId, courseId } = req.body;

      if (!req.teacher || !req.teacher.canvasAccessToken) {
        throw new AppError(400, 'Canvas credentials not found');
      }

      const canvasService = new CanvasOrchestratorService(
        req.teacher.canvasAccessToken,
        req.teacher.canvasDomain
      );

      const result = await orchestrationService.deliverModuleToStudent(
        studentId,
        pathwayId,
        moduleId,
        canvasService,
        courseId
      );

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.status(201).json(result);
    })
  );

  /**
   * POST /api/orchestrate/unlock-next-module
   * Check progress and unlock next module if criteria met
   */
  router.post(
    '/unlock-next-module',
    validateBody(['studentId', 'pathwayId', 'currentModuleId', 'courseId']),
    asyncHandler(async (req, res) => {
      const { studentId, pathwayId, currentModuleId, courseId } = req.body;

      if (!req.teacher || !req.teacher.canvasAccessToken) {
        throw new AppError(400, 'Canvas credentials not found');
      }

      const canvasService = new CanvasOrchestratorService(
        req.teacher.canvasAccessToken,
        req.teacher.canvasDomain
      );

      const result = await orchestrationService.checkAndUnlockNextModule(
        studentId,
        pathwayId,
        currentModuleId,
        canvasService,
        courseId
      );

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json(result);
    })
  );

  /**
   * GET /api/orchestrate/student-dashboard/:studentId
   * Get complete dashboard data for a student
   */
  router.get(
    '/student-dashboard/:studentId',
    validateParams(['studentId']),
    asyncHandler(async (req, res) => {
      const { studentId } = req.params;

      const result = await orchestrationService.getStudentDashboard(studentId);

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json(result);
    })
  );

  /**
   * GET /api/orchestrate/recommend-pathways/:studentId
   * Get pathway recommendations for a student
   */
  router.get(
    '/recommend-pathways/:studentId',
    validateParams(['studentId']),
    asyncHandler(async (req, res) => {
      const { studentId } = req.params;
      const limit = parseInt(req.query.limit as string) || 3;

      const result = await orchestrationService.recommendPathways(studentId, limit);

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json(result);
    })
  );

  return router;
}
