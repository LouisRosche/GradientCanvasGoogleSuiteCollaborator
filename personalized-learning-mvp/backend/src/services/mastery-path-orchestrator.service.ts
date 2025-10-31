/**
 * Canvas Mastery Paths Orchestrator Service
 *
 * Leverages Canvas's built-in Mastery Paths feature for conditional content release
 * Integrates with Vertex AI to populate each difficulty tier with personalized content
 *
 * Canvas Mastery Paths allows:
 * - Score-based conditional release (e.g., <70%, 70-85%, >85%)
 * - Automatic assignment of differentiated content
 * - Multiple learning tracks within one course
 * - Sequential unlocking based on performance
 */

import axios, { AxiosInstance } from 'axios';
import { VertexAIService } from './vertex-ai.service';
import { ServiceResponse } from '../types';

export interface MasteryPathConfig {
  assignmentId: number;         // The "gatekeeper" assignment that triggers paths
  thresholds: Threshold[];      // Performance thresholds
  tiers: DifficultyTier[];      // Content for each tier
}

export interface Threshold {
  min: number;                  // Minimum score (percentage)
  max: number;                  // Maximum score (percentage)
  tierId: string;               // Which tier to assign
  label: string;                // e.g., "Needs Support", "On Track", "Advanced"
}

export interface DifficultyTier {
  id: string;
  label: string;
  scaffoldingLevel: number;     // 1-5 (5 = highest support)
  assignmentGroupId?: number;   // Canvas assignment group for this tier
  assignments: TierAssignment[];
}

export interface TierAssignment {
  title: string;
  description: string;
  pointsPossible: number;
  dueDate?: Date;
  canvasAssignmentId?: number;  // Populated after creation
}

export interface MasteryPathSetup {
  moduleId: number;
  gatekeeperAssignmentId: number;
  tiers: {
    support: { assignmentGroupId: number; assignments: number[] };
    onTrack: { assignmentGroupId: number; assignments: number[] };
    advanced: { assignmentGroupId: number; assignments: number[] };
  };
}

export class MasteryPathOrchestratorService {
  private client: AxiosInstance;

  constructor(
    private canvasAccessToken: string,
    private canvasDomain: string,
    private vertexAI: VertexAIService
  ) {
    this.client = axios.create({
      baseURL: `https://${this.canvasDomain}/api/v1`,
      headers: {
        Authorization: `Bearer ${this.canvasAccessToken}`,
      },
    });
  }

