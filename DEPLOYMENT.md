# Deployment Guide

## Quick Deploy to Google Cloud Run

This guide will get your Canvas-Google sync system running in production in under 10 minutes.

### Prerequisites Checklist

- [ ] Google Cloud Project: `disco-sky-v8`
- [ ] gcloud CLI installed and authenticated
- [ ] Google OAuth credentials created
- [ ] Canvas Access Token from Gradient

### Step-by-Step Deployment

#### 1. Enable Required APIs (One-time setup)

```bash
# Set your project
gcloud config set project disco-sky-v8

# Enable all required APIs
gcloud services enable \
  sheets.googleapis.com \
  drive.googleapis.com \
  firestore.googleapis.com \
  cloudbuild.googleapis.com \
  run.googleapis.com \
  secretmanager.googleapis.com
```

#### 2. Create Firestore Database (One-time setup)

```bash
# Create Firestore in us-central1
gcloud firestore databases create --region=us-central1
```

#### 3. Set up OAuth Credentials (One-time setup)

1. Go to: https://console.cloud.google.com/apis/credentials?project=disco-sky-v8
2. Create OAuth 2.0 Client ID (Web application)
3. Add authorized redirect URI: `https://gradient-canvas-sync-<random>.run.app/api/auth/google/callback`
   - Note: You'll update this after first deployment with actual URL
4. Save Client ID and Client Secret

#### 4. Store Secrets in Secret Manager

```bash
# Store Google OAuth credentials
echo -n "YOUR_GOOGLE_CLIENT_ID" | gcloud secrets create google-client-id --data-file=-
echo -n "YOUR_GOOGLE_CLIENT_SECRET" | gcloud secrets create google-client-secret --data-file=-

# Generate and store secure secrets
echo -n "$(openssl rand -base64 32)" | gcloud secrets create jwt-secret --data-file=-
echo -n "$(openssl rand -base64 32)" | gcloud secrets create session-secret --data-file=-
```

#### 5. Deploy to Cloud Run

```bash
# Build and deploy
gcloud run deploy gradient-canvas-sync \
  --source . \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated \
  --memory 512Mi \
  --cpu 1 \
  --timeout 300 \
  --min-instances 0 \
  --max-instances 10 \
  --set-env-vars "NODE_ENV=production,GOOGLE_CLOUD_PROJECT_ID=disco-sky-v8,GOOGLE_CLOUD_PROJECT_NUMBER=708398853721,DEFAULT_CANVAS_DOMAIN=gradient.instructure.com,SYNC_INTERVAL_MINUTES=15" \
  --set-secrets "GOOGLE_CLIENT_ID=google-client-id:latest,GOOGLE_CLIENT_SECRET=google-client-secret:latest,JWT_SECRET=jwt-secret:latest,SESSION_SECRET=session-secret:latest"
```

This will:
- Build a Docker container from your code
- Push it to Container Registry
- Deploy to Cloud Run
- Output your service URL

#### 6. Update OAuth Redirect URI

After deployment, you'll get a URL like: `https://gradient-canvas-sync-abc123-uc.a.run.app`

1. Go back to OAuth credentials: https://console.cloud.google.com/apis/credentials?project=disco-sky-v8
2. Edit your OAuth 2.0 Client ID
3. Add authorized redirect URI: `https://YOUR-SERVICE-URL/api/auth/google/callback`
4. Add authorized JavaScript origin: `https://YOUR-SERVICE-URL`
5. Save

#### 7. Update FRONTEND_URL Environment Variable

```bash
# Get your service URL
SERVICE_URL=$(gcloud run services describe gradient-canvas-sync --region us-central1 --format 'value(status.url)')

# Update the service with the frontend URL
gcloud run services update gradient-canvas-sync \
  --region us-central1 \
  --set-env-vars "FRONTEND_URL=$SERVICE_URL"
```

#### 8. Verify Deployment

