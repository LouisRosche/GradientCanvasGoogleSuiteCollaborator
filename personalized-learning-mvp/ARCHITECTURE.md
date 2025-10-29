# System Architecture

## Overview

The Personalized Branching Learning Platform uses a three-tier architecture:

1. **Presentation Layer**: Canvas LMS (student-facing)
2. **Logic Layer**: Node.js/TypeScript orchestration engine
3. **Data Layer**: Google Suite backend

## Data Flow

```
┌──────────────┐
│   Student    │
│  (Canvas)    │
└──────┬───────┘
       │ Interacts with assignments
       ▼
┌──────────────────────────────────────────┐
│     Orchestration Engine (Node.js)       │
│                                          │
│  ┌────────────────────────────────────┐ │
│  │   Profile Analyzer                 │ │
│  │  - Assess strengths/gaps           │ │
│  │  - Identify interests              │ │
│  └────────────┬───────────────────────┘ │
│               ▼                          │
│  ┌────────────────────────────────────┐ │
│  │   Pathway Selector                 │ │
│  │  - Match student to pathway        │ │
│  │  - Determine branch points         │ │
│  └────────────┬───────────────────────┘ │
│               ▼                          │
│  ┌────────────────────────────────────┐ │
│  │   Assignment Generator             │ │
│  │  - Create personalized content     │ │
│  │  - Integrate cross-subject tasks   │ │
│  │  - Apply cultural relevance        │ │
│  └────────────┬───────────────────────┘ │
│               ▼                          │
│  ┌────────────────────────────────────┐ │
│  │   Canvas Orchestrator              │ │
│  │  - Create modules                  │ │
│  │  - Deliver assignments             │ │
│  │  - Track completion                │ │
│  └────────────┬───────────────────────┘ │
└───────────────┼──────────────────────────┘
                │
                ▼ Read/Write
┌──────────────────────────────────────────┐
│    Google Suite Backend                  │
│                                          │
│  📊 Student Profiles (Sheets)           │
│  📊 Pathway Templates (Sheets)          │
│  📊 Content Library (Sheets)            │
│  📊 Progress Tracking (Sheets)          │
│  📝 Interest Surveys (Forms)            │
│  📝 Self-Assessments (Forms)            │
│  📄 Content Templates (Docs)            │
│  💾 Resource Library (Drive)            │
└──────────────────────────────────────────┘
```

## Core Components

### 1. Student Profile System

**Data Model** (Google Sheets: "Student Profiles"):
```
Columns:
- Student ID (Canvas)
- Name
- Email
- Grade Level
- Academic Strengths (comma-separated subjects)
- Growth Areas (comma-separated skills)
- Learning Style (Visual/Auditory/Kinesthetic/Reading)
- Interests (comma-separated topics)
- Cultural Identity Markers (JSON)
- Current Pathway ID
- Progress Percentage
- Last Assessment Date
- Next Milestone
```

**Profile Analyzer Service**:
- Reads student data from Google Sheets
- Calculates readiness scores per subject
- Identifies optimal entry points for pathways
- Updates profile based on Canvas completion data

### 2. Learning Pathway Engine

**Data Model** (Google Sheets: "Pathway Templates"):
```
Columns:
- Pathway ID
- Pathway Name
- Grade Levels (min-max)
- Subject Integration (Math+Science+ELA, etc.)
- Prerequisite Skills (comma-separated)
- Learning Objectives (JSON array)
- Modules (JSON array with branch points)
- Estimated Duration (weeks)
- Cultural Contexts (comma-separated tags)
- Difficulty Level (1-5)
```

**Module Structure** (JSON):
```json
{
  "module_id": "community-garden-m1",
  "title": "Planning Your Community Garden",
  "subjects": ["math", "science", "ela"],
  "duration_days": 5,
  "activities": [
    {
      "id": "activity-1",
      "title": "Research Community Needs",
      "type": "research",
      "subject": "ela",
      "description": "Survey your community...",
      "resources": ["google-form-id", "article-links"],
      "deliverable": "survey-summary-doc",
      "culturally_relevant_prompts": {
        "urban": "Focus on rooftop gardens...",
        "suburban": "Interview local gardeners...",
        "rural": "Connect with local farmers..."
      }
    }
  ],
  "branch_point": {
    "condition": "student_choice",
    "options": [
      {"path": "urban-focus", "label": "City Garden"},
      {"path": "school-focus", "label": "School Garden"},
      {"path": "home-focus", "label": "Home Garden"}
    ]
  }
}
```

