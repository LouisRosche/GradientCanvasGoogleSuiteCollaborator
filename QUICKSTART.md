# Quick Start Guide

Get Canvas-Google Sync running in 5 minutes!

## For Local Development

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Set Up Environment

```bash
# Copy environment templates
cp .env.example .env
cp frontend/.env.example frontend/.env

# Edit .env and add your Google OAuth credentials
# You can get these from: https://console.cloud.google.com/apis/credentials
nano .env
```

### 3. Start Development Servers

```bash
# Terminal 1 - Backend
npm run dev:backend

# Terminal 2 - Frontend
npm run dev:frontend
```

Open http://localhost:5173

## For Production (Google Cloud)

### One-Line Deploy

```bash
./deploy.sh
```

Or manually:

```bash
gcloud run deploy gradient-canvas-sync \
  --source . \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated
```

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed instructions.

## First Use

1. **Sign in with Google**
2. **Add Canvas token** (Get from Canvas → Account → Settings → New Access Token)
3. **Create sync config**:
   - Enter Google Sheet ID
   - Select sheet and columns
   - Select Canvas course and assignment
   - Test and save

Done! Grades will sync automatically every 15 minutes.

## Common Use Cases

### Use Case 1: Google Form Assignment

1. Create Google Form for assignment
2. Link to Google Sheet (Form → Responses → Create Spreadsheet)
3. Create Canvas assignment
4. In sync dashboard: Map sheet to Canvas assignment
5. Students submit → Auto-synced to Canvas!

### Use Case 2: Manual Grade Entry in Sheets

1. Create Google Sheet with columns: Email, Grade
2. Enter student emails and grades
3. Create Canvas assignment
4. Map sheet to Canvas assignment
5. Grades sync automatically

### Use Case 3: Multiple Submissions

1. Use Google Form with timestamp
2. Configure sync to use latest submission
3. Students can resubmit - latest grade syncs

## Need Help?

- See [README.md](README.md) for full documentation
- See [DEPLOYMENT.md](DEPLOYMENT.md) for deployment details
- Check logs: `gcloud run services logs read gradient-canvas-sync --region us-central1`

## Architecture

```
Students → Google Forms → Google Sheets → This System → Canvas Gradebook
                                              ↑
                                         Teacher Dashboard
                                         (Monitor & Configure)
```

That's it! You're ready to automate your grade syncing.
