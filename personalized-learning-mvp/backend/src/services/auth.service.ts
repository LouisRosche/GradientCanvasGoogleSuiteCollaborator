/**
 * Authentication Service
 *
 * Handles:
 * - Google OAuth flow
 * - Teacher authentication
 * - Token generation and validation
 * - Session management
 */

import { google } from 'googleapis';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import { FirestoreService } from './firestore.service';
import { Teacher, ServiceResponse } from '../types';

export class AuthService {
  private oauth2Client;
  private firestoreService: FirestoreService;

  constructor(firestoreService: FirestoreService) {
    this.firestoreService = firestoreService;

    this.oauth2Client = new google.auth.OAuth2(
      config.get().googleClientId,
      config.get().googleClientSecret,
      config.get().googleRedirectUri
    );
  }

  /**
   * Generate Google OAuth URL for teacher login
   */
  getGoogleAuthUrl(): string {
    const scopes = [
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/drive.readonly',
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile',
    ];

    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent', // Force consent to get refresh token
    });
  }

  /**
   * Handle Google OAuth callback
   */
  async handleGoogleCallback(
    code: string
  ): Promise<ServiceResponse<{ teacher: Teacher; isNew: boolean }>> {
    try {
      // Exchange code for tokens
      const { tokens } = await this.oauth2Client.getToken(code);
      this.oauth2Client.setCredentials(tokens);

      // Get user info
      const oauth2 = google.oauth2({
        auth: this.oauth2Client,
        version: 'v2',
      });

      const userInfo = await oauth2.userinfo.get();
      const email = userInfo.data.email!;
      const name = userInfo.data.name || email;

      // Check if teacher exists
      const existingTeacher = await this.firestoreService.getTeacherByEmail(email);

      if (existingTeacher.success && existingTeacher.data) {
        // Update tokens and last login
        await this.firestoreService.updateTeacher(existingTeacher.data.id, {
          googleAccessToken: tokens.access_token!,
          googleRefreshToken: tokens.refresh_token || existingTeacher.data.googleRefreshToken,
        });

        await this.firestoreService.updateLastLogin(existingTeacher.data.id);

        return {
          success: true,
          data: {
            teacher: {
              ...existingTeacher.data,
              googleAccessToken: tokens.access_token!,
            },
            isNew: false,
          },
          timestamp: new Date(),
        };
      } else {
        // Create new teacher
        const newTeacher: Teacher = {
          id: uuidv4(),
          email,
          name,
          googleAccessToken: tokens.access_token!,
          googleRefreshToken: tokens.refresh_token!,
          canvasAccessToken: '',
          canvasDomain: config.get().defaultCanvasDomain,
          courses: [],
          createdAt: new Date(),
          lastLoginAt: new Date(),
        };

        const createResult = await this.firestoreService.createTeacher(newTeacher);

        if (!createResult.success) {
          return {
            success: false,
            error: 'Failed to create teacher account',
            timestamp: new Date(),
          };
        }

        return {
          success: true,
          data: {
            teacher: newTeacher,
            isNew: true,
          },
          timestamp: new Date(),
        };
      }
    } catch (error: any) {
      console.error('Google OAuth callback error:', error);
      return {
        success: false,
        error: `Authentication failed: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Set Canvas credentials for a teacher
   */
  async setCanvasCredentials(
    teacherId: string,
    canvasAccessToken: string,
    canvasDomain?: string
  ): Promise<ServiceResponse<void>> {
    try {
      const updates: Partial<Teacher> = {
        canvasAccessToken,
      };

      if (canvasDomain) {
        updates.canvasDomain = canvasDomain;
      }

      const result = await this.firestoreService.updateTeacher(teacherId, updates);

      return result;
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to set Canvas credentials: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Get teacher by ID (safe - no sensitive tokens)
   */
  async getTeacherSafe(teacherId: string): Promise<ServiceResponse<Partial<Teacher>>> {
    try {
      const result = await this.firestoreService.getTeacher(teacherId);

      if (!result.success || !result.data) {
        return {
          success: false,
          error: 'Teacher not found',
          timestamp: new Date(),
        };
      }

      // Remove sensitive data
      const { googleAccessToken, googleRefreshToken, canvasAccessToken, ...safeData } =
        result.data;

      return {
        success: true,
        data: safeData,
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

  /**
   * Get teacher with tokens (for internal use only)
   */
  async getTeacher(teacherId: string): Promise<ServiceResponse<Teacher>> {
    return this.firestoreService.getTeacher(teacherId);
  }

  /**
   * Refresh Google access token if expired
   */
  async refreshGoogleToken(teacherId: string): Promise<ServiceResponse<string>> {
    try {
      const teacherResult = await this.firestoreService.getTeacher(teacherId);

      if (!teacherResult.success || !teacherResult.data) {
        return {
          success: false,
          error: 'Teacher not found',
          timestamp: new Date(),
        };
      }

      const teacher = teacherResult.data;

      this.oauth2Client.setCredentials({
        refresh_token: teacher.googleRefreshToken,
      });

      const { credentials } = await this.oauth2Client.refreshAccessToken();

      // Update stored access token
      await this.firestoreService.updateTeacher(teacherId, {
        googleAccessToken: credentials.access_token!,
      });

      return {
        success: true,
        data: credentials.access_token!,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to refresh token: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Validate Canvas access token
   */
  async validateCanvasToken(
    canvasAccessToken: string,
    canvasDomain: string
  ): Promise<boolean> {
    try {
      const axios = require('axios');
      const response = await axios.get(`https://${canvasDomain}/api/v1/users/self`, {
        headers: {
          Authorization: `Bearer ${canvasAccessToken}`,
        },
      });

      return response.status === 200;
    } catch (error) {
      return false;
    }
  }
}
