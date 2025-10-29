// ============================================================================
// PERSONALIZED LEARNING PLATFORM - TYPE DEFINITIONS
// ============================================================================

// ----------------------------------------------------------------------------
// Student Profile Types
// ----------------------------------------------------------------------------

export interface StudentProfile {
  studentId: string;           // Canvas student ID
  name: string;
  email: string;
  gradeLevel: number;          // 6-8 for middle school
  academicStrengths: string[]; // ['math', 'science']
  growthAreas: string[];       // ['writing', 'reading-comprehension']
  learningStyle: LearningStyle;
  interests: string[];         // ['robotics', 'music', 'basketball']
  culturalIdentityMarkers: CulturalIdentity;
  currentPathwayId?: string;
  progressPercentage: number;  // 0-100
  lastAssessmentDate?: Date;
  nextMilestone?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type LearningStyle = 'visual' | 'auditory' | 'kinesthetic' | 'reading' | 'mixed';

export interface CulturalIdentity {
  ethnicities?: string[];      // ['latinx', 'african-american']
  languages?: string[];         // ['english', 'spanish']
  region?: string;              // 'urban', 'suburban', 'rural'
  interests?: string[];         // ['hip-hop', 'soccer', 'cooking']
  [key: string]: any;           // Extensible for additional markers
}

// ----------------------------------------------------------------------------
// Learning Pathway Types
// ----------------------------------------------------------------------------

export interface Pathway {
  pathwayId: string;
  name: string;
  description: string;
  gradeLevels: [number, number]; // [min, max] e.g., [6, 8]
  subjectIntegration: Subject[];
  prerequisiteSkills: string[];
  learningObjectives: LearningObjective[];
  modules: Module[];
  estimatedDurationWeeks: number;
  culturalContextTags: string[];
  difficultyLevel: 1 | 2 | 3 | 4 | 5;
  createdBy: string;            // Teacher ID
  createdAt: Date;
  updatedAt: Date;
}

export type Subject = 'math' | 'science' | 'ela' | 'social-studies' | 'arts' | 'pe' | 'other';

export interface LearningObjective {
  id: string;
  subject: Subject;
  description: string;
  standard?: string;            // e.g., "CCSS.MATH.CONTENT.7.G.A.1"
  bloomLevel: BloomLevel;
}

export type BloomLevel = 'remember' | 'understand' | 'apply' | 'analyze' | 'evaluate' | 'create';

export interface Module {
  moduleId: string;
  title: string;
  description: string;
  subjects: Subject[];
  durationDays: number;
  activities: Activity[];
  branchPoint?: BranchPoint;
  unlockCriteria?: UnlockCriteria;
  sequenceOrder: number;
}

export interface Activity {
  id: string;
  title: string;
  type: ActivityType;
  subject: Subject;
  description: string;
  instructions: string;
  resources: Resource[];
  deliverable: string;
  culturallyRelevantPrompts: Record<string, string>; // Context-specific prompts
  scaffoldingLevel: 1 | 2 | 3;  // 1 = low support, 3 = high support
  pointsPossible: number;
  estimatedMinutes: number;
}

export type ActivityType =
  | 'research'
  | 'project'
  | 'discussion'
  | 'quiz'
  | 'video'
  | 'reading'
  | 'writing'
  | 'problem-solving'
  | 'presentation'
  | 'reflection';

export interface Resource {
  id: string;
  title: string;
  type: 'article' | 'video' | 'simulation' | 'worksheet' | 'tool' | 'example';
  url?: string;
  driveId?: string;
  description: string;
  culturalContextTags: string[];
  difficultyLevel: 1 | 2 | 3;
}

export interface BranchPoint {
  condition: 'student_choice' | 'performance_based' | 'interest_based';
  options: BranchOption[];
}

export interface BranchOption {
  path: string;                 // Next module ID
  label: string;
  description: string;
  criteria?: string;            // For performance/interest-based branching
}

export interface UnlockCriteria {
  type: 'completion' | 'score' | 'time' | 'teacher_approval';
  value?: number | string;
}

// ----------------------------------------------------------------------------
// Assignment Generation Types
// ----------------------------------------------------------------------------

export interface AssignmentTemplate {
  activity: Activity;
  studentProfile: StudentProfile;
  culturalContext: CulturalContext;
  adaptiveDifficulty: number;   // Calculated based on performance
}

export interface GeneratedAssignment {
  canvasAssignmentId?: string;  // Populated after Canvas creation
  title: string;
  description: string;          // Personalized HTML content
  instructions: string;
  pointsPossible: number;
  dueDate: Date;
  submissionTypes: string[];
  rubric?: Rubric;
  resources: Resource[];
  studentId: string;
  pathwayId: string;
  moduleId: string;
  activityId: string;
  createdAt: Date;
}

export interface Rubric {
  criteria: RubricCriterion[];
  totalPoints: number;
}

export interface RubricCriterion {
  description: string;
  points: number;
  levels: RubricLevel[];
}

export interface RubricLevel {
  label: string;              // 'Exemplary', 'Proficient', 'Developing', 'Beginning'
  points: number;
  description: string;
}

// ----------------------------------------------------------------------------
// Cultural Relevance Types
// ----------------------------------------------------------------------------

export interface CulturalContext {
  contextId: string;
  identityMarker: string;     // 'latinx', 'african-american', 'urban', etc.
  value: string;
  contentAdaptations: ContentAdaptation;
  exampleReferences: string[];
  representationResources: Resource[];
}

export interface ContentAdaptation {
  mathProblems?: {
    currency?: string;
    scenarios?: string;
  };
  scienceExamples?: {
    highlight?: string;
    caseStudies?: string;
  };
  elaTexts?: {
    authors?: string;
    themes?: string;
  };
  socialStudies?: {
    perspectives?: string;
    historicalFigures?: string;
  };
  [key: string]: any;
}

// ----------------------------------------------------------------------------
// Progress Tracking Types
// ----------------------------------------------------------------------------

export interface ProgressRecord {
  id: string;
  studentId: string;
  pathwayId: string;
  moduleId: string;
  activityId: string;
  status: ProgressStatus;
  startDate?: Date;
  completionDate?: Date;
  score?: number;
  attempts: number;
  timeSpentMinutes: number;
  feedbackReceived?: string;
  nextRecommendedActivity?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type ProgressStatus = 'not_started' | 'in_progress' | 'completed' | 'needs_support';

export interface StudentAnalytics {
  studentId: string;
  pathwayId: string;
  overallProgress: number;      // 0-100
  completionRate: number;       // 0-100
  averageScore: number;         // 0-100
  timeOnTask: number;           // Total minutes
  strengthGrowth: Record<Subject, number>; // Score improvement per subject
  gapClosure: Record<string, number>;      // Skill gap improvements
  engagementScore: number;      // 0-100 based on optional completions
  lastActive: Date;
  milestones: Milestone[];
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  achievedDate: Date;
  badgeUrl?: string;
}

// ----------------------------------------------------------------------------
// Canvas Integration Types
// ----------------------------------------------------------------------------

export interface CanvasModule {
  id?: number;
  name: string;
  position: number;
  unlock_at?: string;
  require_sequential_progress?: boolean;
  publish_final_grade?: boolean;
  published?: boolean;
}

export interface CanvasAssignment {
  id?: number;
  name: string;
  description: string;
  points_possible: number;
  grading_type: 'points' | 'pass_fail' | 'percent' | 'letter_grade';
  submission_types: string[];
  due_at?: string;
  lock_at?: string;
  unlock_at?: string;
  published: boolean;
  assignment_group_id?: number;
}

export interface CanvasModuleItem {
  id?: number;
  module_id: number;
  type: 'Assignment' | 'Quiz' | 'File' | 'Page' | 'Discussion' | 'ExternalUrl' | 'ExternalTool';
  content_id: number;
  title: string;
  position: number;
  indent: number;
  completion_requirement?: {
    type: 'must_view' | 'must_submit' | 'must_contribute' | 'min_score';
    min_score?: number;
  };
}

export interface CanvasSubmission {
  id: number;
  assignment_id: number;
  user_id: number;
  submitted_at?: string;
  score?: number;
  grade?: string;
  workflow_state: 'submitted' | 'unsubmitted' | 'graded' | 'pending_review';
  late: boolean;
  missing: boolean;
  seconds_late?: number;
}

// ----------------------------------------------------------------------------
// API Request/Response Types
// ----------------------------------------------------------------------------

export interface CreateProfileRequest {
  studentId: string;
  name: string;
  email: string;
  gradeLevel: number;
  initialAssessmentData?: Partial<StudentProfile>;
}

export interface AssignPathwayRequest {
  studentId: string;
  pathwayId: string;
  startDate?: Date;
  customizations?: PathwayCustomization;
}

export interface PathwayCustomization {
  skipModules?: string[];       // Module IDs to skip
  adjustedDifficulty?: number;  // -1, 0, +1
  culturalFocus?: string[];     // Emphasized cultural contexts
}

export interface GenerateAssignmentRequest {
  studentId: string;
  activityId: string;
  dueInDays?: number;
  deliverToCanvas?: boolean;
}

export interface SyncProgressRequest {
  studentId: string;
  pathwayId?: string;           // If omitted, sync all pathways
  forceRefresh?: boolean;
}

export interface AnalyticsRequest {
  studentId?: string;
  pathwayId?: string;
  cohortId?: string;
  dateRange?: {
    start: Date;
    end: Date;
  };
}

// ----------------------------------------------------------------------------
// Google Sheets Backend Types
// ----------------------------------------------------------------------------

export interface SheetConfig {
  spreadsheetId: string;
  sheetName: string;
  range?: string;               // A1 notation, e.g., 'A1:Z1000'
}

export interface SheetRow {
  [columnName: string]: string | number | boolean | null;
}

// ----------------------------------------------------------------------------
// Service Response Types
// ----------------------------------------------------------------------------

export interface ServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: Date;
}

export interface PathwayMatch {
  pathway: Pathway;
  matchScore: number;           // 0-100
  reasons: string[];            // Why this pathway was selected
}

export interface AdaptiveRecommendation {
  nextActivity: Activity;
  reasoning: string;
  scaffoldingAdjustment?: 'increase' | 'decrease' | 'none';
  alternativeActivities?: Activity[];
}

// ----------------------------------------------------------------------------
// Database Types (Firestore)
// ----------------------------------------------------------------------------

export interface Teacher {
  id: string;
  email: string;
  name: string;
  googleAccessToken: string;
  googleRefreshToken: string;
  canvasAccessToken: string;
  canvasDomain: string;
  courses: string[];            // Canvas course IDs
  createdAt: Date;
  lastLoginAt: Date;
}

export interface PathwayAssignment {
  id: string;
  studentId: string;
  pathwayId: string;
  teacherId: string;
  courseId: string;             // Canvas course ID
  startDate: Date;
  expectedEndDate: Date;
  status: 'active' | 'paused' | 'completed' | 'abandoned';
  currentModuleId: string;
  completedModules: string[];
  customizations: PathwayCustomization;
  createdAt: Date;
  updatedAt: Date;
}

export interface SyncLog {
  id: string;
  type: 'progress_sync' | 'assignment_delivery' | 'analytics_update';
  status: 'running' | 'success' | 'failed';
  startedAt: Date;
  completedAt?: Date;
  recordsProcessed: number;
  errors: string[];
  metadata?: Record<string, any>;
}