**Pathway Selector Logic**:
1. Read student profile strengths/gaps
2. Query pathway templates matching criteria
3. Filter by prerequisites met
4. Rank by interest alignment
5. Select best-fit pathway
6. Identify starting module

### 3. Assignment Generator

**Content Library** (Google Sheets: "Content Library"):
```
Columns:
- Resource ID
- Title
- Type (article, video, activity, project)
- Subject Tags (multi-select)
- Grade Level
- Difficulty
- Cultural Context Tags
- Interest Tags
- URL or Drive Link
- Description
```

**Generation Process**:
1. Receive module template from pathway
2. Query content library for matching resources
3. Apply cultural relevance filter based on student profile
4. Generate Canvas assignment with:
   - Personalized title
   - Instructions with student's name and context
   - Scaffolded rubric based on readiness
   - Linked resources
   - Due date based on pathway timeline
5. Attach to appropriate Canvas module

### 4. Canvas Orchestrator

**Canvas API Integration**:

**Module Creation**:
```typescript
POST /api/v1/courses/:course_id/modules
{
  "module": {
    "name": "Community Garden - Planning Phase",
    "unlock_at": "2024-11-01T00:00:00Z",
    "require_sequential_progress": true
  }
}
```

**Assignment Creation**:
```typescript
POST /api/v1/courses/:course_id/assignments
{
  "assignment": {
    "name": "[Student Name]'s Community Research",
    "description": "<personalized_content>",
    "points_possible": 100,
    "grading_type": "points",
    "submission_types": ["online_upload"],
    "published": true
  }
}
```

**Module Item Creation**:
```typescript
POST /api/v1/courses/:course_id/modules/:module_id/items
{
  "module_item": {
    "type": "Assignment",
    "content_id": assignment_id,
    "completion_requirement": {
      "type": "must_submit"
    }
  }
}
```

**Progress Tracking**:
```typescript
GET /api/v1/courses/:course_id/students/submissions
// Parse completion data
// Update Google Sheets progress tracker
// Trigger next module unlock if criteria met
```

### 5. Analytics Engine

**Progress Tracking** (Google Sheets: "Progress Tracking"):
```
Columns:
- Student ID
- Pathway ID
- Module ID
- Activity ID
- Status (not_started/in_progress/completed)
- Start Date
- Completion Date
- Score
- Attempts
- Time Spent (minutes)
- Feedback Received
- Next Recommended Activity
```

**Metrics Calculated**:
- Completion rate per pathway
- Average time per module
- Strength area growth
- Gap closure rate
- Engagement score (based on optional completions)
- Cross-subject connection quality

**Adaptive Logic**:
```typescript
if (student.score < 70 && student.attempts >= 2) {
  // Provide scaffolding resource
  insertScaffoldActivity();
  reduceNextTaskComplexity();
} else if (student.score > 90 && student.timeSpent < avgTime) {
  // Student ready for challenge
  unlockEnrichmentPath();
  increaseNextTaskComplexity();
}
```

### 6. Cultural Relevance System

**Cultural Context Data** (Google Sheets: "Cultural Contexts"):
```
Columns:
- Context ID
- Identity Marker (ethnicity, language, region, etc.)
- Value
- Content Adaptations (JSON)
- Example References
- Representation Resources (Drive links)
```

**Adaptation Rules**:
```json
{
  "context_id": "latinx-urban",
  "adaptations": {
    "math_problems": {
      "currency": "include_pesos",
      "scenarios": "mercado_shopping,_quinceañera_planning"
    },
    "science_examples": {
      "highlight": "latinx_scientists",
      "case_studies": "central_american_biodiversity"
    },
    "ela_texts": {
      "authors": "include_latinx_voices",
      "themes": "immigration,_family,_code-switching"
    }
  }
}
```

