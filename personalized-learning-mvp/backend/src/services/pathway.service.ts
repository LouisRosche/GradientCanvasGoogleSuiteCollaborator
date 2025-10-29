/**
 * Pathway Service
 *
 * Intelligent pathway selection and management:
 * - Match students to appropriate pathways
 * - Evaluate prerequisites
 * - Calculate pathway fit scores
 * - Manage pathway assignments
 * - Handle branching logic
 */

import { GoogleSheetsBackendService } from './google-sheets-backend.service';
import { StudentProfileService } from './student-profile.service';
import {
  Pathway,
  StudentProfile,
  PathwayMatch,
  Subject,
  Module,
  Activity,
  ServiceResponse,
  AssignPathwayRequest,
  PathwayAssignment,
} from '../types';

export class PathwayService {
  constructor(
    private sheetsService: GoogleSheetsBackendService,
    private profileService: StudentProfileService,
    private pathwayTemplatesSheetId: string
  ) {}

  /**
   * Find the best pathway match for a student
   */
  async findBestPathway(studentId: string): Promise<ServiceResponse<PathwayMatch>> {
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

      // Get all available pathways
      const pathways = await this.sheetsService.getAllPathways(this.pathwayTemplatesSheetId);

      // Score each pathway
      const matches: PathwayMatch[] = [];

      for (const pathway of pathways) {
        const match = this.scorePathwayMatch(profile, pathway);
        if (match.matchScore > 0) {
          matches.push(match);
        }
      }

      // Sort by match score (descending)
      matches.sort((a, b) => b.matchScore - a.matchScore);

      if (matches.length === 0) {
        return {
          success: false,
          error: 'No suitable pathways found',
          timestamp: new Date(),
        };
      }

      return {
        success: true,
        data: matches[0],
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to find pathway: ${error}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Get multiple pathway recommendations with scores
   */
  async getPathwayRecommendations(
    studentId: string,
    limit: number = 3
  ): Promise<ServiceResponse<PathwayMatch[]>> {
    try {
      const profileResponse = await this.profileService.getProfile(studentId);
      if (!profileResponse.success || !profileResponse.data) {
        return {
          success: false,
          error: 'Student profile not found',
          timestamp: new Date(),
        };
      }

      const profile = profileResponse.data;
      const pathways = await this.sheetsService.getAllPathways(this.pathwayTemplatesSheetId);

      const matches: PathwayMatch[] = pathways
        .map((pathway) => this.scorePathwayMatch(profile, pathway))
        .filter((match) => match.matchScore > 0)
        .sort((a, b) => b.matchScore - a.matchScore)
        .slice(0, limit);

      return {
        success: true,
        data: matches,
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to get recommendations: ${error}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Score how well a pathway matches a student's profile
   */
  private scorePathwayMatch(profile: StudentProfile, pathway: Pathway): PathwayMatch {
    let score = 0;
    const reasons: string[] = [];

    // 1. Grade level match (required)
    if (
      profile.gradeLevel < pathway.gradeLevels[0] ||
      profile.gradeLevel > pathway.gradeLevels[1]
    ) {
      return {
        pathway,
        matchScore: 0,
        reasons: ['Grade level mismatch'],
      };
    }

    score += 20;
    reasons.push('Appropriate grade level');

    // 2. Prerequisite skills check
    const meetsPrerequisites = pathway.prerequisiteSkills.every(
      (skill) =>
        profile.academicStrengths.some((strength) => skill.toLowerCase().includes(strength)) ||
        !profile.growthAreas.some((gap) => skill.toLowerCase().includes(gap))
    );

    if (!meetsPrerequisites) {
      score -= 30;
      reasons.push('Missing some prerequisite skills');
    } else {
      score += 15;
      reasons.push('Meets all prerequisites');
    }

    // 3. Subject alignment with strengths
    const strengthAlignment = pathway.subjectIntegration.filter((subject) =>
      profile.academicStrengths.includes(subject)
    ).length;

    score += strengthAlignment * 10;
    if (strengthAlignment > 0) {
      reasons.push(`Aligns with strengths in ${strengthAlignment} subject(s)`);
    }

    // 4. Growth area targeting
    const targetsGrowthAreas = pathway.subjectIntegration.some((subject) =>
      profile.growthAreas.some((gap) => gap.includes(subject))
    );

    if (targetsGrowthAreas) {
      score += 15;
      reasons.push('Addresses identified growth areas');
    }

    // 5. Interest alignment
    const interestAlignment = this.calculateInterestAlignment(profile.interests, pathway);
    score += interestAlignment;
    if (interestAlignment > 10) {
      reasons.push('Strong alignment with student interests');
    }

    // 6. Cultural relevance
    const culturalAlignment = this.calculateCulturalAlignment(
      profile.culturalIdentityMarkers,
      pathway
    );
    score += culturalAlignment;
    if (culturalAlignment > 0) {
      reasons.push('Culturally relevant content available');
    }

    // 7. Difficulty appropriateness
    const averageReadiness = this.calculateAverageReadiness(profile, pathway);
    const difficultyGap = Math.abs(pathway.difficultyLevel * 20 - averageReadiness);

    if (difficultyGap < 15) {
      score += 10;
      reasons.push('Appropriate difficulty level');
    } else if (difficultyGap > 30) {
      score -= 15;
      reasons.push('Difficulty may not be optimal');
    }

    // Clamp score to 0-100
    score = Math.max(0, Math.min(100, score));

    return {
      pathway,
      matchScore: score,
      reasons,
    };
  }

  /**
   * Calculate interest alignment between student and pathway
   */
  private calculateInterestAlignment(interests: string[], pathway: Pathway): number {
    if (interests.length === 0) return 0;

    let score = 0;

    // Check pathway modules for interest keywords
    for (const module of pathway.modules) {
      const moduleText = `${module.title} ${module.description}`.toLowerCase();

      for (const interest of interests) {
        if (moduleText.includes(interest.toLowerCase())) {
          score += 5;
        }
      }

      // Check activities
      for (const activity of module.activities) {
        const activityText = `${activity.title} ${activity.description}`.toLowerCase();
        for (const interest of interests) {
          if (activityText.includes(interest.toLowerCase())) {
            score += 3;
          }
        }
      }
    }

    return Math.min(score, 25); // Cap at 25 points
  }

  /**
   * Calculate cultural alignment
   */
  private calculateCulturalAlignment(
    culturalMarkers: any,
    pathway: Pathway
  ): number {
    let score = 0;

    // Check if pathway has cultural context tags matching student's markers
    const studentTags: string[] = [];

    if (culturalMarkers.ethnicities) {
      studentTags.push(...culturalMarkers.ethnicities);
    }
    if (culturalMarkers.region) {
      studentTags.push(culturalMarkers.region);
    }
    if (culturalMarkers.languages) {
      studentTags.push(...culturalMarkers.languages);
    }

    const matchingTags = pathway.culturalContextTags.filter((tag) =>
      studentTags.some((studentTag) => tag.toLowerCase().includes(studentTag.toLowerCase()))
    );

    score = matchingTags.length * 5;

    return Math.min(score, 15); // Cap at 15 points
  }

  /**
   * Calculate average readiness across pathway subjects
   */
  private calculateAverageReadiness(profile: StudentProfile, pathway: Pathway): number {
    const readinessScores = pathway.subjectIntegration.map((subject) =>
      this.profileService.calculateReadiness(profile, subject)
    );

    return readinessScores.reduce((sum, score) => sum + score, 0) / readinessScores.length;
  }

  /**
   * Get a specific pathway by ID
   */
  async getPathway(pathwayId: string): Promise<ServiceResponse<Pathway>> {
    try {
      const pathway = await this.sheetsService.getPathway(
        this.pathwayTemplatesSheetId,
        pathwayId
      );

      if (!pathway) {
        return {
          success: false,
          error: 'Pathway not found',
          timestamp: new Date(),
        };
      }

      return {
        success: true,
        data: pathway,
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to get pathway: ${error}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Get all available pathways
   */
  async getAllPathways(): Promise<ServiceResponse<Pathway[]>> {
    try {
      const pathways = await this.sheetsService.getAllPathways(this.pathwayTemplatesSheetId);

      return {
        success: true,
        data: pathways,
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to get pathways: ${error}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Get the next module in a pathway for a student
   */
  async getNextModule(
    pathwayId: string,
    completedModuleIds: string[]
  ): Promise<ServiceResponse<Module>> {
    try {
      const pathway = await this.sheetsService.getPathway(
        this.pathwayTemplatesSheetId,
        pathwayId
      );

      if (!pathway) {
        return {
          success: false,
          error: 'Pathway not found',
          timestamp: new Date(),
        };
      }

      // Sort modules by sequence order
      const sortedModules = [...pathway.modules].sort(
        (a, b) => a.sequenceOrder - b.sequenceOrder
      );

      // Find first incomplete module
      const nextModule = sortedModules.find(
        (module) => !completedModuleIds.includes(module.moduleId)
      );

      if (!nextModule) {
        return {
          success: false,
          error: 'All modules completed',
          timestamp: new Date(),
        };
      }

      return {
        success: true,
        data: nextModule,
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to get next module: ${error}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Handle branch point logic
   */
  async resolveBranchPoint(
    pathwayId: string,
    moduleId: string,
    studentId: string,
    choice?: string,
    performanceScore?: number
  ): Promise<ServiceResponse<string>> {
    // Get the module
    const pathwayResponse = await this.getPathway(pathwayId);
    if (!pathwayResponse.success || !pathwayResponse.data) {
      return {
        success: false,
        error: 'Pathway not found',
        timestamp: new Date(),
      };
    }

    const module = pathwayResponse.data.modules.find((m) => m.moduleId === moduleId);
    if (!module || !module.branchPoint) {
      return {
        success: false,
        error: 'No branch point found',
        timestamp: new Date(),
      };
    }

    const branchPoint = module.branchPoint;

    // Resolve based on condition type
    let selectedPath: string;

    switch (branchPoint.condition) {
      case 'student_choice':
        if (!choice) {
          return {
            success: false,
            error: 'Student choice required',
            timestamp: new Date(),
          };
        }
        const chosenOption = branchPoint.options.find((opt) => opt.path === choice);
        if (!chosenOption) {
          return {
            success: false,
            error: 'Invalid choice',
            timestamp: new Date(),
          };
        }
        selectedPath = chosenOption.path;
        break;

      case 'performance_based':
        if (performanceScore === undefined) {
          return {
            success: false,
            error: 'Performance score required',
            timestamp: new Date(),
          };
        }
        // Select path based on performance thresholds
        if (performanceScore >= 85) {
          selectedPath = branchPoint.options.find((opt) =>
            opt.label.toLowerCase().includes('advanced')
          )?.path || branchPoint.options[0].path;
        } else if (performanceScore < 70) {
          selectedPath = branchPoint.options.find((opt) =>
            opt.label.toLowerCase().includes('support')
          )?.path || branchPoint.options[branchPoint.options.length - 1].path;
        } else {
          selectedPath = branchPoint.options[Math.floor(branchPoint.options.length / 2)].path;
        }
        break;

      case 'interest_based':
        // Get student profile to check interests
        const profileResponse = await this.profileService.getProfile(studentId);
        if (!profileResponse.success || !profileResponse.data) {
          return {
            success: false,
            error: 'Student profile not found',
            timestamp: new Date(),
          };
        }

        const profile = profileResponse.data;
        // Match option to student interests
        let bestMatch = branchPoint.options[0];
        let bestMatchScore = 0;

        for (const option of branchPoint.options) {
          const optionText = `${option.label} ${option.description}`.toLowerCase();
          const matchCount = profile.interests.filter((interest) =>
            optionText.includes(interest.toLowerCase())
          ).length;

          if (matchCount > bestMatchScore) {
            bestMatchScore = matchCount;
            bestMatch = option;
          }
        }

        selectedPath = bestMatch.path;
        break;

      default:
        selectedPath = branchPoint.options[0].path;
    }

    return {
      success: true,
      data: selectedPath,
      timestamp: new Date(),
    };
  }

  /**
   * Check if a student meets prerequisites for a pathway
   */
  async checkPrerequisites(
    studentId: string,
    pathwayId: string
  ): Promise<ServiceResponse<{ meets: boolean; missing: string[] }>> {
    try {
      const profileResponse = await this.profileService.getProfile(studentId);
      const pathwayResponse = await this.getPathway(pathwayId);

      if (!profileResponse.success || !pathwayResponse.success) {
        return {
          success: false,
          error: 'Failed to load profile or pathway',
          timestamp: new Date(),
        };
      }

      const profile = profileResponse.data!;
      const pathway = pathwayResponse.data!;

      const missing: string[] = [];

      for (const skill of pathway.prerequisiteSkills) {
        const hasSkill =
          profile.academicStrengths.some((strength) =>
            skill.toLowerCase().includes(strength)
          ) ||
          !profile.growthAreas.some((gap) => skill.toLowerCase().includes(gap));

        if (!hasSkill) {
          missing.push(skill);
        }
      }

      return {
        success: true,
        data: {
          meets: missing.length === 0,
          missing,
        },
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to check prerequisites: ${error}`,
        timestamp: new Date(),
      };
    }
  }
}
