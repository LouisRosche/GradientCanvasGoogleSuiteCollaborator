# Personalized Learning Platform - Setup Guide

This guide will walk you through setting up the personalized branching learning platform from scratch.

## Prerequisites

- Google Cloud account (free tier works!)
- Google Workspace account (for Sheets/Forms/Drive)
- Canvas LMS account with API access
- Node.js 18+ installed locally
- Git installed

## Step 1: Clone and Install

```bash
# Clone the repository
cd personalized-learning-mvp

# Install dependencies
npm install
cd backend && npm install
cd ../frontend && npm install
```

## Step 2: Set Up Google Cloud

### Create Project

```bash
gcloud projects create your-project-id --name="Personalized Learning"
gcloud config set project your-project-id
```

### Enable APIs

```bash
gcloud services enable sheets.googleapis.com
gcloud services enable drive.googleapis.com
gcloud services enable firestore.googleapis.com
gcloud services enable run.googleapis.com
```

### Set Up OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Navigate to "APIs & Services" > "Credentials"
3. Click "Create Credentials" > "OAuth 2.0 Client ID"
4. Application type: "Web application"
5. Authorized redirect URIs:
   - `http://localhost:8080/api/auth/google/callback` (dev)
   - `https://your-app-url/api/auth/google/callback` (prod)
6. Save Client ID and Client Secret

### Initialize Firestore

```bash
gcloud firestore databases create --region=us-central
```

## Step 3: Create Google Sheets Backend

You need to create 5 Google Sheets that serve as your backend database:

### 1. Student Profiles Sheet

Create a new Google Sheet with these columns:

| Student ID | Name | Email | Grade Level | Academic Strengths | Growth Areas | Learning Style | Interests | Cultural Identity Markers | Current Pathway ID | Progress Percentage | Last Assessment Date | Next Milestone | Created At |
|------------|------|-------|-------------|-------------------|--------------|----------------|-----------|--------------------------|-------------------|-------------------|---------------------|---------------|-----------|

**Example Row:**
```
12345 | Jane Smith | jane@school.edu | 7 | math, science | writing | visual | robotics, music | {"ethnicities":["latinx"],"region":"urban"} | pathway-001 | 45 | 2024-10-15 | Complete Module 2 | 2024-09-01
```

### 2. Pathway Templates Sheet

| Pathway ID | Pathway Name | Description | Grade Levels | Subject Integration | Prerequisite Skills | Learning Objectives | Modules | Estimated Duration | Cultural Contexts | Difficulty Level | Created By | Created At |
|------------|--------------|-------------|--------------|-------------------|-------------------|-------------------|---------|-------------------|------------------|---------------|-----------|-----------|

**Example Row:**
```
pathway-001 | Community Garden Project | Cross-disciplinary project connecting math, science, and ELA through community garden planning | 6-8 | math,science,ela | basic-measurement,plant-biology-intro | [see JSON structure] | [see JSON structure] | 4 | urban,suburban,latinx,african-american | 3 | teacher@school.edu | 2024-09-01
```

**Sample Modules JSON** (for Modules column):
```json
[
  {
    "moduleId": "module-001",
    "title": "Research & Planning",
    "description": "Investigate community needs and plan garden layout",
    "subjects": ["ela", "social-studies"],
    "durationDays": 5,
    "activities": [
      {
        "id": "activity-001",
        "title": "Community Needs Survey",
        "type": "research",
        "subject": "ela",
        "description": "Survey community members about their food access needs",
        "instructions": "Create a 10-question survey using Google Forms. Interview at least 10 community members. Analyze results and identify patterns.",
        "resources": [
          {
            "id": "res-001",
            "title": "Survey Design Guide",
            "type": "article",
            "url": "https://example.com/survey-guide",
            "description": "Best practices for creating effective surveys",
            "culturalContextTags": [],
            "difficultyLevel": 2
          }
        ],
        "deliverable": "Survey summary document",
        "culturallyRelevantPrompts": {
          "urban": "Focus on how a community garden could address food deserts in your neighborhood",
          "suburban": "Explore how gardens can build community connections",
          "rural": "Connect with local farmers to learn sustainable practices"
        },
        "scaffoldingLevel": 2,
        "pointsPossible": 100,
        "estimatedMinutes": 180
      }
    ],
    "branchPoint": {
      "condition": "student_choice",
      "options": [
        {"path": "module-002a", "label": "Urban Garden Focus", "description": "Design a city garden"},
        {"path": "module-002b", "label": "School Garden Focus", "description": "Design a school garden"}
      ]
    },
    "sequenceOrder": 1
  }
]
```

### 3. Content Library Sheet

| Resource ID | Title | Type | Subject Tags | Grade Level | Difficulty | Cultural Context Tags | Interest Tags | URL or Drive Link | Description |
|-------------|-------|------|--------------|-------------|------------|---------------------|--------------|------------------|-------------|

**Example Rows:**
```
res-001 | Urban Farming Guide | article | science,social-studies | 7 | 2 | urban,latinx | gardening,sustainability | https://example.com/urban-farming | Comprehensive guide to starting urban gardens
res-002 | Measurement in Gardening | video | math | 6-8 | 1 | all | math,gardening | https://youtube.com/watch?v=example | Video on using measurement in garden planning
```