```bash
# Check service status
gcloud run services describe gradient-canvas-sync --region us-central1

# View logs
gcloud run services logs read gradient-canvas-sync --region us-central1 --limit 20

# Test health endpoint
curl https://YOUR-SERVICE-URL/health
```

### Using Cloud Build (Alternative)

If you prefer using Cloud Build for CI/CD:

```bash
# Submit build
gcloud builds submit --config=cloudbuild.yaml
```

This uses the included `cloudbuild.yaml` configuration.

## Post-Deployment

### First Login

1. Navigate to your service URL
2. Click "Sign in with Google"
3. Complete OAuth flow
4. Add your Canvas access token (from Gradient)

### Set Up Your First Sync

1. Create a Google Form with a linked Sheet
2. Create a Canvas assignment
3. In the dashboard, click "New Sync"
4. Follow the configuration wizard
5. Test the sync
6. Enable automatic syncing

## Monitoring

### View Logs

```bash
# Real-time logs
gcloud run services logs tail gradient-canvas-sync --region us-central1

# Recent logs
gcloud run services logs read gradient-canvas-sync --region us-central1 --limit 100

# Filter for errors
gcloud run services logs read gradient-canvas-sync --region us-central1 --limit 100 | grep ERROR
```

### View Metrics

```bash
# Open Cloud Console metrics
gcloud run services describe gradient-canvas-sync --region us-central1 --format "value(status.url)"
```

Then navigate to: Cloud Console → Cloud Run → gradient-canvas-sync → Metrics

## Updating

### Deploy New Version

```bash
# Simple redeploy
gcloud run deploy gradient-canvas-sync --source . --region us-central1

# Or use Cloud Build
gcloud builds submit --config=cloudbuild.yaml
```

### Update Environment Variables

```bash
gcloud run services update gradient-canvas-sync \
  --region us-central1 \
  --set-env-vars "SYNC_INTERVAL_MINUTES=30"
```

### Update Secrets

```bash
# Update a secret
echo -n "NEW_VALUE" | gcloud secrets versions add google-client-secret --data-file=-

# Cloud Run will automatically use the latest version
```

## Scaling Configuration

Cloud Run auto-scales based on traffic. Current settings:
- Min instances: 0 (scales to zero when not in use = free!)
- Max instances: 10
- Memory: 512Mi
- CPU: 1

To adjust:

```bash
gcloud run services update gradient-canvas-sync \
  --region us-central1 \
  --min-instances 1 \
  --max-instances 20 \
  --memory 1Gi \
  --cpu 2
```

## Cost Management

To keep costs at $0/month:
- Keep min-instances at 0
- Use free tier: 2M requests/month
- Keep memory ≤ 512Mi
- Monitor usage in Cloud Console

## Troubleshooting

### Deployment Fails

```bash
# Check build logs
gcloud builds list --limit 5
gcloud builds log <BUILD_ID>
```

### Service Not Starting

```bash
# Check service logs for startup errors
gcloud run services logs read gradient-canvas-sync --region us-central1 --limit 50
```

### OAuth Not Working

1. Verify redirect URIs match exactly
2. Check that secrets are set correctly:
   ```bash
   gcloud secrets versions access latest --secret=google-client-id
   ```

## Rollback

```bash
# List revisions
gcloud run revisions list --service gradient-canvas-sync --region us-central1

# Rollback to previous revision
gcloud run services update-traffic gradient-canvas-sync \
  --region us-central1 \
  --to-revisions <PREVIOUS_REVISION>=100
```

## Custom Domain (Optional)

```bash
# Map custom domain
gcloud run domain-mappings create \
  --service gradient-canvas-sync \
  --domain sync.yourdomain.com \
  --region us-central1
```

Then update DNS with the provided records.

---

**You're all set! Your Canvas-Google sync is now running in production.**

Access it at your Cloud Run URL and start syncing grades automatically!
