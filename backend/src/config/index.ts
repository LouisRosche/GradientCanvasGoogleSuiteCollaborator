import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '8080', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Google Cloud
  googleCloudProjectId: process.env.GOOGLE_CLOUD_PROJECT_ID || 'disco-sky-v8',
  googleCloudProjectNumber: process.env.GOOGLE_CLOUD_PROJECT_NUMBER || '708398853721',

  // Google OAuth
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  googleRedirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:8080/auth/google/callback',

  // Canvas (Gradient)
  defaultCanvasDomain: process.env.DEFAULT_CANVAS_DOMAIN || 'gradient.instructure.com',
  canvasApiUrl: process.env.CANVAS_API_URL || 'https://gradient.instructure.com/api/v1',

  // Frontend
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

  // Sync Settings
  syncIntervalMinutes: parseInt(process.env.SYNC_INTERVAL_MINUTES || '15', 10),

  // Security
  jwtSecret: process.env.JWT_SECRET || 'change-this-in-production',
  sessionSecret: process.env.SESSION_SECRET || 'change-this-in-production',

  // Firestore
  firestoreEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST || undefined,
};

export function validateConfig(): void {
  const required = [
    'googleClientId',
    'googleClientSecret',
  ];

  const missing = required.filter(key => !config[key as keyof typeof config]);

  if (missing.length > 0) {
    console.warn(`⚠️  Missing configuration: ${missing.join(', ')}`);
    console.warn('Some features may not work correctly.');
  }
}