### 4. Progress Tracking Sheet

| ID | Student ID | Pathway ID | Module ID | Activity ID | Status | Start Date | Completion Date | Score | Attempts | Time Spent | Feedback Received | Next Recommended Activity | Created At |
|----|-----------|-----------|-----------|------------|--------|-----------|----------------|-------|----------|-----------|------------------|--------------------------|-----------|

**Example Row:**
```
prog-001 | 12345 | pathway-001 | module-001 | activity-001 | completed | 2024-10-01 | 2024-10-05 | 92 | 1 | 180 | Great work on survey design! | activity-002 | 2024-10-01
```

### 5. Cultural Contexts Sheet

| Context ID | Identity Marker | Value | Content Adaptations | Example References | Representation Resources |
|-----------|----------------|-------|-------------------|-------------------|------------------------|

**Example Row:**
```
ctx-001 | ethnicity | latinx | {"mathProblems":{"currency":"include_pesos","scenarios":"mercado_shopping,quinceañera_planning"},"scienceExamples":{"highlight":"latinx_scientists","caseStudies":"central_american_biodiversity"},"elaTexts":{"authors":"include_latinx_voices","themes":"immigration,family,code-switching"}} | Latinx scientists,authors | [Drive folder link]
```

**Get Sheet IDs:**
Each sheet's ID is in its URL: `https://docs.google.com/spreadsheets/d/[SHEET_ID]/edit`

## Step 4: Configure Environment Variables

Create `backend/.env`:

```bash
# Copy example
cp backend/.env.example backend/.env

# Edit with your values
nano backend/.env
```

Fill in:
```env
PORT=8080
NODE_ENV=development

GOOGLE_CLOUD_PROJECT_ID=your-project-id
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:8080/api/auth/google/callback

# Your Google Sheets IDs
STUDENT_PROFILES_SHEET_ID=your-student-profiles-sheet-id
PATHWAY_TEMPLATES_SHEET_ID=your-pathway-templates-sheet-id
CONTENT_LIBRARY_SHEET_ID=your-content-library-sheet-id
PROGRESS_TRACKING_SHEET_ID=your-progress-tracking-sheet-id
CULTURAL_CONTEXTS_SHEET_ID=your-cultural-contexts-sheet-id

DEFAULT_CANVAS_DOMAIN=gradient.instructure.com
FRONTEND_URL=http://localhost:5173

JWT_SECRET=your-random-secret-here
SESSION_SECRET=your-random-secret-here
```

## Step 5: Get Canvas API Token

1. Log into Canvas
2. Go to Account > Settings
3. Scroll to "Approved Integrations"
4. Click "+ New Access Token"
5. Purpose: "Personalized Learning Platform"
6. Generate Token
7. Save it securely (you'll enter it in the app later)

## Step 6: Run Locally

```bash
# Terminal 1: Start backend
cd backend
npm run dev

# Terminal 2: Start frontend
cd frontend
npm run dev
```

Access the app at `http://localhost:5173`

## Step 7: Initial Data Setup

### Create Your First Pathway

1. Fill in the Pathway Templates sheet with at least one pathway
2. Use the JSON structure provided above for modules
3. Start simple - 2-3 modules with 2-3 activities each

### Add Student Profiles

Option A: Manual entry in Google Sheets
Option B: Import from Canvas roster (feature to be implemented)

## Step 8: Deploy to Google Cloud

```bash
# Build
npm run build

# Deploy
gcloud run deploy personalized-learning \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars="NODE_ENV=production,GOOGLE_CLOUD_PROJECT_ID=your-project-id"

# Set secrets
gcloud secrets create google-client-secret --data-file=- < secret.txt
gcloud run services update personalized-learning \
  --update-secrets=GOOGLE_CLIENT_SECRET=google-client-secret:latest
```

## Step 9: Test the System

1. **Login**: Sign in with Google OAuth
2. **Add Canvas Token**: Enter your Canvas API token
3. **View Dashboard**: See available pathways
4. **Assign Pathway**: Assign a pathway to a student
5. **Check Canvas**: Verify module appears in Canvas course

## Troubleshooting

### Google Sheets Access Denied
- Ensure the OAuth account has edit access to all 5 sheets
- Check that Sheets API is enabled in Google Cloud

### Canvas API Errors
- Verify Canvas token is valid
- Check Canvas domain is correct
- Ensure you have teacher/admin permissions in Canvas

### Firestore Errors
- Verify Firestore is initialized: `gcloud firestore databases describe`
- Check IAM permissions for Cloud Run service account

## Next Steps

1. **Add More Pathways**: Create diverse learning pathways
2. **Build Content Library**: Populate resources with curated content
3. **Invite Teachers**: Share access to educator dashboard
4. **Pilot with Students**: Start with small cohort
5. **Gather Feedback**: Iterate based on student/teacher experience

## Support

- Documentation: See [ARCHITECTURE.md](./ARCHITECTURE.md)
- Issues: Create GitHub issue with details
- Community: Join discussions

## Sample Data Templates

Want to get started quickly? Download our sample data:
- [Sample Pathways](./samples/pathway-templates-sample.csv)
- [Sample Content Library](./samples/content-library-sample.csv)
- [Sample Cultural Contexts](./samples/cultural-contexts-sample.csv)
