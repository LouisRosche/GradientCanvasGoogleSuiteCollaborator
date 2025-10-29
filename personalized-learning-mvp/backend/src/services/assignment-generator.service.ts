/**
 * Assignment Generator Service
 *
 * Generates personalized, culturally-relevant assignments by:
 * - Pulling content from Google Sheets Content Library
 * - Adapting difficulty based on student readiness
 * - Customizing language and examples for cultural relevance
 * - Creating scaffolded rubrics
 * - Integrating cross-subject connections
 */

import { GoogleSheetsBackendService } from './google-sheets-backend.service';
import { StudentProfileService } from './student-profile.service';
import {
  Activity,
  StudentProfile,
  GeneratedAssignment,
  Resource,
  Rubric,
  RubricCriterion,
  RubricLevel,
  CulturalContext,
  ServiceResponse,
  GenerateAssignmentRequest,
  Subject,
} from '../types';

export class AssignmentGeneratorService {
  constructor(
    private sheetsService: GoogleSheetsBackendService,
    private profileService: StudentProfileService,
    private contentLibrarySheetId: string,
    private culturalContextsSheetId: string
  ) {}

  /**
   * Generate a personalized assignment for a student
   */
  async generateAssignment(
    request: GenerateAssignmentRequest,
    activity: Activity,
    pathwayId: string,
    moduleId: string
  ): Promise<ServiceResponse<GeneratedAssignment>> {
    try {
      // Get student profile
      const profileResponse = await this.profileService.getProfile(request.studentId);
      if (!profileResponse.success || !profileResponse.data) {
        return {
          success: false,
          error: 'Student profile not found',
          timestamp: new Date(),
        };
      }

      const profile = profileResponse.data;

      // Get cultural contexts
      const culturalContexts = await this.sheetsService.getCulturalContexts(
        this.culturalContextsSheetId
      );

      // Find relevant cultural context
      const relevantContext = this.findRelevantCulturalContext(
        profile,
        culturalContexts
      );

      // Calculate adaptive difficulty
      const readiness = this.profileService.calculateReadiness(profile, activity.subject);
      const adaptiveDifficulty = this.calculateAdaptiveDifficulty(
        readiness,
        activity.scaffoldingLevel
      );

      // Personalize title
      const title = this.personalizeTitle(activity.title, profile);

      // Generate description with cultural relevance
      const description = this.generateDescription(
        activity,
        profile,
        relevantContext
      );

      // Personalize instructions
      const instructions = this.personalizeInstructions(
        activity,
        profile,
        relevantContext
      );

      // Get relevant resources
      const resources = await this.selectResources(
        activity,
        profile,
        relevantContext
      );

      // Generate scaffolded rubric
      const rubric = this.generateRubric(activity, adaptiveDifficulty);

      // Calculate due date
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + (request.dueInDays || 7));

      const assignment: GeneratedAssignment = {
        title,
        description,
        instructions,
        pointsPossible: activity.pointsPossible,
        dueDate,
        submissionTypes: ['online_upload', 'online_text_entry'],
        rubric,
        resources,
        studentId: request.studentId,
        pathwayId,
        moduleId,
        activityId: activity.id,
        createdAt: new Date(),
      };

      return {
        success: true,
        data: assignment,
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to generate assignment: ${error}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Find the most relevant cultural context for a student
   */
  private findRelevantCulturalContext(
    profile: StudentProfile,
    contexts: CulturalContext[]
  ): CulturalContext | null {
    const markers = profile.culturalIdentityMarkers;

    // Check for ethnicity match
    if (markers.ethnicities && markers.ethnicities.length > 0) {
      const match = contexts.find((ctx) =>
        markers.ethnicities!.some((e) =>
          ctx.identityMarker.toLowerCase().includes(e.toLowerCase())
        )
      );
      if (match) return match;
    }

    // Check for region match
    if (markers.region) {
      const match = contexts.find((ctx) =>
        ctx.identityMarker.toLowerCase().includes(markers.region!.toLowerCase())
      );
      if (match) return match;
    }

    return null;
  }

  /**
   * Calculate adaptive difficulty adjustment
   */
  private calculateAdaptiveDifficulty(
    readiness: number,
    baseScaffolding: number
  ): number {
    // Readiness: 0-100
    // Base scaffolding: 1-3 (1 = low support, 3 = high support)

    if (readiness >= 80) {
      // High readiness: reduce scaffolding
      return Math.max(1, baseScaffolding - 1);
    } else if (readiness <= 40) {
      // Low readiness: increase scaffolding
      return Math.min(3, baseScaffolding + 1);
    }

    return baseScaffolding;
  }

  /**
   * Personalize assignment title with student's name
   */
  private personalizeTitle(title: string, profile: StudentProfile): string {
    const firstName = profile.name.split(' ')[0];
    return `${firstName}'s ${title}`;
  }

  /**
   * Generate culturally-relevant description
   */
  private generateDescription(
    activity: Activity,
    profile: StudentProfile,
    context: CulturalContext | null
  ): string {
    let description = `<h2>${activity.title}</h2>`;
    description += `<p>${activity.description}</p>`;

    // Add culturally-relevant prompt if available
    if (context && activity.culturallyRelevantPrompts) {
      const contextKey = context.identityMarker.toLowerCase();
      const relevantPrompt =
        activity.culturallyRelevantPrompts[contextKey] ||
        activity.culturallyRelevantPrompts[context.value.toLowerCase()];

      if (relevantPrompt) {
        description += `<div style="background: #f0f7ff; padding: 15px; border-left: 4px solid #0066cc; margin: 20px 0;">`;
        description += `<strong>Connection to Your World:</strong><br>`;
        description += relevantPrompt;
        description += `</div>`;
      }
    }

    // Add interest connection
    if (profile.interests.length > 0) {
      const activityText = `${activity.title} ${activity.description}`.toLowerCase();
      const matchingInterests = profile.interests.filter((interest) =>
        activityText.includes(interest.toLowerCase())
      );

      if (matchingInterests.length > 0) {
        description += `<p><em>This activity connects to your interests in: ${matchingInterests.join(', ')}!</em></p>`;
      }
    }

    return description;
  }

  /**
   * Personalize instructions based on student profile
   */
  private personalizeInstructions(
    activity: Activity,
    profile: StudentProfile,
    context: CulturalContext | null
  ): string {
    let instructions = activity.instructions;

    // Add learning style tip
    const learningStyleTips: Record<string, string> = {
      visual: '💡 Tip: Consider creating diagrams, charts, or visual representations.',
      auditory: '💡 Tip: Try explaining your ideas out loud or recording yourself.',
      kinesthetic: '💡 Tip: Use hands-on materials or physical models when possible.',
      reading: '💡 Tip: Take detailed notes and organize your thoughts in writing.',
    };

    if (profile.learningStyle in learningStyleTips) {
      instructions += `\n\n${learningStyleTips[profile.learningStyle]}`;
    }

    return instructions;
  }

  /**
   * Select relevant resources from content library
   */
  private async selectResources(
    activity: Activity,
    profile: StudentProfile,
    context: CulturalContext | null
  ): Promise<Resource[]> {
    // Start with activity's built-in resources
    let resources = [...activity.resources];

    // Fetch additional resources from content library
    const culturalTags = context ? [context.identityMarker, context.value] : [];
    const additionalResources = await this.sheetsService.getContentLibrary(
      this.contentLibrarySheetId,
      {
        subjects: [activity.subject],
        culturalContextTags: culturalTags,
      }
    );

    // Add top 3 matching resources
    resources.push(...additionalResources.slice(0, 3));

    return resources;
  }

  /**
   * Generate a scaffolded rubric
   */
  private generateRubric(activity: Activity, scaffoldingLevel: number): Rubric {
    const criteria: RubricCriterion[] = [];

    // Content Understanding (40%)
    criteria.push({
      description: 'Understanding of Key Concepts',
      points: Math.round(activity.pointsPossible * 0.4),
      levels: this.generateRubricLevels(
        Math.round(activity.pointsPossible * 0.4),
        [
          'Demonstrates exceptional understanding with detailed explanations',
          'Shows solid understanding with clear explanations',
          'Shows basic understanding with some gaps',
          'Shows limited understanding',
        ],
        scaffoldingLevel
      ),
    });

    // Application & Analysis (30%)
    criteria.push({
      description: 'Application of Skills and Analysis',
      points: Math.round(activity.pointsPossible * 0.3),
      levels: this.generateRubricLevels(
        Math.round(activity.pointsPossible * 0.3),
        [
          'Expertly applies concepts with insightful analysis',
          'Applies concepts effectively with good analysis',
          'Applies concepts with basic analysis',
          'Struggles to apply concepts',
        ],
        scaffoldingLevel
      ),
    });

    // Communication (20%)
    criteria.push({
      description: 'Communication and Presentation',
      points: Math.round(activity.pointsPossible * 0.2),
      levels: this.generateRubricLevels(
        Math.round(activity.pointsPossible * 0.2),
        [
          'Exceptionally clear and well-organized',
          'Clear and organized',
          'Somewhat clear with some organization',
          'Unclear or disorganized',
        ],
        scaffoldingLevel
      ),
    });

    // Creativity & Effort (10%)
    criteria.push({
      description: 'Creativity and Effort',
      points: Math.round(activity.pointsPossible * 0.1),
      levels: this.generateRubricLevels(
        Math.round(activity.pointsPossible * 0.1),
        [
          'Shows exceptional creativity and effort',
          'Shows good creativity and effort',
          'Shows some creativity and effort',
          'Shows limited creativity or effort',
        ],
        scaffoldingLevel
      ),
    });

    return {
      criteria,
      totalPoints: activity.pointsPossible,
    };
  }

  /**
   * Generate rubric levels with scaffolding adjustments
   */
  private generateRubricLevels(
    points: number,
    descriptions: string[],
    scaffoldingLevel: number
  ): RubricLevel[] {
    const labels = ['Exemplary', 'Proficient', 'Developing', 'Beginning'];

    // Adjust point distribution based on scaffolding
    let pointDistribution: number[];

    if (scaffoldingLevel === 3) {
      // High scaffolding: More forgiving point distribution
      pointDistribution = [1.0, 0.85, 0.70, 0.50];
    } else if (scaffoldingLevel === 1) {
      // Low scaffolding: Stricter point distribution
      pointDistribution = [1.0, 0.80, 0.60, 0.30];
    } else {
      // Medium scaffolding
      pointDistribution = [1.0, 0.83, 0.65, 0.40];
    }

    return labels.map((label, index) => ({
      label,
      points: Math.round(points * pointDistribution[index]),
      description: descriptions[index] || '',
    }));
  }

  /**
   * Generate assignment for entire module (batch processing)
   */
  async generateModuleAssignments(
    studentId: string,
    pathwayId: string,
    moduleId: string,
    activities: Activity[]
  ): Promise<ServiceResponse<GeneratedAssignment[]>> {
    try {
      const assignments: GeneratedAssignment[] = [];

      for (let i = 0; i < activities.length; i++) {
        const activity = activities[i];
        const dueInDays = (i + 1) * 3; // Stagger due dates

        const result = await this.generateAssignment(
          {
            studentId,
            activityId: activity.id,
            dueInDays,
            deliverToCanvas: false,
          },
          activity,
          pathwayId,
          moduleId
        );

        if (result.success && result.data) {
          assignments.push(result.data);
        }
      }

      return {
        success: true,
        data: assignments,
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        success: false,
        error: `Failed to generate module assignments: ${error}`,
        timestamp: new Date(),
      };
    }
  }
}
