/**
 * Configuration Management Service
 *
 * Loads and validates all configuration from environment variables
 * Provides type-safe access to configuration throughout the application
 */

import dotenv from 'dotenv';
import { existsSync } from 'fs';
import { join } from 'path';

// Load .env file
const envPath = join(__dirname, '../../.env');
if (existsSync(envPath)) {
  dotenv.config({ path: envPath });
}

export interface AppConfig {
  // Server
  port: number;
  nodeEnv: string;

  // Google Cloud
  googleCloudProjectId: string;
  googleCloudProjectNumber: string;

  // Google OAuth
  googleClientId: string;
  googleClientSecret: string;
  googleRedirectUri: string;

  // Google Sheets Backend
  studentProfilesSheetId: string;
  pathwayTemplatesSheetId: string;
  contentLibrarySheetId: string;
  progressTrackingSheetId: string;
  culturalContextsSheetId: string;

  // Canvas
  defaultCanvasDomain: string;
  canvasApiUrl: string;

  // Frontend
  frontendUrl: string;

  // Sync Configuration
  syncIntervalMinutes: number;
  analyticsUpdateHours: number;

  // Security
  jwtSecret: string;
  sessionSecret: string;

  // Feature Flags
  enableAutoPathwayAssignment: boolean;
  enableCulturalRelevance: boolean;
  enableAdaptiveDifficulty: boolean;

  // Firestore (optional for local dev)
  firestoreEmulatorHost?: string;
}

class ConfigService {
  private config: AppConfig;

  constructor() {
    this.config = this.loadConfig();
    this.validateConfig();
  }

  private loadConfig(): AppConfig {
    return {
      // Server
      port: parseInt(process.env.PORT || '8080', 10),
      nodeEnv: process.env.NODE_ENV || 'development',

      // Google Cloud
      googleCloudProjectId: process.env.GOOGLE_CLOUD_PROJECT_ID || '',
      googleCloudProjectNumber: process.env.GOOGLE_CLOUD_PROJECT_NUMBER || '',

      // Google OAuth
      googleClientId: process.env.GOOGLE_CLIENT_ID || '',
      googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      googleRedirectUri: process.env.GOOGLE_REDIRECT_URI || '',

      // Google Sheets Backend
      studentProfilesSheetId: process.env.STUDENT_PROFILES_SHEET_ID || '',
      pathwayTemplatesSheetId: process.env.PATHWAY_TEMPLATES_SHEET_ID || '',
      contentLibrarySheetId: process.env.CONTENT_LIBRARY_SHEET_ID || '',
      progressTrackingSheetId: process.env.PROGRESS_TRACKING_SHEET_ID || '',
      culturalContextsSheetId: process.env.CULTURAL_CONTEXTS_SHEET_ID || '',

      // Canvas
      defaultCanvasDomain: process.env.DEFAULT_CANVAS_DOMAIN || 'gradient.instructure.com',
      canvasApiUrl: process.env.CANVAS_API_URL || 'https://gradient.instructure.com/api/v1',

      // Frontend
      frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

      // Sync Configuration
      syncIntervalMinutes: parseInt(process.env.SYNC_INTERVAL_MINUTES || '5', 10),
      analyticsUpdateHours: parseInt(process.env.ANALYTICS_UPDATE_HOURS || '24', 10),

      // Security
      jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
      sessionSecret: process.env.SESSION_SECRET || 'dev-session-secret-change-in-production',

      // Feature Flags
      enableAutoPathwayAssignment: process.env.ENABLE_AUTO_PATHWAY_ASSIGNMENT === 'true',
      enableCulturalRelevance: process.env.ENABLE_CULTURAL_RELEVANCE !== 'false', // default true
      enableAdaptiveDifficulty: process.env.ENABLE_ADAPTIVE_DIFFICULTY !== 'false', // default true

      // Firestore (optional for local dev)
      firestoreEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST,
    };
  }

  private validateConfig(): void {
    const errors: string[] = [];

    // Check required fields
    if (!this.config.googleClientId) {
      errors.push('GOOGLE_CLIENT_ID is required');
    }
    if (!this.config.googleClientSecret) {
      errors.push('GOOGLE_CLIENT_SECRET is required');
    }
    if (!this.config.studentProfilesSheetId) {
      errors.push('STUDENT_PROFILES_SHEET_ID is required');
    }
    if (!this.config.pathwayTemplatesSheetId) {
      errors.push('PATHWAY_TEMPLATES_SHEET_ID is required');
    }
    if (!this.config.contentLibrarySheetId) {
      errors.push('CONTENT_LIBRARY_SHEET_ID is required');
    }
    if (!this.config.progressTrackingSheetId) {
      errors.push('PROGRESS_TRACKING_SHEET_ID is required');
    }
    if (!this.config.culturalContextsSheetId) {
      errors.push('CULTURAL_CONTEXTS_SHEET_ID is required');
    }

    // Warn about default secrets in production
    if (this.config.nodeEnv === 'production') {
      if (this.config.jwtSecret.includes('dev-')) {
        errors.push('JWT_SECRET must be changed in production');
      }
      if (this.config.sessionSecret.includes('dev-')) {
        errors.push('SESSION_SECRET must be changed in production');
      }
    }

    if (errors.length > 0) {
      console.error('Configuration errors:');
      errors.forEach((error) => console.error(`  - ${error}`));

      if (this.config.nodeEnv === 'production') {
        throw new Error('Invalid configuration for production environment');
      } else {
        console.warn('⚠️  Running with incomplete configuration (development mode)');
      }
    }
  }

  public get(): AppConfig {
    return this.config;
  }

  public isDevelopment(): boolean {
    return this.config.nodeEnv === 'development';
  }

  public isProduction(): boolean {
    return this.config.nodeEnv === 'production';
  }

  public getSheetIds() {
    return {
      studentProfiles: this.config.studentProfilesSheetId,
      pathwayTemplates: this.config.pathwayTemplatesSheetId,
      contentLibrary: this.config.contentLibrarySheetId,
      progressTracking: this.config.progressTrackingSheetId,
      culturalContexts: this.config.culturalContextsSheetId,
    };
  }
}

// Export singleton instance
export const config = new ConfigService();
