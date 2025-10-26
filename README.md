# Gradient Canvas Google Suite Collaborator

Automated Google Forms/Sheets to Canvas gradebook sync with real-time teacher monitoring dashboard.

## Mission

Enable personalized, project-based learning by seamlessly connecting Google Suite tools with Canvas LMS, eliminating manual grade entry and providing real-time insights for educators.

## Features

- **Automated Grade Sync**: Students submit via Google Forms → Responses in Google Sheets → Auto-sync to Canvas gradebook
- **Teacher Dashboard**: Real-time monitoring of sync status, success rates, and activity logs
- **OAuth Integration**: Secure authentication with both Google and Canvas
- **Flexible Configuration**: Map any Google Sheet columns to Canvas assignments
- **Scheduled Syncs**: Automatic syncing at configurable intervals (default: every 15 minutes)
- **Error Tracking**: Detailed logs of sync attempts, successes, and failures
- **Free Deployment**: Runs on Google Cloud Free Tier (Cloud Run + Firestore)

## Architecture

```
┌─────────────────┐      ┌──────────────────┐      ┌─────────────────┐
│  Google Forms   │──────▶│  Google Sheets   │◀─────│  Sync Service   │
└─────────────────┘      └──────────────────┘      └─────────────────┘
                                                             │
                                                             ▼
┌─────────────────┐      ┌──────────────────┐      ┌─────────────────┐
│ Teacher Dashboard│◀─────│   Express API    │──────▶│  Canvas LMS     │
└─────────────────┘      └──────────────────┘      └─────────────────┘
                                  │
                                  ▼
                         ┌──────────────────┐
                         │    Firestore     │
                         └──────────────────┘
```

## Tech Stack

- **Backend**: Node.js + TypeScript + Express
- **Frontend**: React + Vite + TypeScript
- **Database**: Google Cloud Firestore (free tier)
- **APIs**: Google Sheets API, Canvas LMS API
- **Deployment**: Google Cloud Run (free tier)
- **Scheduling**: node-cron for automatic syncs

## Prerequisites

1. **Google Cloud Project** (you have: `disco-sky-v8`)
2. **Canvas Access Token** (you have from Gradient)
3. **Google OAuth Credentials**
4. **Node.js 20+** installed locally

## Setup Instructions

### 1. Google Cloud Setup

#### Enable Required APIs

```bash
gcloud config set project disco-sky-v8

# Enable required APIs
gcloud services enable \
  sheets.googleapis.com \
  drive.googleapis.com \
  firestore.googleapis.com \
  cloudbuild.googleapis.com \
  run.googleapis.com
```

#### Create OAuth 2.0 Credentials

