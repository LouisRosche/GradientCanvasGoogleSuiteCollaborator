/**
 * Authentication Routes
 *
 * /api/auth/*
 */

import { Router } from 'express';
import { AuthService } from '../services/auth.service';
import { asyncHandler } from '../middleware/error-handler';
import { validateBody } from '../middleware/validation';
import { config } from '../config';

export function createAuthRoutes(authService: AuthService): Router {
  const router = Router();

  /**
   * GET /api/auth/google
   * Initiate Google OAuth flow
   */
  router.get('/google', (req, res) => {
    const authUrl = authService.getGoogleAuthUrl();
    res.redirect(authUrl);
  });

  /**
   * GET /api/auth/google/callback
   * Handle Google OAuth callback
   */
  router.get(
    '/google/callback',
    asyncHandler(async (req, res) => {
      const code = req.query.code as string;

      if (!code) {
        return res.redirect(
          `${config.get().frontendUrl}/login?error=missing_code`
        );
      }

      const result = await authService.handleGoogleCallback(code);

      if (!result.success || !result.data) {
        return res.redirect(
          `${config.get().frontendUrl}/login?error=auth_failed`
        );
      }

      const { teacher, isNew } = result.data;

      // In production, set session/JWT here
      const queryParams = new URLSearchParams({
        teacherId: teacher.id,
        isNew: isNew.toString(),
      });

      if (isNew) {
        // Redirect to Canvas token setup for new users
        return res.redirect(
          `${config.get().frontendUrl}/auth/success?${queryParams}`
        );
      } else {
        // Redirect to dashboard for returning users
        return res.redirect(
          `${config.get().frontendUrl}/dashboard?${queryParams}`
        );
      }
    })
  );

  /**
   * POST /api/auth/canvas
   * Set Canvas credentials
   */
  router.post(
    '/canvas',
    validateBody(['teacherId', 'canvasAccessToken']),
    asyncHandler(async (req, res) => {
      const { teacherId, canvasAccessToken, canvasDomain } = req.body;

      // Validate Canvas token
      const isValid = await authService.validateCanvasToken(
        canvasAccessToken,
        canvasDomain || config.get().defaultCanvasDomain
      );

      if (!isValid) {
        return res.status(400).json({
          success: false,
          error: 'Invalid Canvas access token',
        });
      }

      const result = await authService.setCanvasCredentials(
        teacherId,
        canvasAccessToken,
        canvasDomain
      );

      if (!result.success) {
        return res.status(500).json(result);
      }

      res.json({
        success: true,
        message: 'Canvas credentials saved successfully',
      });
    })
  );

  /**
   * GET /api/auth/teacher/:teacherId
   * Get teacher info (safe - no tokens)
   */
  router.get(
    '/teacher/:teacherId',
    asyncHandler(async (req, res) => {
      const { teacherId } = req.params;

      const result = await authService.getTeacherSafe(teacherId);

      if (!result.success) {
        return res.status(404).json(result);
      }

      res.json(result);
    })
  );

  /**
   * POST /api/auth/refresh-token
   * Refresh Google access token
   */
  router.post(
    '/refresh-token',
    validateBody(['teacherId']),
    asyncHandler(async (req, res) => {
      const { teacherId } = req.body;

      const result = await authService.refreshGoogleToken(teacherId);

      if (!result.success) {
        return res.status(400).json(result);
      }

      res.json(result);
    })
  );

  return router;
}
