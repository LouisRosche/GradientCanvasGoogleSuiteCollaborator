# Quick Start Guide

Get up and running with the Personalized Learning Platform in under 30 minutes!

## Prerequisites

- Google Cloud account (free tier works)
- Google account with Sheets access
- Canvas LMS account with API token
- Node.js 18+ installed

## 1. Clone & Install (2 min)

```bash
cd personalized-learning-mvp
cd backend && npm install
```

## 2. Create Google Sheets (10 min)

Create these 5 sheets from our templates:

### Sheet 1: Student Profiles
Copy this template: [Student Profiles Template](#)

Header row:
```
Student ID | Name | Email | Grade Level | Academic Strengths | Growth Areas | Learning Style | Interests | Cultural Identity Markers | Current Pathway ID | Progress Percentage | Last Assessment Date | Next Milestone | Created At
```

### Sheet 2: Pathway Templates
Copy our sample: `samples/pathway-community-garden.json`

Convert JSON to sheet format or use manual entry.

### Sheet 3-5: Quick Setup
- **Content Library**: Resource catalog
- **Progress Tracking**: Auto-populated by system
- **Cultural Contexts**: Identity adaptations

**Get Sheet IDs** from URLs:
`https://docs.google.com/spreadsheets/d/[THIS-IS-THE-ID]/edit`

## 3. Google Cloud Setup (5 min)

```bash
# Create project
gcloud projects create my-learning-platform

# Enable APIs
gcloud services enable sheets.googleapis.com
gcloud services enable firestore.googleapis.com
gcloud services enable run.googleapis.com

# Create Firestore database
gcloud firestore databases create --region=us-central
```

## 4. OAuth Setup (5 min)

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. APIs & Services → Credentials
3. Create OAuth 2.0 Client ID
4. Add redirect: `http://localhost:8080/api/auth/google/callback`
5. Copy Client ID and Secret

## 5. Configure Environment (3 min)

```bash
cp backend/.env.example backend/.env
nano backend/.env
```

Fill in:
```env
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
STUDENT_PROFILES_SHEET_ID=your-sheet-id
PATHWAY_TEMPLATES_SHEET_ID=your-sheet-id
CONTENT_LIBRARY_SHEET_ID=your-sheet-id
PROGRESS_TRACKING_SHEET_ID=your-sheet-id
CULTURAL_CONTEXTS_SHEET_ID=your-sheet-id
```

## 6. Run Locally (1 min)

```bash
cd backend
npm run dev
```

Access at `http://localhost:8080`

## 7. Get Canvas Token (2 min)

1. Login to Canvas
2. Account → Settings
3. "+ New Access Token"
4. Copy token (save securely!)

## 8. First Test (5 min)

1. Access app at `http://localhost:8080`
2. Login with Google
3. Enter Canvas token
4. View available pathways
5. Assign pathway to test student

## Next Steps

✅ Add student profiles to Google Sheet
✅ Create your first custom pathway
✅ Deploy to production (see [SETUP.md](./SETUP.md))

## Troubleshooting

**Google Sheets access denied?**
→ Ensure OAuth account has edit access to all 5 sheets

**Canvas API error?**
→ Verify token is valid and domain is correct

**Port already in use?**
→ Change PORT in `.env` file

## Need Help?

- Full setup guide: [SETUP.md](./SETUP.md)
- Architecture details: [ARCHITECTURE.md](./ARCHITECTURE.md)
- Implementation guide: [IMPLEMENTATION_GUIDE.md](./IMPLEMENTATION_GUIDE.md)

---

**Estimated Total Time**: 30 minutes from zero to running locally!
