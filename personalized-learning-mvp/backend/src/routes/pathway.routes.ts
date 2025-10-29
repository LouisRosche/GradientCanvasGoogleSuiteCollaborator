/**
 * Pathway Routes
 *
 * /api/pathways/*
 */

import { Router } from 'express';
import { PathwayService } from '../services/pathway.service';
import { asyncHandler } from '../middleware/error-handler';
import { validateParams, validateQuery } from '../middleware/validation';
import { requireAuth } from '../middleware/auth';
import { FirestoreService } from '../services/firestore.service';

export function createPathwayRoutes(
  pathwayService: PathwayService,
  firestoreService: FirestoreService
): Router {
  const router = Router();

  // Protect all pathway routes
  router.use(requireAuth(firestoreService));

  /**
   * GET /api/pathways
   * Get all available pathways
   */
  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const result = await pathwayService.getAllPathways();

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json(result);
    })
  );

  /**
   * GET /api/pathways/:pathwayId
   * Get a specific pathway
   */
  router.get(
    '/:pathwayId',
    validateParams(['pathwayId']),
    asyncHandler(async (req, res) => {
      const { pathwayId } = req.params;

      const result = await pathwayService.getPathway(pathwayId);

      if (!result.success) {
        return res.status(404).json(result);
      }

      res.json(result);
    })
  );

  /**
   * GET /api/pathways/match/:studentId
   * Find best pathway match for a student
   */
  router.get(
    '/match/:studentId',
    validateParams(['studentId']),
    asyncHandler(async (req, res) => {
      const { studentId } = req.params;

      const result = await pathwayService.findBestPathway(studentId);

      if (!result.success) {
        return res.status(404).json(result);
      }

      res.json(result);
    })
  );

  /**
   * GET /api/pathways/recommend/:studentId
   * Get multiple pathway recommendations for a student
   */
  router.get(
    '/recommend/:studentId',
    validateParams(['studentId']),
    asyncHandler(async (req, res) => {
      const { studentId } = req.params;
      const limit = parseInt(req.query.limit as string) || 3;

      const result = await pathwayService.getPathwayRecommendations(
        studentId,
        limit
      );

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json(result);
    })
  );

  /**
   * POST /api/pathways/:pathwayId/check-prerequisites
   * Check if student meets prerequisites for pathway
   */
  router.post(
    '/:pathwayId/check-prerequisites',
    validateParams(['pathwayId']),
    validateQuery(['studentId']),
    asyncHandler(async (req, res) => {
      const { pathwayId } = req.params;
      const { studentId } = req.query;

      const result = await pathwayService.checkPrerequisites(
        studentId as string,
        pathwayId
      );

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json(result);
    })
  );

  /**
   * POST /api/pathways/:pathwayId/resolve-branch
   * Resolve a branch point in a pathway
   */
  router.post(
    '/:pathwayId/resolve-branch',
    validateParams(['pathwayId']),
    asyncHandler(async (req, res) => {
      const { pathwayId } = req.params;
      const { moduleId, studentId, choice, performanceScore } = req.body;

      const result = await pathwayService.resolveBranchPoint(
        pathwayId,
        moduleId,
        studentId,
        choice,
        performanceScore
      );

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json(result);
    })
  );

  /**
   * GET /api/pathways/:pathwayId/next-module
   * Get next module in a pathway
   */
  router.get(
    '/:pathwayId/next-module',
    validateParams(['pathwayId']),
    validateQuery(['completedModules']),
    asyncHandler(async (req, res) => {
      const { pathwayId } = req.params;
      const completedModules = (req.query.completedModules as string).split(',');

      const result = await pathwayService.getNextModule(pathwayId, completedModules);

      if (!result.success) {
        return res.status(404).json(result);
      }

      res.json(result);
    })
  );

  return router;
}
