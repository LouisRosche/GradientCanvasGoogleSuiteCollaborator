/**
 * Student Profile Service
 *
 * Manages student learning profiles including:
 * - Profile creation and updates
 * - Strength/gap analysis
 * - Interest tracking
 * - Cultural identity management
 * - Assessment integration
 */

import { v4 as uuidv4 } from 'uuid';
import { GoogleSheetsBackendService } from './google-sheets-backend.service';
import {
  StudentProfile,
  CreateProfileRequest,
  ServiceResponse,
  Subject,
  LearningStyle,
  CulturalIdentity,
} from '../types';

export class StudentProfileService {
  constructor(
    private sheetsService: GoogleSheetsBackendService,
    private studentProfilesSheetId: string
  ) {}

  /**
   * Create a new student profile
   */
  async createProfile(request: CreateProfileRequest): Promise<ServiceResponse<StudentProfile>> {
    try {
      const profile: StudentProfile = {
        studentId: request.studentId,
        name: request.name,
        email: request.email,
        gradeLevel: request.gradeLevel,
        academicStrengths: request.initialAssessmentData?.academicStrengths || [],
        growthAreas: request.initialAssessmentData?.growthAreas || [],
        learningStyle: request.initialAssessmentData?.learningStyle || 'mixed',
        interests: request.initialAssessmentData?.interests || [],
        culturalIdentityMarkers: request.initialAssessmentData?.culturalIdentityMarkers || {},
        progressPercentage: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await this.sheetsService.addStudentProfile(this.studentProfilesSheetId, profile);

      return {
        success: true,
        data: profile,
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to create profile: ${error}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Get a student profile by ID
   */
  async getProfile(studentId: string): Promise<ServiceResponse<StudentProfile>> {
    try {
      const profile = await this.sheetsService.getStudentProfile(
        this.studentProfilesSheetId,
        studentId
      );

      if (!profile) {
        return {
          success: false,
          error: 'Profile not found',
          timestamp: new Date(),
        };
      }

      return {
        success: true,
        data: profile,
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to get profile: ${error}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Update a student profile
   */
  async updateProfile(
    studentId: string,
    updates: Partial<StudentProfile>
  ): Promise<ServiceResponse<StudentProfile>> {
    try {
      await this.sheetsService.updateStudentProfile(
        this.studentProfilesSheetId,
        studentId,
        updates
      );

      const updatedProfile = await this.sheetsService.getStudentProfile(
        this.studentProfilesSheetId,
        studentId
      );

      return {
        success: true,
        data: updatedProfile!,
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to update profile: ${error}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Update academic strengths based on performance data
   */
  async updateStrengths(
    studentId: string,
    subject: Subject,
    performanceScore: number
  ): Promise<void> {
    const profile = await this.sheetsService.getStudentProfile(
      this.studentProfilesSheetId,
      studentId
    );

    if (!profile) {
      throw new Error('Profile not found');
    }

    // If score is above 85, consider it a strength
    if (performanceScore >= 85 && !profile.academicStrengths.includes(subject)) {
      profile.academicStrengths.push(subject);

      // Remove from growth areas if present
      profile.growthAreas = profile.growthAreas.filter((area) => area !== subject);

      await this.sheetsService.updateStudentProfile(this.studentProfilesSheetId, studentId, {
        academicStrengths: profile.academicStrengths,
        growthAreas: profile.growthAreas,
      });
    }
  }

  /**
   * Update growth areas based on performance data
   */
  async updateGrowthAreas(
    studentId: string,
    skill: string,
    performanceScore: number
  ): Promise<void> {
    const profile = await this.sheetsService.getStudentProfile(
      this.studentProfilesSheetId,
      studentId
    );

    if (!profile) {
      throw new Error('Profile not found');
    }

    // If score is below 70, consider it a growth area
    if (performanceScore < 70 && !profile.growthAreas.includes(skill)) {
      profile.growthAreas.push(skill);

      await this.sheetsService.updateStudentProfile(this.studentProfilesSheetId, studentId, {
        growthAreas: profile.growthAreas,
      });
    } else if (performanceScore >= 85 && profile.growthAreas.includes(skill)) {
      // Remove from growth areas if improved significantly
      profile.growthAreas = profile.growthAreas.filter((area) => area !== skill);

      await this.sheetsService.updateStudentProfile(this.studentProfilesSheetId, studentId, {
        growthAreas: profile.growthAreas,
      });
    }
  }

  /**
   * Add interests to student profile
   */
  async addInterests(studentId: string, newInterests: string[]): Promise<void> {
    const profile = await this.sheetsService.getStudentProfile(
      this.studentProfilesSheetId,
      studentId
    );

    if (!profile) {
      throw new Error('Profile not found');
    }

    // Add new interests, avoiding duplicates
    const updatedInterests = [
      ...new Set([...profile.interests, ...newInterests]),
    ];

    await this.sheetsService.updateStudentProfile(this.studentProfilesSheetId, studentId, {
      interests: updatedInterests,
    });
  }

  /**
   * Update cultural identity markers
   */
  async updateCulturalIdentity(
    studentId: string,
    identityUpdates: Partial<CulturalIdentity>
  ): Promise<void> {
    const profile = await this.sheetsService.getStudentProfile(
      this.studentProfilesSheetId,
      studentId
    );

    if (!profile) {
      throw new Error('Profile not found');
    }

    const updatedIdentity = {
      ...profile.culturalIdentityMarkers,
      ...identityUpdates,
    };

    await this.sheetsService.updateStudentProfile(this.studentProfilesSheetId, studentId, {
      culturalIdentityMarkers: updatedIdentity,
    });
  }

  /**
   * Calculate readiness score for a subject based on profile
   * Returns 0-100 score
   */
  calculateReadiness(profile: StudentProfile, subject: Subject): number {
    let score = 50; // Base score

    // Boost if it's a strength
    if (profile.academicStrengths.includes(subject)) {
      score += 30;
    }

    // Reduce if it's a growth area
    if (profile.growthAreas.some((area) => area.includes(subject))) {
      score -= 20;
    }

    // Boost if related to interests (engagement factor)
    const subjectKeywords: Record<Subject, string[]> = {
      math: ['math', 'numbers', 'logic', 'puzzles'],
      science: ['science', 'experiments', 'nature', 'technology'],
      ela: ['reading', 'writing', 'stories', 'books'],
      'social-studies': ['history', 'geography', 'culture', 'politics'],
      arts: ['art', 'music', 'dance', 'theater', 'creative'],
      pe: ['sports', 'fitness', 'athletics'],
      other: [],
    };

    const keywords = subjectKeywords[subject] || [];
    const hasRelatedInterest = profile.interests.some((interest) =>
      keywords.some((keyword) => interest.toLowerCase().includes(keyword))
    );

    if (hasRelatedInterest) {
      score += 15;
    }

    // Clamp to 0-100
    return Math.max(0, Math.min(100, score));
  }

  /**
   * Get all students for a cohort (all students in the sheet)
   */
  async getAllProfiles(): Promise<ServiceResponse<StudentProfile[]>> {
    try {
      const profiles = await this.sheetsService.getAllStudentProfiles(
        this.studentProfilesSheetId
      );

      return {
        success: true,
        data: profiles,
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to get profiles: ${error}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Analyze a student's profile and provide recommendations
   */
  async analyzeProfile(studentId: string): Promise<{
    strengths: string[];
    growthAreas: string[];
    recommendations: string[];
    suggestedPathways: string[];
  }> {
    const profile = await this.sheetsService.getStudentProfile(
      this.studentProfilesSheetId,
      studentId
    );

    if (!profile) {
      throw new Error('Profile not found');
    }

    const recommendations: string[] = [];

    // Generate recommendations based on profile
    if (profile.growthAreas.length > 0) {
      recommendations.push(
        `Focus on scaffolded activities in: ${profile.growthAreas.join(', ')}`
      );
    }

    if (profile.academicStrengths.length > 0) {
      recommendations.push(
        `Leverage strengths in ${profile.academicStrengths[0]} to support growth in other areas`
      );
    }

    if (profile.interests.length > 0) {
      recommendations.push(
        `Incorporate interests (${profile.interests.slice(0, 3).join(', ')}) into learning activities`
      );
    }

    // Suggest pathway types based on profile
    const suggestedPathways: string[] = [];

    if (profile.academicStrengths.includes('math') && profile.academicStrengths.includes('science')) {
      suggestedPathways.push('STEM Project-Based Learning');
    }

    if (profile.interests.some((i) => ['art', 'music', 'creative'].includes(i.toLowerCase()))) {
      suggestedPathways.push('Arts-Integrated Cross-Disciplinary');
    }

    if (profile.culturalIdentityMarkers.region === 'urban') {
      suggestedPathways.push('Urban Community Action Projects');
    }

    return {
      strengths: profile.academicStrengths,
      growthAreas: profile.growthAreas,
      recommendations,
      suggestedPathways,
    };
  }
}
