/**
 * Adaptive Learning Service
 *
 * Real-time adaptation engine that:
 * - Analyzes student work as it's submitted
 * - Generates personalized feedback instantly
 * - Adapts difficulty dynamically
 * - Provides just-in-time scaffolding
 * - Predicts and prevents learning gaps
 */

import { VertexAIService, SubmissionAnalysis, PersonalizedFeedback } from './vertex-ai.service';
import { MasteryPathOrchestratorService } from './mastery-path-orchestrator.service';
import { GoogleSheetsBackendService } from './google-sheets-backend.service';
import { StudentProfileService } from './student-profile.service';
import { ProgressSyncService } from './progress-sync.service';
import { ServiceResponse } from '../types';

export interface AdaptiveResponse {
  immediateFeedback: PersonalizedFeedback;
  nextContent: string;
  difficulty: 'easier' | 'same' | 'harder';
  scaffold?: any;
  interventionAlert?: {
    trigger: boolean;
    reason: string;
    recommendations: string[];
  };
}

export interface RealTimeAdaptation {
  studentId: string;
  currentActivity: string;
  adaptations: Adaptation[];
  nextRecommended: string;
  predictedStruggle?: string;
}

export interface Adaptation {
  timestamp: Date;
  type: 'difficulty' | 'scaffolding' | 'pacing' | 'content';
  before: any;
  after: any;
  reason: string;
  aiConfidence: number;
}

export class AdaptiveLearningService {
  constructor(
    private vertexAI: VertexAIService,
    private sheetsService: GoogleSheetsBackendService,
    private profileService: StudentProfileService,
    private progressSync: ProgressSyncService,
    private studentProfilesSheetId: string,
    private progressTrackingSheetId: string
  ) {}

