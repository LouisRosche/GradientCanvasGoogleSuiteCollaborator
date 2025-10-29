/**
 * Main Server File
 *
 * Initializes and starts the Express server with all services and routes
 */

import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cron from 'node-cron';
import { config } from './config';

// Services
import { FirestoreService } from './services/firestore.service';
import { AuthService } from './services/auth.service';
import { GoogleSheetsBackendService } from './services/google-sheets-backend.service';
import { StudentProfileService } from './services/student-profile.service';
import { PathwayService } from './services/pathway.service';
import { AssignmentGeneratorService } from './services/assignment-generator.service';
import { ProgressSyncService } from './services/progress-sync.service';
import { AnalyticsService } from './services/analytics.service';
import { OrchestrationService } from './services/orchestration.service';

// Middleware
import { errorHandler, notFoundHandler } from './middleware/error-handler';

// Routes
import { createAuthRoutes } from './routes/auth.routes';
import { createProfileRoutes } from './routes/profile.routes';
import { createPathwayRoutes } from './routes/pathway.routes';
import { createOrchestrationRoutes } from './routes/orchestration.routes';
import { createAnalyticsRoutes } from './routes/analytics.routes';

class Server {
  private app: Application;
  private services: any = {};

  constructor() {
    this.app = express();
    this.initializeMiddleware();
    this.initializeServices();
    this.initializeRoutes();
    this.initializeErrorHandling();
    this.setupCronJobs();
  }

  private initializeMiddleware(): void {
    // Security
    this.app.use(helmet());

    // CORS
    this.app.use(
      cors({
        origin: config.get().frontendUrl,
        credentials: true,
      })
    );

    // Body parsing
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));

    // Compression
    this.app.use(compression());

    // Request logging in development
    if (config.isDevelopment()) {
      this.app.use((req, res, next) => {
        console.log(`${req.method} ${req.path}`);
        next();
      });
    }
  }

  private initializeServices(): void {
    console.log('🔧 Initializing services...');

    const sheetIds = config.getSheetIds();

    // Initialize Firestore
    this.services.firestore = new FirestoreService();

    // Initialize Auth Service
    this.services.auth = new AuthService(this.services.firestore);

    // Initialize Google Sheets Backend (placeholder token - will be replaced per-request)
    const placeholderToken = 'placeholder';
    const sheetsBackend = new GoogleSheetsBackendService(placeholderToken);

    // Initialize Student Profile Service
    this.services.profile = new StudentProfileService(
      sheetsBackend,
      sheetIds.studentProfiles
    );

    // Initialize Pathway Service
    this.services.pathway = new PathwayService(
      sheetsBackend,
      this.services.profile,
      sheetIds.pathwayTemplates
    );

    // Initialize Assignment Generator
    this.services.assignmentGenerator = new AssignmentGeneratorService(
      sheetsBackend,
      this.services.profile,
      sheetIds.contentLibrary,
      sheetIds.culturalContexts
    );

    // Initialize Progress Sync Service
    this.services.progressSync = new ProgressSyncService(
      sheetsBackend,
      this.services.firestore,
      sheetIds.progressTracking
    );

    // Initialize Analytics Service
    this.services.analytics = new AnalyticsService(
      sheetsBackend,
      this.services.profile,
      sheetIds.progressTracking
    );

    // Initialize Orchestration Service
    this.services.orchestration = new OrchestrationService(
      sheetsBackend,
      this.services.profile,
      this.services.pathway,
      this.services.assignmentGenerator,
      this.services.progressSync,
      this.services.analytics,
      this.services.firestore,
      sheetIds.pathwayTemplates,
      sheetIds.progressTracking
    );

    console.log('✅ Services initialized');
  }

  private initializeRoutes(): void {
    console.log('🛣️  Initializing routes...');

    // Health check
    this.app.get('/health', async (req, res) => {
      const firestoreHealthy = await this.services.firestore.healthCheck();

      res.json({
        status: firestoreHealthy ? 'healthy' : 'degraded',
        timestamp: new Date().toISOString(),
        environment: config.get().nodeEnv,
        services: {
          firestore: firestoreHealthy ? 'up' : 'down',
        },
      });
    });

    // API routes
    this.app.use('/api/auth', createAuthRoutes(this.services.auth));
    this.app.use(
      '/api/profiles',
      createProfileRoutes(this.services.profile, this.services.firestore)
    );
    this.app.use(
      '/api/pathways',
      createPathwayRoutes(this.services.pathway, this.services.firestore)
    );
    this.app.use(
      '/api/orchestrate',
      createOrchestrationRoutes(
        this.services.orchestration,
        this.services.firestore
      )
    );
    this.app.use(
      '/api/analytics',
      createAnalyticsRoutes(this.services.analytics, this.services.firestore)
    );

    console.log('✅ Routes initialized');
  }

  private initializeErrorHandling(): void {
    // 404 handler
    this.app.use(notFoundHandler);

    // Global error handler
    this.app.use(errorHandler);
  }

  private setupCronJobs(): void {
    if (config.isProduction()) {
      console.log('⏰ Setting up cron jobs...');

      // Sync progress every 5 minutes
      const syncInterval = config.get().syncIntervalMinutes;
      cron.schedule(`*/${syncInterval} * * * *`, async () => {
        console.log('🔄 Running scheduled progress sync...');
        try {
          await this.services.progressSync.syncAllActiveAssignments();
          console.log('✅ Progress sync completed');
        } catch (error) {
          console.error('❌ Progress sync failed:', error);
        }
      });

      console.log(
        `✅ Cron jobs set up (sync every ${syncInterval} minutes)`
      );
    } else {
      console.log('⏰ Cron jobs disabled in development mode');
    }
  }

  public start(): void {
    const port = config.get().port;

    this.app.listen(port, () => {
      console.log('');
      console.log('🚀 Personalized Learning Platform API Server');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log(`📡 Environment: ${config.get().nodeEnv}`);
      console.log(`🌐 Server running on port ${port}`);
      console.log(`🔗 Health check: http://localhost:${port}/health`);
      console.log(`📚 API base URL: http://localhost:${port}/api`);
      console.log('');
      console.log('Available endpoints:');
      console.log('  - POST   /api/auth/google');
      console.log('  - GET    /api/auth/google/callback');
      console.log('  - POST   /api/auth/canvas');
      console.log('  - GET    /api/profiles');
      console.log('  - POST   /api/profiles');
      console.log('  - GET    /api/pathways');
      console.log('  - POST   /api/orchestrate/assign-pathway');
      console.log('  - GET    /api/analytics/student/:id');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('');

      if (config.isDevelopment()) {
        console.log('💡 Development mode: Detailed logging enabled');
        console.log('');
      }
    });
  }
}

// Start the server
const server = new Server();
server.start();

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('\nSIGINT received. Shutting down gracefully...');
  process.exit(0);
});
