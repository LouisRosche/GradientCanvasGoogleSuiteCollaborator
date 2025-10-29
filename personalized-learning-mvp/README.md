# Personalized Branching Learning Platform MVP

## Vision

A transformative learning platform that empowers middle school scholars to own their educational journey through personalized, culturally-relevant, cross-disciplinary learning experiences.

## Core Philosophy

- **Strength-Based**: Leverage what students do well to build confidence
- **Gap-Filling**: Address learning gaps through personalized pathways
- **De-Siloed**: Break down subject barriers with authentic, integrated tasks
- **Culturally Relevant**: Connect learning to students' lived experiences
- **Student-Owned**: Learners drive their own educational journeys

## Architecture

### Canvas (Front-End Learning Platform)
- Student-facing interface for all learning activities
- Personalized modules and assignments
- Progress tracking and feedback
- Peer collaboration spaces

### Google Suite (Backend Intelligence)
- **Google Sheets**: Student profiles, pathway configurations, analytics
- **Google Forms**: Interest surveys, self-assessments, reflections
- **Google Docs**: Dynamic content templates
- **Google Drive**: Curated resource library

### Orchestration Engine (Node.js/TypeScript)
- Analyzes student profiles (strengths, gaps, interests)
- Selects appropriate learning pathways
- Generates personalized Canvas modules
- Delivers adaptive assignments
- Tracks progress and adjusts pathways
- Provides educator insights

## Key Features

### 1. Student Learning Profiles
Each student has a dynamic profile tracking:
- **Academic Strengths**: Subject areas where they excel
- **Growth Areas**: Skills/concepts needing development
- **Learning Preferences**: Visual, kinesthetic, auditory, etc.
- **Interests**: Topics that motivate and engage them
- **Cultural Background**: Identity markers for relevant content
- **Progress Data**: Real-time learning trajectory

### 2. Branching Learning Pathways
Pre-designed, customizable pathways that:
- Adapt based on student performance
- Integrate multiple subject areas
- Include choice points for student agency
- Connect to real-world applications
- Feature culturally diverse perspectives

### 3. Adaptive Assignment Delivery
The system:
- Matches assignments to student readiness
- Scaffolds complex tasks appropriately
- Provides just-in-time resources
- Adjusts difficulty based on performance
- Celebrates growth and mastery

### 4. Cross-Subject Integration (De-Siloing)
Example: "Community Garden Project"
- **Math**: Budget planning, area calculations, data analysis
- **Science**: Plant biology, soil composition, ecosystems
- **ELA**: Research, persuasive writing, documentation
- **Social Studies**: Food justice, community organizing
- **Arts**: Garden design, documentation photography

### 5. Cultural Relevance Engine
Content customization based on:
- Student identity markers
- Community context
- Interest alignment
- Representation in examples
- Language considerations

## MVP Components

### Backend Services (`/backend`)
- `student-profile.service.ts` - Profile management
- `pathway.service.ts` - Learning pathway logic
- `assignment-generator.service.ts` - Dynamic assignment creation
- `analytics.service.ts` - Progress tracking and insights
- `canvas-orchestrator.service.ts` - Canvas API integration
- `google-suite-backend.service.ts` - Google Suite data layer

### Google Sheets Templates
- **Student Profiles Sheet**: Track all student data
- **Pathway Templates Sheet**: Pre-configured learning journeys
- **Content Library Sheet**: Tagged resources and activities
- **Progress Tracking Sheet**: Real-time student progress
- **Cultural Context Sheet**: Identity markers and preferences

### Frontend Dashboard (`/frontend`)
- **Educator View**: Manage pathways, monitor students, adjust settings
- **Analytics View**: Visualize student growth and pathway effectiveness
- **Configuration View**: Set up new pathways and customize content

## Sample User Journey

### For Students (in Canvas):
1. Complete interest survey and self-assessment
2. Receive personalized learning module
3. Navigate through branching content with choice points
4. Complete culturally-relevant, cross-subject tasks
5. Receive adaptive feedback and next steps
6. Track own progress toward mastery goals

### For Educators (in Dashboard):
1. Upload student roster and initial assessment data
2. Configure learning pathways with subject integration
3. Set cultural relevance preferences
4. Monitor student progress in real-time
5. Receive alerts for students needing support
6. Adjust pathways based on analytics

## Technology Stack

- **Backend**: Node.js, TypeScript, Express
- **Frontend**: React, TypeScript, Vite
- **Canvas Integration**: Canvas REST API, Canvas LMS
- **Google Suite**: Sheets API, Forms API, Docs API, Drive API
- **Database**: Google Firestore (profiles, logs, cache)
- **Deployment**: Google Cloud Run
- **Authentication**: Google OAuth 2.0

## Getting Started

See [SETUP.md](./SETUP.md) for detailed installation and configuration instructions.

## Roadmap

### Phase 1 (MVP - Current)
- [x] Student profile management
- [x] Basic pathway engine
- [x] Canvas assignment delivery
- [x] Google Sheets backend integration
- [x] Simple analytics dashboard

### Phase 2
- [ ] Advanced pathway branching logic
- [ ] AI-powered content recommendations
- [ ] Peer collaboration features
- [ ] Parent/guardian portal
- [ ] Multi-language support

### Phase 3
- [ ] Mobile app
- [ ] Gamification elements
- [ ] Portfolio builder
- [ ] Community sharing platform
- [ ] Advanced analytics and predictive modeling

## Contributing

This platform is designed to be educator-driven and community-centered. Contributions welcome!

## License

MIT License - See LICENSE file for details
