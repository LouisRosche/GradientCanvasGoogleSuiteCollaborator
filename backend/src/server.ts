import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cron from 'node-cron';
import path from 'path';
import { config, validateConfig } from './config';
import authRoutes from './routes/auth.routes';
import syncRoutes from './routes/sync.routes';
import dashboardRoutes from './routes/dashboard.routes';
import { SyncService } from './services/sync.service';

const app = express();
const syncService = new SyncService();

// Middleware
app.use(helmet({
  contentSecurityPolicy: false, // Allow frontend to load resources
}));
app.use(compression());
app.use(cors({
  origin: config.frontendUrl,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv,
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/sync', syncRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Serve static frontend in production
if (config.nodeEnv === 'production') {
  const publicPath = path.join(__dirname, '../public');
  app.use(express.static(publicPath));

  // SPA fallback - serve index.html for all non-API routes
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api') && !req.path.startsWith('/health')) {
      res.sendFile(path.join(publicPath, 'index.html'));
    } else {
      res.status(404).json({ error: 'Not found' });
    }
  });
} else {
  // Development - just show API info
  app.get('/', (req, res) => {
    res.json({
      name: 'Gradient Canvas Google Suite Collaborator',
      version: '1.0.0',
      description: 'Automated Google Forms/Sheets to Canvas gradebook sync',
      endpoints: {
        health: '/health',
        auth: '/api/auth',
        sync: '/api/sync',
        dashboard: '/api/dashboard',
      },
    });
  });
}

// Error handling
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: config.nodeEnv === 'development' ? err.message : undefined,
  });
});

// Schedule automatic syncs
if (config.nodeEnv === 'production') {
  // Run every X minutes (configured via environment variable)
  const cronSchedule = `*/${config.syncIntervalMinutes} * * * *`;

  cron.schedule(cronSchedule, async () => {
    console.log(`Running scheduled sync at ${new Date().toISOString()}`);
    try {
      const results = await syncService.runAllSyncs();
      console.log(`Scheduled sync completed: ${results.length} syncs processed`);
    } catch (error: any) {
      console.error('Scheduled sync failed:', error);
    }
  });

  console.log(`Scheduled automatic syncs every ${config.syncIntervalMinutes} minutes`);
}

// Start server
const PORT = config.port;

app.listen(PORT, () => {
  console.log('');
  console.log('='.repeat(60));
  console.log('  Gradient Canvas Google Suite Collaborator');
  console.log('='.repeat(60));
  console.log(`  Environment: ${config.nodeEnv}`);
  console.log(`  Server running on port: ${PORT}`);
  console.log(`  Frontend URL: ${config.frontendUrl}`);
  console.log(`  Google Cloud Project: ${config.googleCloudProjectId}`);
  console.log(`  Canvas Domain: ${config.defaultCanvasDomain}`);
  console.log('='.repeat(60));
  console.log('');

  validateConfig();
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received: closing HTTP server');
  process.exit(0);
});

export default app;
