/**
 * Analytics Service
 *
 * Provides insights and analytics:
 * - Student progress analytics
 * - Pathway effectiveness
 * - Cohort-level statistics
 * - Intervention recommendations
 */

import { GoogleSheetsBackendService } from './google-sheets-backend.service';
import { StudentProfileService } from './student-profile.service';
import {
  StudentAnalytics,
  ProgressRecord,
  StudentProfile,
  Milestone,
  ServiceResponse,
  Subject,
} from '../types';

export class AnalyticsService {
  constructor(
    private sheetsService: GoogleSheetsBackendService,
    private profileService: StudentProfileService,
    private progressTrackingSheetId: string
  ) {}

  /**
   * Generate comprehensive analytics for a student
   */
  async getStudentAnalytics(
    studentId: string,
    pathwayId?: string
  ): Promise<ServiceResponse<StudentAnalytics>> {
    try {
      // Get student profile
      const profileResponse = await this.profileService.getProfile(studentId);
      if (!profileResponse.success || !profileResponse.data) {
        return {
          success: false,
          error: 'Student profile not found',
          timestamp: new Date(),
        };
      }

      const profile = profileResponse.data;

      // Get progress records
      const progressRecords = await this.sheetsService.getStudentProgress(
        this.progressTrackingSheetId,
        studentId,
        pathwayId
      );

      // Calculate metrics
      const analytics = this.calculateStudentAnalytics(profile, progressRecords);

      return {
        success: true,
        data: analytics,
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to generate analytics: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Calculate student analytics from profile and progress data
   */
  private calculateStudentAnalytics(
    profile: StudentProfile,
    progressRecords: ProgressRecord[]
  ): StudentAnalytics {
    // Filter completed records
    const completedRecords = progressRecords.filter((r) => r.status === 'completed');

    // Overall progress (percentage of activities completed)
    const totalActivities = progressRecords.length;
    const completedActivities = completedRecords.length;
    const overallProgress =
      totalActivities > 0 ? (completedActivities / totalActivities) * 100 : 0;

    // Completion rate
    const completionRate = overallProgress;

    // Average score
    const scoresWithValues = completedRecords.filter((r) => r.score !== undefined);
    const averageScore =
      scoresWithValues.length > 0
        ? scoresWithValues.reduce((sum, r) => sum + r.score!, 0) / scoresWithValues.length
        : 0;

    // Time on task (total minutes)
    const timeOnTask = progressRecords.reduce(
      (sum, r) => sum + r.timeSpentMinutes,
      0
    );

    // Strength growth (score improvement per subject)
    const strengthGrowth = this.calculateStrengthGrowth(progressRecords);

    // Gap closure (improvement in growth areas)
    const gapClosure = this.calculateGapClosure(profile, progressRecords);

    // Engagement score (based on optional completions, time spent, attempts)
    const engagementScore = this.calculateEngagementScore(progressRecords);

    // Last active
    const lastActive =
      completedRecords.length > 0
        ? completedRecords[completedRecords.length - 1].completionDate!
        : profile.createdAt;

    // Milestones
    const milestones = this.identifyMilestones(profile, progressRecords);

    return {
      studentId: profile.studentId,
      pathwayId: profile.currentPathwayId || '',
      overallProgress,
      completionRate,
      averageScore,
      timeOnTask,
      strengthGrowth,
      gapClosure,
      engagementScore,
      lastActive,
      milestones,
    };
  }

  /**
   * Calculate strength growth per subject
   */
  private calculateStrengthGrowth(
    progressRecords: ProgressRecord[]
  ): Record<Subject, number> {
    const growth: Record<string, number> = {};

    // Group by module/activity and track score trends
    // This is a simplified version - in production, you'd track more sophisticated growth metrics

    const subjects: Subject[] = ['math', 'science', 'ela', 'social-studies', 'arts', 'pe'];

    subjects.forEach((subject) => {
      // Filter records related to this subject (simplified - would need subject tagging)
      const subjectRecords = progressRecords.filter(
        (r) => r.status === 'completed' && r.score !== undefined
      );

      if (subjectRecords.length > 0) {
        const firstScore = subjectRecords[0].score || 0;
        const lastScore = subjectRecords[subjectRecords.length - 1].score || 0;
        growth[subject] = lastScore - firstScore;
      } else {
        growth[subject] = 0;
      }
    });

    return growth as Record<Subject, number>;
  }

  /**
   * Calculate gap closure for growth areas
   */
  private calculateGapClosure(
    profile: StudentProfile,
    progressRecords: ProgressRecord[]
  ): Record<string, number> {
    const gapClosure: Record<string, number> = {};

    profile.growthAreas.forEach((gap) => {
      // Find records related to this gap area
      const gapRecords = progressRecords.filter(
        (r) => r.status === 'completed' && r.score !== undefined
      );

      if (gapRecords.length >= 2) {
        const firstScore = gapRecords[0].score || 0;
        const lastScore = gapRecords[gapRecords.length - 1].score || 0;
        const improvement = lastScore - firstScore;

        // Closure percentage: how much they've improved toward mastery (90)
        const closurePercentage = Math.min(100, (improvement / (90 - firstScore)) * 100);
        gapClosure[gap] = closurePercentage;
      } else {
        gapClosure[gap] = 0;
      }
    });

    return gapClosure;
  }

  /**
   * Calculate engagement score
   */
  private calculateEngagementScore(progressRecords: ProgressRecord[]): number {
    if (progressRecords.length === 0) return 0;

    let score = 50; // Base score

    // Factor 1: Completion rate
    const completionRate =
      (progressRecords.filter((r) => r.status === 'completed').length /
        progressRecords.length) *
      100;
    score += (completionRate - 50) * 0.3; // ±15 points based on completion

    // Factor 2: Average attempts (fewer is better, shows understanding)
    const avgAttempts =
      progressRecords.reduce((sum, r) => sum + r.attempts, 0) / progressRecords.length;
    if (avgAttempts <= 1.5) score += 15;
    else if (avgAttempts >= 3) score -= 15;

    // Factor 3: Time on task (compared to estimates)
    // This is simplified - in production, compare to estimated time per activity
    const avgTimeSpent =
      progressRecords.reduce((sum, r) => sum + r.timeSpentMinutes, 0) /
      progressRecords.length;
    if (avgTimeSpent > 60) score += 10; // Spending good time on tasks
    if (avgTimeSpent < 20) score -= 10; // Rushing through

    // Factor 4: Scores (higher scores = more engaged)
    const avgScore =
      progressRecords
        .filter((r) => r.score !== undefined)
        .reduce((sum, r) => sum + r.score!, 0) /
      progressRecords.filter((r) => r.score !== undefined).length;
    score += (avgScore - 70) * 0.2; // ±6 points based on scores

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Identify milestones achieved
   */
  private identifyMilestones(
    profile: StudentProfile,
    progressRecords: ProgressRecord[]
  ): Milestone[] {
    const milestones: Milestone[] = [];

    const completedRecords = progressRecords.filter((r) => r.status === 'completed');

    // First activity completed
    if (completedRecords.length >= 1) {
      milestones.push({
        id: 'first-activity',
        title: 'First Activity Completed',
        description: 'Completed your first learning activity!',
        achievedDate: completedRecords[0].completionDate!,
      });
    }

    // Module completion milestones
    const uniqueModules = new Set(completedRecords.map((r) => r.moduleId));
    if (uniqueModules.size >= 1) {
      milestones.push({
        id: 'first-module',
        title: 'Module Master',
        description: 'Completed your first full module!',
        achievedDate: completedRecords.find((r) => r.status === 'completed')!
          .completionDate!,
      });
    }

    // High score milestone
    const highScores = completedRecords.filter((r) => r.score && r.score >= 90);
    if (highScores.length >= 3) {
      milestones.push({
        id: 'high-achiever',
        title: 'High Achiever',
        description: 'Scored 90% or above on 3 assignments!',
        achievedDate: highScores[2].completionDate!,
      });
    }

    // Persistence milestone
    const multiAttempts = completedRecords.filter((r) => r.attempts >= 2);
    if (multiAttempts.length >= 2) {
      milestones.push({
        id: 'persistent',
        title: 'Persistent Learner',
        description: 'Kept trying until you succeeded!',
        achievedDate: multiAttempts[multiAttempts.length - 1].completionDate!,
      });
    }

    // Pathway completion
    if (profile.progressPercentage >= 100) {
      milestones.push({
        id: 'pathway-complete',
        title: 'Pathway Champion',
        description: 'Completed entire learning pathway!',
        achievedDate: completedRecords[completedRecords.length - 1].completionDate!,
      });
    }

    return milestones;
  }

  /**
   * Get cohort-level analytics
   */
  async getCohortAnalytics(
    studentIds: string[]
  ): Promise<
    ServiceResponse<{
      averageProgress: number;
      averageScore: number;
      completionRate: number;
      studentsNeedingSupport: string[];
      topPerformers: string[];
    }>
  > {
    try {
      const analyticsPromises = studentIds.map((id) =>
        this.getStudentAnalytics(id)
      );
      const results = await Promise.all(analyticsPromises);

      const successfulResults = results
        .filter((r) => r.success && r.data)
        .map((r) => r.data!);

      if (successfulResults.length === 0) {
        return {
          success: false,
          error: 'No student data available',
          timestamp: new Date(),
        };
      }

      const averageProgress =
        successfulResults.reduce((sum, a) => sum + a.overallProgress, 0) /
        successfulResults.length;

      const averageScore =
        successfulResults.reduce((sum, a) => sum + a.averageScore, 0) /
        successfulResults.length;

      const completionRate =
        successfulResults.reduce((sum, a) => sum + a.completionRate, 0) /
        successfulResults.length;

      // Students needing support (low scores or slow progress)
      const studentsNeedingSupport = successfulResults
        .filter((a) => a.averageScore < 70 || a.completionRate < 50)
        .map((a) => a.studentId);

      // Top performers
      const topPerformers = successfulResults
        .filter((a) => a.averageScore >= 85 && a.completionRate >= 80)
        .sort((a, b) => b.averageScore - a.averageScore)
        .slice(0, 5)
        .map((a) => a.studentId);

      return {
        success: true,
        data: {
          averageProgress,
          averageScore,
          completionRate,
          studentsNeedingSupport,
          topPerformers,
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to generate cohort analytics: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Generate intervention recommendations for a student
   */
  async getInterventionRecommendations(
    studentId: string
  ): Promise<
    ServiceResponse<{
      needsIntervention: boolean;
      priority: 'low' | 'medium' | 'high' | 'urgent';
      recommendations: string[];
    }>
  > {
    try {
      const analyticsResponse = await this.getStudentAnalytics(studentId);

      if (!analyticsResponse.success || !analyticsResponse.data) {
        return {
          success: false,
          error: 'Failed to get student analytics',
          timestamp: new Date(),
        };
      }

      const analytics = analyticsResponse.data;
      const recommendations: string[] = [];
      let priority: 'low' | 'medium' | 'high' | 'urgent' = 'low';
      let needsIntervention = false;

      // Check various indicators
      if (analytics.averageScore < 60) {
        needsIntervention = true;
        priority = 'urgent';
        recommendations.push(
          'Student is consistently scoring below 60%. Immediate 1-on-1 support needed.'
        );
        recommendations.push(
          'Consider reducing assignment complexity and increasing scaffolding.'
        );
      } else if (analytics.averageScore < 70) {
        needsIntervention = true;
        priority = priority === 'urgent' ? 'urgent' : 'high';
        recommendations.push(
          'Student scores are below proficiency. Schedule check-in to identify gaps.'
        );
      }

      if (analytics.completionRate < 50) {
        needsIntervention = true;
        priority = priority === 'urgent' ? 'urgent' : 'high';
        recommendations.push(
          'Low completion rate suggests engagement issues. Check in with student about barriers.'
        );
      }

      if (analytics.engagementScore < 40) {
        needsIntervention = true;
        priority = priority === 'urgent' || priority === 'high' ? priority : 'medium';
        recommendations.push(
          'Low engagement detected. Content may not be connecting to student interests.'
        );
        recommendations.push('Consider pathway adjustment to better align with interests.');
      }

      // Check for stagnation
      const daysSinceLastActive = Math.floor(
        (Date.now() - analytics.lastActive.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (daysSinceLastActive > 7) {
        needsIntervention = true;
        priority = priority === 'urgent' || priority === 'high' ? priority : 'medium';
        recommendations.push(
          `Student hasn't completed activities in ${daysSinceLastActive} days. Reach out to re-engage.`
        );
      }

      if (!needsIntervention) {
        recommendations.push('Student is progressing well. Continue monitoring.');
      }

      return {
        success: true,
        data: {
          needsIntervention,
          priority,
          recommendations,
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to generate recommendations: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }
}