## Security & Privacy

### Authentication Flow
1. Educator logs in via Google OAuth
2. System requests Canvas API token
3. Student data accessed only via authorized accounts
4. No student PII stored outside Google Suite/Canvas

### Data Protection
- Google Sheets protected with restricted access
- Firestore security rules enforce teacher-student boundaries
- Canvas API tokens encrypted in Secret Manager
- Activity logs scrubbed of PII

### FERPA Compliance
- Student data not shared across unauthorized contexts
- Parent consent workflow for profile data collection
- Data retention policies enforced
- Export/delete student data on request

## Scalability

### Current MVP Capacity
- 100 students per educator
- 20 active pathways
- Real-time sync every 5 minutes
- Google Sheets supports up to 5M cells

### Scale-Out Strategy
- Partition sheets by cohort/semester
- Implement caching layer (Redis)
- Queue system for assignment generation (Cloud Tasks)
- Read replicas for analytics queries

## Technology Decisions

| Component | Technology | Rationale |
|-----------|-----------|-----------|
| Backend | Node.js + TypeScript | Async I/O for API calls, type safety |
| Frontend | React + TypeScript | Component reusability, strong typing |
| Data Layer | Google Sheets | Educator-friendly, no DB admin needed |
| LMS | Canvas | Rich API, module system, widespread adoption |
| Deployment | Google Cloud Run | Serverless, auto-scaling, free tier |
| Auth | Google OAuth 2.0 | SSO with Google Suite, secure |

## API Design

### REST Endpoints

**Student Profiles**:
- `GET /api/profiles/:studentId` - Fetch student profile
- `POST /api/profiles` - Create new profile
- `PUT /api/profiles/:studentId` - Update profile
- `POST /api/profiles/:studentId/assess` - Trigger assessment analysis

**Pathways**:
- `GET /api/pathways` - List all pathway templates
- `GET /api/pathways/:pathwayId` - Get pathway details
- `POST /api/pathways/:pathwayId/assign` - Assign pathway to student
- `GET /api/pathways/:pathwayId/students/:studentId/progress` - Get progress

**Assignments**:
- `POST /api/assignments/generate` - Generate personalized assignment
- `POST /api/assignments/:assignmentId/deliver` - Push to Canvas
- `GET /api/assignments/:studentId/next` - Get next assignment in pathway

**Analytics**:
- `GET /api/analytics/students/:studentId` - Individual progress
- `GET /api/analytics/pathways/:pathwayId` - Pathway effectiveness
- `GET /api/analytics/cohort/:cohortId` - Cohort-level insights

## Deployment Architecture

```
Google Cloud Project: [your-project-id]

├── Cloud Run Service: "personalized-learning-engine"
│   ├── Container: Node.js app
│   ├── Environment: Production
│   ├── Min Instances: 0
│   ├── Max Instances: 10
│   └── Memory: 1GB
│
├── Firestore Database
│   ├── Collection: teachers
│   ├── Collection: student-profiles-cache
│   ├── Collection: pathway-assignments
│   └── Collection: sync-logs
│
├── Secret Manager
│   ├── google-oauth-client-secret
│   ├── canvas-api-tokens (per teacher)
│   └── jwt-secret
│
└── Cloud Scheduler
    ├── Job: sync-progress (every 5 min)
    ├── Job: generate-analytics (daily)
    └── Job: refresh-tokens (hourly)
```

## Development Workflow

1. **Local Development**:
   ```bash
   npm run dev:backend  # Port 8080
   npm run dev:frontend # Port 5173
   ```

2. **Testing**:
   ```bash
   npm test              # Unit tests
   npm run test:e2e      # End-to-end tests
   ```

3. **Deployment**:
   ```bash
   npm run deploy        # Builds and deploys to Cloud Run
   ```

## Monitoring

- **Cloud Logging**: All API requests and errors
- **Cloud Monitoring**: Service health, latency, error rates
- **Custom Metrics**: Student engagement, pathway completion rates
- **Alerts**: Failed syncs, API errors, slow queries

## Next Steps

See [DEVELOPMENT.md](./DEVELOPMENT.md) for contribution guidelines and feature roadmap.
