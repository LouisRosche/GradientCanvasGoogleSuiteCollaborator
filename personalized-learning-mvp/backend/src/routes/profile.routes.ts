/**
 * Student Profile Routes
 *
 * /api/profiles/*
 */

import { Router } from 'express';
import { StudentProfileService } from '../services/student-profile.service';
import { asyncHandler, AppError } from '../middleware/error-handler';
import { validateBody, validateParams, validateStudentProfile } from '../middleware/validation';
import { requireAuth } from '../middleware/auth';
import { FirestoreService } from '../services/firestore.service';

export function createProfileRoutes(
  profileService: StudentProfileService,
  firestoreService: FirestoreService
): Router {
  const router = Router();

  // Protect all profile routes
  router.use(requireAuth(firestoreService));

  /**
   * POST /api/profiles
   * Create a new student profile
   */
  router.post(
    '/',
    validateBody(['studentId', 'name', 'email', 'gradeLevel']),
    asyncHandler(async (req, res) => {
      const errors = validateStudentProfile(req.body);

      if (errors.length > 0) {
        throw new AppError(400, `Validation errors: ${errors.join(', ')}`);
      }

      const result = await profileService.createProfile(req.body);

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.status(201).json(result);
    })
  );

  /**
   * GET /api/profiles/:studentId
   * Get a student profile
   */
  router.get(
    '/:studentId',
    validateParams(['studentId']),
    asyncHandler(async (req, res) => {
      const { studentId } = req.params;

      const result = await profileService.getProfile(studentId);

      if (!result.success) {
        return res.status(404).json(result);
      }

      res.json(result);
    })
  );

  /**
   * PUT /api/profiles/:studentId
   * Update a student profile
   */
  router.put(
    '/:studentId',
    validateParams(['studentId']),
    asyncHandler(async (req, res) => {
      const { studentId } = req.params;

      const result = await profileService.updateProfile(studentId, req.body);

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json(result);
    })
  );

  /**
   * GET /api/profiles
   * Get all student profiles
   */
  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const result = await profileService.getAllProfiles();

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json(result);
    })
  );

  /**
   * POST /api/profiles/:studentId/interests
   * Add interests to student profile
   */
  router.post(
    '/:studentId/interests',
    validateParams(['studentId']),
    validateBody(['interests']),
    asyncHandler(async (req, res) => {
      const { studentId } = req.params;
      const { interests } = req.body;

      if (!Array.isArray(interests)) {
        throw new AppError(400, 'interests must be an array');
      }

      await profileService.addInterests(studentId, interests);

      res.json({
        success: true,
        message: 'Interests added successfully',
      });
    })
  );

  /**
   * PUT /api/profiles/:studentId/cultural-identity
   * Update cultural identity markers
   */
  router.put(
    '/:studentId/cultural-identity',
    validateParams(['studentId']),
    asyncHandler(async (req, res) => {
      const { studentId } = req.params;

      await profileService.updateCulturalIdentity(studentId, req.body);

      res.json({
        success: true,
        message: 'Cultural identity updated successfully',
      });
    })
  );

  /**
   * POST /api/profiles/:studentId/analyze
   * Analyze student profile and get recommendations
   */
  router.post(
    '/:studentId/analyze',
    validateParams(['studentId']),
    asyncHandler(async (req, res) => {
      const { studentId } = req.params;

      const analysis = await profileService.analyzeProfile(studentId);

      res.json({
        success: true,
        data: analysis,
      });
    })
  );

  return router;
}