  /**
   * Set up complete mastery path for a module
   */
  async setupMasteryPath(
    courseId: string,
    moduleId: string,
    topic: string,
    studentProfiles: any[]
  ): Promise<ServiceResponse<MasteryPathSetup>> {
    try {
      // 1. Create gatekeeper assignment (pre-assessment)
      const gatekeeper = await this.createGatekeeperAssignment(
        courseId,
        topic
      );

      // 2. Create assignment groups for each difficulty tier
      const tierGroups = await this.createTierAssignmentGroups(courseId, topic);

      // 3. Generate AI-powered content for each tier
      const supportContent = await this.generateTierContent(
        topic,
        'support',
        5, // High scaffolding
        studentProfiles
      );

      const onTrackContent = await this.generateTierContent(
        topic,
        'onTrack',
        3, // Medium scaffolding
        studentProfiles
      );

      const advancedContent = await this.generateTierContent(
        topic,
        'advanced',
        1, // Low scaffolding (enrichment)
        studentProfiles
      );

      // 4. Create Canvas assignments for each tier
      const supportAssignments = await this.createTierAssignments(
        courseId,
        tierGroups.support,
        supportContent
      );

      const onTrackAssignments = await this.createTierAssignments(
        courseId,
        tierGroups.onTrack,
        onTrackContent
      );

      const advancedAssignments = await this.createTierAssignments(
        courseId,
        tierGroups.advanced,
        advancedContent
      );

      // 5. Configure mastery paths on gatekeeper assignment
      await this.configureMasteryPaths(gatekeeper.id!, {
        support: { min: 0, max: 69, assignments: supportAssignments },
        onTrack: { min: 70, max: 89, assignments: onTrackAssignments },
        advanced: { min: 90, max: 100, assignments: advancedAssignments },
      });

      // 6. Add gatekeeper to module
      await this.addAssignmentToModule(courseId, moduleId, gatekeeper.id!, 1);

      return {
        success: true,
        data: {
          moduleId: parseInt(moduleId),
          gatekeeperAssignmentId: gatekeeper.id!,
          tiers: {
            support: {
              assignmentGroupId: tierGroups.support,
              assignments: supportAssignments,
            },
            onTrack: {
              assignmentGroupId: tierGroups.onTrack,
              assignments: onTrackAssignments,
            },
            advanced: {
              assignmentGroupId: tierGroups.advanced,
              assignments: advancedAssignments,
            },
          },
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to setup mastery path: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Create gatekeeper assignment (diagnostic/pre-assessment)
   */
  private async createGatekeeperAssignment(
    courseId: string,
    topic: string
  ): Promise<any> {
    try {
      const response = await this.client.post(
        `/courses/${courseId}/assignments`,
        {
          assignment: {
            name: `${topic} - Diagnostic Assessment`,
            description: `This assessment will determine your personalized learning path for ${topic}.
                         Based on your performance, you'll receive content perfectly matched to your needs.
                         Take your time and do your best!`,
            points_possible: 100,
            grading_type: 'points',
            submission_types: ['online_quiz', 'online_text_entry'],
            published: true,
            only_visible_to_overrides: false,
          },
        }
      );

      return response.data;
    } catch (error) {
      throw new Error(`Failed to create gatekeeper: ${error}`);
    }
  }

  /**
   * Create assignment groups for each tier
   */
  private async createTierAssignmentGroups(
    courseId: string,
    topic: string
  ): Promise<{
    support: number;
    onTrack: number;
    advanced: number;
  }> {
    try {
      const supportGroup = await this.client.post(
        `/courses/${courseId}/assignment_groups`,
        {
          name: `${topic} - Support Track`,
          position: 1,
        }
      );

      const onTrackGroup = await this.client.post(
        `/courses/${courseId}/assignment_groups`,
        {
          name: `${topic} - On-Track`,
          position: 2,
        }
      );

      const advancedGroup = await this.client.post(
        `/courses/${courseId}/assignment_groups`,
        {
          name: `${topic} - Advanced/Enrichment`,
          position: 3,
        }
      );

      return {
        support: supportGroup.data.id,
        onTrack: onTrackGroup.data.id,
        advanced: advancedGroup.data.id,
      };
    } catch (error) {
      throw new Error(`Failed to create tier groups: ${error}`);
    }
  }

  /**
   * Generate AI-powered content for a difficulty tier
   */
  private async generateTierContent(
    topic: string,
    tier: 'support' | 'onTrack' | 'advanced',
    scaffoldingLevel: number,
    studentProfiles: any[]
  ): Promise<any[]> {
    const tierConfig = {
      support: {
        label: 'Needs Extra Support',
        focus: 'Build foundational understanding with high scaffolding',
        activities: [
          'Scaffolded Instruction Video',
          'Guided Practice with Hints',
          'Formative Check-In (Low Stakes)',
        ],
      },
      onTrack: {
        label: 'On Grade Level',
        focus: 'Grade-level content with moderate support',
        activities: [
          'Concept Exploration',
          'Independent Practice',
          'Application Problem Set',
        ],
      },
      advanced: {
        label: 'Ready for Enrichment',
        focus: 'Challenge and extension opportunities',
        activities: [
          'Complex Application Project',
          'Real-World Problem Solving',
          'Extension Investigation',
        ],
      },
    };

    const config = tierConfig[tier];
    const generatedContent: any[] = [];

    // Generate content for each activity in this tier
    for (const activity of config.activities) {
      // Sample student profile for personalization
      const sampleProfile = studentProfiles[0] || {
        gradeLevel: 7,
        learningStyle: 'visual',
        interests: ['sports', 'technology'],
        culturalContext: { region: 'urban' },
      };

      const content = await this.vertexAI.generateContent(
        `${topic} - ${activity}`,
        sampleProfile,
        scaffoldingLevel,
        ['instructions', 'examples', 'practice']
      );

      generatedContent.push({
        title: content.title,
        description: content.description,
        instructions: content.instructions,
        content: content.content,
        examples: content.examples,
        practiceProblems: content.practiceProblems,
      });
    }

    return generatedContent;
  }

  /**
   * Create Canvas assignments for a tier
   */
  private async createTierAssignments(
    courseId: string,
    assignmentGroupId: number,
    tierContent: any[]
  ): Promise<number[]> {
    const assignmentIds: number[] = [];

    for (let i = 0; i < tierContent.length; i++) {
      const content = tierContent[i];

      const assignment = await this.client.post(
        `/courses/${courseId}/assignments`,
        {
          assignment: {
            name: content.title,
            description: this.formatAssignmentDescription(content),
            points_possible: 100,
            grading_type: 'points',
            submission_types: ['online_text_entry', 'online_upload'],
            assignment_group_id: assignmentGroupId,
            published: false, // Will be assigned via mastery paths
            position: i + 1,
          },
        }
      );

      assignmentIds.push(assignment.data.id);

      // Small delay to avoid rate limiting
      await this.delay(300);
    }

    return assignmentIds;
  }

  /**
   * Configure mastery paths on the gatekeeper assignment
   */
  private async configureMasteryPaths(
    gatekeeperAssignmentId: number,
    tiers: {
      support: { min: number; max: number; assignments: number[] };
      onTrack: { min: number; max: number; assignments: number[] };
      advanced: { min: number; max: number; assignments: number[] };
    }
  ): Promise<void> {
    try {
      // Canvas Mastery Paths API structure
      const masteryPathsConfig = {
        conditional_release: {
          rules: [
            {
              trigger_assignment_id: gatekeeperAssignmentId,
              scoring_ranges: [
                {
                  lower_bound: tiers.support.min,
                  upper_bound: tiers.support.max,
                  assignment_sets: [
                    {
                      assignment_set_associations: tiers.support.assignments.map(
                        (id) => ({ assignment_id: id })
                      ),
                    },
                  ],
                },
                {
                  lower_bound: tiers.onTrack.min,
                  upper_bound: tiers.onTrack.max,
                  assignment_sets: [
                    {
                      assignment_set_associations: tiers.onTrack.assignments.map(
                        (id) => ({ assignment_id: id })
                      ),
                    },
                  ],
                },
                {
                  lower_bound: tiers.advanced.min,
                  upper_bound: tiers.advanced.max,
                  assignment_sets: [
                    {
                      assignment_set_associations: tiers.advanced.assignments.map(
                        (id) => ({ assignment_id: id })
                      ),
                    },
                  ],
                },
              ],
            },
          ],
        },
      };

      // Note: Canvas Mastery Paths API may vary by institution
      // This is a general structure - adjust based on your Canvas instance
      await this.client.post(
        `/assignments/${gatekeeperAssignmentId}/conditional_release`,
        masteryPathsConfig
      );
    } catch (error) {
      console.warn('Mastery Paths configuration may need manual setup:', error);
      // Continue - can be configured manually in Canvas UI
    }
  }

  /**
   * Add assignment to module
   */
  private async addAssignmentToModule(
    courseId: string,
    moduleId: string,
    assignmentId: number,
    position: number
  ): Promise<void> {
    await this.client.post(`/courses/${courseId}/modules/${moduleId}/items`, {
      module_item: {
        type: 'Assignment',
        content_id: assignmentId,
        position,
      },
    });
  }

  /**
   * Update mastery path based on student performance (AI-driven optimization)
   */
  async optimizeMasteryPath(
    gatekeeperAssignmentId: number,
    performanceData: any[]
  ): Promise<ServiceResponse<any>> {
    try {
      // Analyze performance data to see if thresholds need adjustment
      const avgSupport = performanceData
        .filter((p) => p.tier === 'support')
        .reduce((sum, p) => sum + p.finalScore, 0) /
        performanceData.filter((p) => p.tier === 'support').length;

      const avgOnTrack = performanceData
        .filter((p) => p.tier === 'onTrack')
        .reduce((sum, p) => sum + p.finalScore, 0) /
        performanceData.filter((p) => p.tier === 'onTrack').length;

      const avgAdvanced = performanceData
        .filter((p) => p.tier === 'advanced')
        .reduce((sum, p) => sum + p.finalScore, 0) /
        performanceData.filter((p) => p.tier === 'advanced').length;

      // Use AI to predict optimal thresholds
      const prediction = await this.vertexAI.predictLearningPath(
        'cohort',
        [avgSupport, avgOnTrack, avgAdvanced],
        0,
        { engagement: 'high' },
        []
      );

      return {
        success: true,
        data: {
          currentPerformance: { avgSupport, avgOnTrack, avgAdvanced },
          recommendations: prediction,
        },
        timestamp: new Date(),
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Failed to optimize mastery path: ${error.message}`,
        timestamp: new Date(),
      };
    }
  }

  /**
   * Format assignment description with AI-generated content
   */
  private formatAssignmentDescription(content: any): string {
    let html = `<h2>${content.title}</h2>`;
    html += `<p>${content.description}</p>`;

    if (content.instructions) {
      html += `<h3>Instructions</h3>`;
      html += `<p>${content.instructions}</p>`;
    }

    if (content.examples && content.examples.length > 0) {
      html += `<h3>Examples</h3>`;
      content.examples.forEach((example: any) => {
        html += `<div style="background: #f0f7ff; padding: 15px; margin: 10px 0; border-left: 4px solid #0066cc;">`;
        html += `<strong>Scenario:</strong> ${example.scenario}<br>`;
        html += `<strong>Solution:</strong> ${example.solution}`;
        if (example.culturalContext) {
          html += `<br><em>${example.culturalContext}</em>`;
        }
        html += `</div>`;
      });
    }

    if (content.practiceProblems && content.practiceProblems.length > 0) {
      html += `<h3>Practice Problems</h3>`;
      html += `<ol>`;
      content.practiceProblems.forEach((problem: any) => {
        html += `<li>${problem.question}</li>`;
      });
      html += `</ol>`;
    }

    return html;
  }

  /**
   * Utility delay function
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