1. Go to [Google Cloud Console - Credentials](https://console.cloud.google.com/apis/credentials?project=disco-sky-v8)
2. Click "Create Credentials" → "OAuth client ID"
3. Application type: "Web application"
4. Name: "Canvas-Google Sync"
5. Authorized JavaScript origins:
   - `http://localhost:8080` (development)
   - `https://your-cloud-run-url.run.app` (production)
6. Authorized redirect URIs:
   - `http://localhost:8080/api/auth/google/callback` (development)
   - `https://your-cloud-run-url.run.app/api/auth/google/callback` (production)
7. Save the Client ID and Client Secret

#### Initialize Firestore

```bash
# Create Firestore database (if not exists)
gcloud firestore databases create --region=us-central1
```

### 2. Local Development Setup

#### Clone and Install

```bash
cd GradientCanvasGoogleSuiteCollaborator

# Install all dependencies
npm run install:all
```

#### Configure Environment Variables

```bash
# Backend configuration
cp .env.example .env

# Edit .env and add your credentials:
# - GOOGLE_CLIENT_ID
# - GOOGLE_CLIENT_SECRET
# - Other settings as needed

# Frontend configuration
cp frontend/.env.example frontend/.env
```

#### Start Development Servers

```bash
# Terminal 1 - Backend
npm run dev:backend

# Terminal 2 - Frontend
npm run dev:frontend
```

The app will be available at:
- Frontend: http://localhost:5173
- Backend API: http://localhost:8080

### 3. Production Deployment to Google Cloud Run

#### Option A: Using Cloud Build (Recommended)

```bash
# Submit build to Cloud Build
gcloud builds submit --config=cloudbuild.yaml

# The service will be automatically deployed
```

#### Option B: Using gcloud run deploy

```bash
# Build and deploy in one command
gcloud run deploy gradient-canvas-sync \
  --source . \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated \
  --set-env-vars "NODE_ENV=production,GOOGLE_CLOUD_PROJECT_ID=disco-sky-v8" \
  --set-secrets "GOOGLE_CLIENT_ID=google-client-id:latest,GOOGLE_CLIENT_SECRET=google-client-secret:latest"
```

#### Set Environment Variables

```bash
# Set required environment variables
gcloud run services update gradient-canvas-sync \
  --region us-central1 \
  --set-env-vars "GOOGLE_CLIENT_ID=your-client-id,GOOGLE_CLIENT_SECRET=your-secret,FRONTEND_URL=https://your-service-url.run.app"
```

### 4. First Time Usage

1. **Get your Canvas Access Token**:
   - Log in to Canvas (Gradient)
   - Go to Account → Settings
   - Scroll to "Approved Integrations"
   - Click "+ New Access Token"
   - Save the token securely

2. **Sign in to the app**:
   - Navigate to your deployed URL (or localhost:5173)
   - Click "Sign in with Google"
   - Complete OAuth flow
   - Add your Canvas access token

3. **Create your first sync**:
   - Click "New Sync" on the dashboard
   - Enter your Google Sheets ID (from the URL)
   - Select the sheet and columns
   - Select Canvas course and assignment
   - Test configuration
   - Create sync

4. **Monitor syncs**:
   - View real-time stats on the dashboard
   - Manually trigger syncs with "Run Now"
   - Check sync logs for any errors

## Usage Guide

### Workflow

1. **Set up Google Form**:
   - Create a Google Form for your assignment
   - Link it to a Google Sheet for responses
   - Ensure you have a column for student email
   - Ensure you have a column for the grade

2. **Create Canvas Assignment**:
   - Create the assignment in Canvas
   - Note the course ID and assignment ID

3. **Configure Sync**:
   - In the dashboard, click "New Sync"
   - Enter Google Sheet ID (from URL)
   - Map columns (student email → Canvas user, grade → Canvas grade)
   - Select Canvas course and assignment

4. **Let it run**:
   - Syncs run automatically every 15 minutes
   - Or manually trigger with "Run Now"
   - Monitor sync status in dashboard

### Column Mapping

Your Google Sheet should have at minimum:
- **Student Identifier**: Email or Canvas login ID
- **Grade**: The score to sync to Canvas

Example Sheet structure:
```
| Timestamp | Email              | Score | Comments       |
|-----------|--------------------|-------|----------------|
| ...       | student@school.edu | 95    | Great work!    |
```

Map:
- Student Identifier Column: "Email"
- Grade Column: "Score"

## Cost Estimate

This system is designed to run **entirely on free tiers**:

- **Cloud Run**: 2 million requests/month free
- **Firestore**: 1 GB storage + 50K reads + 20K writes/day free
- **Cloud Build**: 120 build-minutes/day free

For a typical use case (10 teachers, 30 courses, syncing every 15 minutes):
- **Monthly cost**: $0 (within free tier)

## Troubleshooting

### Common Issues

1. **"Failed to fetch sheet data"**
   - Check that the Google Sheet is shared with your Google account
   - Verify the Spreadsheet ID is correct
   - Ensure Google Sheets API is enabled

2. **"Student not found"**
   - Verify student emails in Sheet match Canvas login IDs
   - Check that students are enrolled in the Canvas course

3. **"Failed to submit grade"**
   - Verify Canvas access token is valid
   - Check that the assignment exists and is published
   - Ensure the grade format matches Canvas requirements

4. **OAuth errors**
   - Verify redirect URIs match exactly in Google Console
   - Check that OAuth credentials are correctly set in .env

### Logs

View Cloud Run logs:
```bash
gcloud run services logs read gradient-canvas-sync --region us-central1 --limit 50
```

## Development

### Project Structure

```
/
├── backend/
│   ├── src/
│   │   ├── config/          # Configuration
│   │   ├── routes/          # API routes
│   │   ├── services/        # Business logic
│   │   │   ├── google-sheets.service.ts
│   │   │   ├── canvas.service.ts
│   │   │   ├── sync.service.ts
│   │   │   └── firestore.service.ts
│   │   ├── types/           # TypeScript types
│   │   └── server.ts        # Express app
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/             # API client
│   │   ├── pages/           # React pages
│   │   └── App.tsx
│   └── package.json
├── Dockerfile               # Production container
├── cloudbuild.yaml         # Cloud Build config
└── README.md
```

### API Endpoints

- `GET /health` - Health check
- `GET /api/auth/google` - Initiate Google OAuth
- `GET /api/auth/google/callback` - OAuth callback
- `POST /api/auth/canvas` - Set Canvas credentials
- `GET /api/sync/teacher/:teacherId` - Get sync configs
- `POST /api/sync` - Create sync config
- `POST /api/sync/:configId/run` - Run sync manually
- `GET /api/dashboard/stats/:teacherId` - Get dashboard stats

### Running Tests

```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

## Security Considerations

1. **Access Tokens**: Never commit `.env` files
2. **OAuth**: Use HTTPS in production
3. **CORS**: Configure allowed origins properly
4. **Rate Limiting**: Consider adding rate limiting for production
5. **Data Privacy**: Student data is stored securely in Firestore with proper access controls

## License

MIT

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review Cloud Run logs
3. Check Firestore data structure
4. Open an issue in this repository

## Roadmap

- [ ] Support for multiple assignment mappings per sheet
- [ ] Webhook-based real-time syncing (vs polling)
- [ ] Support for comments/feedback syncing
- [ ] Bulk operations UI
- [ ] Email notifications for sync failures
- [ ] Canvas assignment creation from Sheet

---

**Built for personalized, project-based learning**

Your Google Cloud Project: `disco-sky-v8` (708398853721)