  /**
   * Analyze submission in real-time and provide immediate adaptive response
   */
  async analyzeAndAdapt(
    studentId: string,
    submission: {
      activityId: string;
      content: string;
      attemptNumber: number;
      timeSpent: number;
    },
    rubric: any
  ): Promise<ServiceResponse<AdaptiveResponse>> {
    try {
      // 1. Get student profile
      const profileResponse = await this.profileService.getProfile(studentId);
      if (!profileResponse.success || !profileResponse.data) {
        return {
          success: false,
          error: 'Student profile not found',
          timestamp: new Date(),
        };
      }

      const profile = profileResponse.data;

      // 2. Get previous submissions for context
      const progressRecords = await this.sheetsService.getStudentProgress(
        this.progressTrackingSheetId,
        studentId
      );

      const previousSubmissions = progressRecords
        .filter((r) => r.activityId === submission.activityId)
        .slice(0, 5); // Last 5 attempts

      // 3. AI analyzes the submission
      const analysis: SubmissionAnalysis = await this.vertexAI.analyzeSubmission(
        submission.content,
        rubric,
        profile,
        {
          previousSubmissions,
          attemptNumber: submission.attemptNumber,
          timeSpent: submission.timeSpent,
        }
      );

      // 4. Generate personalized feedback
      const feedback: PersonalizedFeedback = await this.vertexAI.generateFeedback(
        submission.content,
        rubric,
        profile,
        profile.growthAreas
      );

      // 5. Determine next content difficulty
      const nextDifficulty = this.determineNextDifficulty(
        analysis,
        submission.attemptNumber,
        profile
      );

      // 6. Generate scaffold if student is struggling
      let scaffold = null;
      if (
        analysis.understandingScore < 70 ||
        submission.attemptNumber >= 2
      ) {
        const scaffolds = await this.vertexAI.generateScaffold(
          submission.content,
          previousSubmissions.map((s) => ({
            attempt: s.attempts,
            score: s.score,
            timeSpent: s.timeSpentMinutes,
          })),
          profile
        );
        scaffold = scaffolds[0]; // Return most relevant scaffold
      }

      // 7. Check if intervention is needed
      const interventionAlert = this.shouldAlertTeacher(
        analysis,
        submission.attemptNumber,
        profile
      );

      // 8. Update student profile with new insights
      await this.updateProfileFromAnalysis(studentId, analysis);

      // 9. Record progress
      await this.progressSync.recordProgress(
        studentId,
        profile.currentPathwayId || '',
        'current-module',
        submission.activityId,
        analysis.understandingScore >= 70 ? 'completed' : 'in_progress',
        analysis.understandingScore,
        submission.timeSpent
      );

      return {
        success: true,
        data: {
          immediateFeedback: feedback,
          nextContent: this.determineNextContent(analysis, nextDifficulty),
          difficulty: nextDifficulty,
          scaffold,
          interventionAlert,
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Adaptive analysis failed: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Provide just-in-time support as student works (e.g., on Canvas quiz)
   */
  async provideJustInTimeSupport(
    studentId: string,
    currentProblem: string,
    studentAttempt: string,
    errors: string[]
  ): Promise<ServiceResponse<any>> {
    try {
      const profileResponse = await this.profileService.getProfile(studentId);
      if (!profileResponse.success) {
        return profileResponse as any;
      }

      const profile = profileResponse.data!;

      // AI generates contextual hints
      const scaffolds = await this.vertexAI.generateScaffold(
        currentProblem,
        [{ attempt: studentAttempt, errors }],
        profile
      );

      return {
        success: true,
        data: {
          hints: scaffolds.filter((s) => s.type === 'hint'),
          visualAids: scaffolds.filter((s) => s.type === 'visual'),
          examples: scaffolds.filter((s) => s.type === 'example'),
          encouragement: 'You\'re on the right track! Keep going.',
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Just-in-time support failed: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Predict and prevent learning gaps before they widen
   */
  async predictAndPrevent(
    studentId: string,
    upcomingTopics: string[]
  ): Promise<ServiceResponse<{
    predictions: any[];
    preventativeMeasures: string[];
  }>> {
    try {
      const profileResponse = await this.profileService.getProfile(studentId);
      if (!profileResponse.success) {
        return profileResponse as any;
      }

      const profile = profileResponse.data!;

      // Get recent performance
      const progressRecords = await this.sheetsService.getStudentProgress(
        this.progressTrackingSheetId,
        studentId
      );

      const recentScores = progressRecords
        .filter((r) => r.score !== undefined)
        .slice(0, 10)
        .map((r) => r.score!);

      // Calculate learning velocity
      const learningVelocity =
        recentScores.length > 1
          ? (recentScores[0] - recentScores[recentScores.length - 1]) /
            recentScores.length
          : 0;

      // AI predicts future struggles
      const prediction = await this.vertexAI.predictLearningPath(
        studentId,
        recentScores,
        learningVelocity,
        {
          avgTimeOnTask: progressRecords.reduce((sum, r) => sum + r.timeSpentMinutes, 0) /
            progressRecords.length,
          completionRate:
            (progressRecords.filter((r) => r.status === 'completed').length /
              progressRecords.length) *
            100,
        },
        upcomingTopics
      );

      // Generate preventative measures
      const preventativeMeasures: string[] = [];

      for (const struggle of prediction.likelyStruggles) {
        preventativeMeasures.push(
          `Before ${struggle.topic}: ${struggle.preemptiveScaffold}`
        );
      }

      return {
        success: true,
        data: {
          predictions: prediction.likelyStruggles,
          preventativeMeasures,
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Prediction failed: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Generate next personalized content on-demand
   */
  async generateNextContent(
    studentId: string,
    topic: string,
    basedOnPerformance: boolean = true
  ): Promise<ServiceResponse<any>> {
    try {
      const profileResponse = await this.profileService.getProfile(studentId);
      if (!profileResponse.success) {
        return profileResponse as any;
      }

      const profile = profileResponse.data!;

      // Determine scaffolding level based on recent performance
      let scaffoldingLevel = 3; // Default medium

      if (basedOnPerformance) {
        const progressRecords = await this.sheetsService.getStudentProgress(
          this.progressTrackingSheetId,
          studentId
        );

        const recentAvg =
          progressRecords
            .filter((r) => r.score !== undefined)
            .slice(0, 3)
            .reduce((sum, r) => sum + r.score!, 0) /
          Math.max(1, progressRecords.filter((r) => r.score !== undefined).slice(0, 3).length);

        if (recentAvg < 70) scaffoldingLevel = 5; // High support
        else if (recentAvg > 85) scaffoldingLevel = 2; // Low support
      }

      // AI generates personalized content
      const content = await this.vertexAI.generateContent(
        topic,
        {
          ...profile,
          currentLevel: scaffoldingLevel === 5 ? 'struggling' : 'on grade level',
        },
        scaffoldingLevel,
        ['instructions', 'examples', 'practice', 'scaffolds']
      );

      // Apply cultural relevance
      const culturalAdaptation = await this.vertexAI.adaptCulturally(
        JSON.stringify(content),
        profile
      );

      return {
        success: true,
        data: {
          ...content,
          culturalAdaptations: culturalAdaptation,
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Content generation failed: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Track real-time adaptations made for a student
   */
  async trackAdaptations(
    studentId: string,
    timeRange: { start: Date; end: Date }
  ): Promise<ServiceResponse<Adaptation[]>> {
    try {
      // Get progress records in time range
      const allProgress = await this.sheetsService.getStudentProgress(
        this.progressTrackingSheetId,
        studentId
      );

      const inRange = allProgress.filter(
        (r) =>
          r.createdAt >= timeRange.start && r.createdAt <= timeRange.end
      );

      const adaptations: Adaptation[] = [];

      // Analyze score trends to detect difficulty adaptations
      for (let i = 1; i < inRange.length; i++) {
        const prev = inRange[i - 1];
        const curr = inRange[i];

        // Detect difficulty changes
        if (prev.score && curr.score) {
          if (prev.score < 70 && curr.score >= 70) {
            adaptations.push({
              timestamp: curr.createdAt,
              type: 'difficulty',
              before: 'struggling',
              after: 'on track',
              reason: 'Student showed improvement, increased challenge',
              aiConfidence: 0.85,
            });
          }
        }

        // Detect pacing changes
        const prevPace = prev.timeSpentMinutes;
        const currPace = curr.timeSpentMinutes;

        if (currPace > prevPace * 1.5) {
          adaptations.push({
            timestamp: curr.createdAt,
            type: 'pacing',
            before: `${prevPace} min`,
            after: `${currPace} min`,
            reason: 'Student taking more time, may need additional support',
            aiConfidence: 0.75,
          });
        }
      }

      return {
        success: true,
        data: adaptations,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to track adaptations: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  // ========================================================================
  // PRIVATE HELPER METHODS
  // ========================================================================

  private determineNextDifficulty(
    analysis: SubmissionAnalysis,
    attemptNumber: number,
    profile: any
  ): 'easier' | 'same' | 'harder' {
    // If understanding is high and first attempt, make harder
    if (analysis.understandingScore >= 90 && attemptNumber === 1) {
      return 'harder';
    }

    // If struggling after multiple attempts, make easier
    if (analysis.understandingScore < 70 && attemptNumber >= 2) {
      return 'easier';
    }

    // If AI specifically recommends
    if (analysis.nextDifficultyLevel) {
      return analysis.nextDifficultyLevel;
    }

    return 'same';
  }

  private determineNextContent(
    analysis: SubmissionAnalysis,
    difficulty: 'easier' | 'same' | 'harder'
  ): string {
    if (difficulty === 'easier') {
      return 'scaffolded-practice';
    } else if (difficulty === 'harder') {
      return 'enrichment-challenge';
    } else {
      return 'next-grade-level-content';
    }
  }

  private shouldAlertTeacher(
    analysis: SubmissionAnalysis,
    attemptNumber: number,
    profile: any
  ): { trigger: boolean; reason: string; recommendations: string[] } | undefined {
    // Alert if student is consistently struggling
    if (analysis.understandingScore < 60 && attemptNumber >= 3) {
      return {
        trigger: true,
        reason: `${profile.name} has attempted this 3+ times with score <60%`,
        recommendations: [
          'Schedule 1-on-1 check-in',
          'Review prerequisite concepts',
          'Consider switching to support track',
        ],
      };
    }

    // Alert if student has serious misconceptions
    if (analysis.misconceptions.length >= 3) {
      return {
        trigger: true,
        reason: `${profile.name} has ${analysis.misconceptions.length} misconceptions`,
        recommendations: [
          'Address misconceptions directly',
          'Use concrete examples',
          'Check for prior knowledge gaps',
        ],
      };
    }

    return undefined;
  }

  private async updateProfileFromAnalysis(
    studentId: string,
    analysis: SubmissionAnalysis
  ): Promise<void> {
    // Update strengths if demonstrated
    for (const strength of analysis.strengths) {
      // Extract subject/skill from strength description
      // This is simplified - in production, use NLP to extract skills
      const skill = strength.toLowerCase().includes('math')
        ? 'math'
        : strength.toLowerCase().includes('writing')
        ? 'writing'
        : null;

      if (skill) {
        await this.profileService.updateStrengths(studentId, skill as any, 85);
      }
    }

    // Update growth areas if struggling
    for (const weakness of analysis.weaknesses) {
      const skill = weakness.split(' ')[0].toLowerCase();
      await this.profileService.updateGrowthAreas(studentId, skill, 65);
    }
  }
}
