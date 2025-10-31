/**
 * Vertex AI Service
 *
 * Core integration with Google Cloud Vertex AI
 * Provides access to Gemini Pro, PaLM 2, and custom models
 */

import { VertexAI } from '@google-cloud/vertexai';
import { config } from '../config';

export interface SubmissionAnalysis {
  understanding: string;
  understandingScore: number; // 0-100
  misconceptions: string[];
  strengths: string[];
  weaknesses: string[];
  recommendedScaffolding: string;
  nextDifficultyLevel: 'easier' | 'same' | 'harder';
  culturallyRelevantExamples: string[];
  languageSupport?: string;
}

export interface GeneratedContent {
  title: string;
  description: string;
  instructions: string;
  content: string;
  examples: Example[];
  practiceProblems: Problem[];
  scaffolds: Scaffold[];
  culturalRelevance: CulturalAdaptation;
}

export interface Example {
  scenario: string;
  solution: string;
  culturalContext?: string;
  visualAid?: string;
}

export interface Problem {
  question: string;
  difficulty: number; // 1-5
  scaffolding: string[];
  hints: string[];
  solution: string;
  culturallyRelevant: boolean;
}

export interface Scaffold {
  type: 'hint' | 'example' | 'visual' | 'step-by-step';
  content: string;
  when: 'struggling' | 'moderate' | 'always';
}

export interface CulturalAdaptation {
  examples: string[];
  namePersonalization: string;
  culturalReferences: string[];
  languageSupport: string[];
  visualRepresentation: string;
}

export interface PersonalizedFeedback {
  overallMessage: string;
  strengths: string[];
  growthAreas: GrowthArea[];
  score: number;
  nextSteps: string[];
  encouragement: string;
  culturallyResponsive: boolean;
}

export interface GrowthArea {
  area: string;
  current: string;
  guidance: string;
  nextSteps: string;
  resources?: string[];
}

export interface Prediction {
  likelyStruggles: PredictedStruggle[];
  optimalPacing: string;
  interventionTrigger: string;
  pathwayRecommendation: string;
  confidence: number; // 0-1
}

export interface PredictedStruggle {
  topic: string;
  confidence: number;
  reason: string;
  preemptiveScaffold: string;
}

export class VertexAIService {
  private vertexAI: VertexAI;
  private geminiModel: any;
  private palmModel: any;

  constructor() {
    this.vertexAI = new VertexAI({
      project: config.get().googleCloudProjectId,
      location: 'us-central1',
    });

    // Initialize Gemini Pro for content generation
    this.geminiModel = this.vertexAI.preview.getGenerativeModel({
      model: 'gemini-pro',
      generation_config: {
        temperature: 0.7,
        topP: 0.8,
        topK: 40,
        maxOutputTokens: 2048,
      },
    });

    // Initialize PaLM 2 for text analysis
    this.palmModel = this.vertexAI.preview.getGenerativeModel({
      model: 'text-bison@002',
      generation_config: {
        temperature: 0.2, // Lower temperature for more factual analysis
        topP: 0.8,
        topK: 40,
        maxOutputTokens: 1024,
      },
    });
  }

  /**
   * Analyze student submission to understand performance
   */
  async analyzeSubmission(
    studentWork: string,
    rubric: any,
    studentProfile: any,
    context?: any
  ): Promise<SubmissionAnalysis> {
    try {
      const prompt = this.buildAnalysisPrompt(studentWork, rubric, studentProfile, context);

      const result = await this.palmModel.generateContent(prompt);
      const response = result.response;
      const analysisText = response.candidates[0].content.parts[0].text;

      // Parse AI response into structured format
      return this.parseAnalysis(analysisText);
    } catch (error) {
      console.error('Error analyzing submission:', error);
      throw new Error(`Submission analysis failed: ${error}`);
    }
  }

  /**
   * Generate personalized content based on student profile and topic
   */
  async generateContent(
    topic: string,
    studentProfile: any,
    scaffoldingLevel: number,
    deliverables: string[]
  ): Promise<GeneratedContent> {
    try {
      const prompt = this.buildContentGenerationPrompt(
        topic,
        studentProfile,
        scaffoldingLevel,
        deliverables
      );

      const result = await this.geminiModel.generateContent(prompt);
      const response = result.response;
      const contentText = response.candidates[0].content.parts[0].text;

      // Parse AI response into structured content
      return this.parseGeneratedContent(contentText, topic);
    } catch (error) {
      console.error('Error generating content:', error);
      throw new Error(`Content generation failed: ${error}`);
    }
  }

  /**
   * Generate personalized, growth-oriented feedback
   */
  async generateFeedback(
    submission: string,
    rubric: any,
    studentProfile: any,
    growthGoals: string[]
  ): Promise<PersonalizedFeedback> {
    try {
      const prompt = this.buildFeedbackPrompt(submission, rubric, studentProfile, growthGoals);

      const result = await this.geminiModel.generateContent(prompt);
      const response = result.response;
      const feedbackText = response.candidates[0].content.parts[0].text;

      return this.parseFeedback(feedbackText);
    } catch (error) {
      console.error('Error generating feedback:', error);
      throw new Error(`Feedback generation failed: ${error}`);
    }
  }

  /**
   * Generate scaffolding for a student who is struggling
   */
  async generateScaffold(
    problem: string,
    studentAttempts: any[],
    studentProfile: any
  ): Promise<Scaffold[]> {
    try {
      const prompt = this.buildScaffoldPrompt(problem, studentAttempts, studentProfile);

      const result = await this.geminiModel.generateContent(prompt);
      const response = result.response;
      const scaffoldText = response.candidates[0].content.parts[0].text;

      return this.parseScaffolds(scaffoldText);
    } catch (error) {
      console.error('Error generating scaffold:', error);
      throw new Error(`Scaffold generation failed: ${error}`);
    }
  }

  /**
   * Predict future performance and learning gaps
   */
  async predictLearningPath(
    studentId: string,
    currentPerformance: number[],
    learningVelocity: number,
    engagementMetrics: any,
    upcomingContent: string[]
  ): Promise<Prediction> {
    try {
      const prompt = this.buildPredictionPrompt(
        currentPerformance,
        learningVelocity,
        engagementMetrics,
        upcomingContent
      );

      const result = await this.palmModel.generateContent(prompt);
      const response = result.response;
      const predictionText = response.candidates[0].content.parts[0].text;

      return this.parsePrediction(predictionText);
    } catch (error) {
      console.error('Error predicting learning path:', error);
      throw new Error(`Prediction failed: ${error}`);
    }
  }

  /**
   * Adapt content culturally based on student identity
   */
  async adaptCulturally(
    baseContent: string,
    studentProfile: any
  ): Promise<CulturalAdaptation> {
    try {
      const prompt = this.buildCulturalAdaptationPrompt(baseContent, studentProfile);

      const result = await this.geminiModel.generateContent(prompt);
      const response = result.response;
      const adaptationText = response.candidates[0].content.parts[0].text;

      return this.parseCulturalAdaptation(adaptationText);
    } catch (error) {
      console.error('Error adapting culturally:', error);
      throw new Error(`Cultural adaptation failed: ${error}`);
    }
  }

  // ========================================================================
  // PROMPT BUILDERS
  // ========================================================================

  private buildAnalysisPrompt(
    studentWork: string,
    rubric: any,
    studentProfile: any,
    context?: any
  ): string {
    return `You are an expert middle school educator analyzing student work.

STUDENT PROFILE:
- Grade Level: ${studentProfile.gradeLevel}
- Strengths: ${studentProfile.academicStrengths.join(', ')}
- Growth Areas: ${studentProfile.growthAreas.join(', ')}
- Learning Style: ${studentProfile.learningStyle}
- Interests: ${studentProfile.interests.join(', ')}
- Cultural Background: ${JSON.stringify(studentProfile.culturalIdentityMarkers)}

STUDENT WORK:
${studentWork}

RUBRIC:
${JSON.stringify(rubric)}

${context?.previousSubmissions ? `PREVIOUS SUBMISSIONS: ${JSON.stringify(context.previousSubmissions)}` : ''}

ANALYZE this submission and provide:
1. Overall understanding level (0-100 score)
2. Specific misconceptions identified
3. Student's strengths demonstrated
4. Student's weaknesses/struggles
5. Recommended scaffolding strategies
6. Next difficulty level (easier/same/harder)
7. Culturally-relevant examples that would help this student
8. Language support needs (if applicable)

Respond in JSON format with these fields:
{
  "understanding": "description",
  "understandingScore": 0-100,
  "misconceptions": ["list"],
  "strengths": ["list"],
  "weaknesses": ["list"],
  "recommendedScaffolding": "description",
  "nextDifficultyLevel": "easier|same|harder",
  "culturallyRelevantExamples": ["list"],
  "languageSupport": "description or null"
}`;
  }

  private buildContentGenerationPrompt(
    topic: string,
    studentProfile: any,
    scaffoldingLevel: number,
    deliverables: string[]
  ): string {
    return `You are an expert curriculum designer creating personalized middle school content.

TOPIC: ${topic}

STUDENT PROFILE:
- Grade Level: ${studentProfile.gradeLevel}
- Current Level: ${studentProfile.currentLevel || 'on grade level'}
- Learning Style: ${studentProfile.learningStyle}
- Interests: ${studentProfile.interests.join(', ')}
- Cultural Background: ${JSON.stringify(studentProfile.culturalContext)}
- Strengths: ${studentProfile.strengths?.join(', ') || 'N/A'}
- Growth Areas: ${studentProfile.growthAreas?.join(', ') || 'N/A'}

SCAFFOLDING LEVEL: ${scaffoldingLevel} (1=low support, 5=high support)

DELIVERABLES NEEDED: ${deliverables.join(', ')}

CREATE personalized content that:
1. Connects to student's interests (${studentProfile.interests.join(', ')})
2. Uses culturally-relevant examples
3. Accommodates learning style (${studentProfile.learningStyle})
4. Provides appropriate scaffolding (level ${scaffoldingLevel})
5. Includes practice problems at varying difficulty
6. Offers hints and supports for struggling students

Respond in JSON format with:
{
  "title": "engaging title using student's name/interests",
  "description": "overview",
  "instructions": "step-by-step for students",
  "content": "main teaching content",
  "examples": [{"scenario": "...", "solution": "...", "culturalContext": "..."}],
  "practiceProblems": [{"question": "...", "difficulty": 1-5, "scaffolding": [], "hints": [], "solution": "..."}],
  "scaffolds": [{"type": "hint|example|visual", "content": "...", "when": "struggling|moderate|always"}],
  "culturalRelevance": {"examples": [], "namePersonalization": "...", "culturalReferences": [], "languageSupport": [], "visualRepresentation": "..."}
}`;
  }

  private buildFeedbackPrompt(
    submission: string,
    rubric: any,
    studentProfile: any,
    growthGoals: string[]
  ): string {
    return `You are a caring, growth-minded middle school teacher providing feedback.

STUDENT: ${studentProfile.name}
- Interests: ${studentProfile.interests.join(', ')}
- Growth Goals: ${growthGoals.join(', ')}
- Cultural Background: ${JSON.stringify(studentProfile.culturalIdentityMarkers)}

SUBMISSION:
${submission}

RUBRIC:
${JSON.stringify(rubric)}

PROVIDE personalized, encouraging feedback that:
1. Celebrates specific strengths
2. Identifies growth areas with actionable guidance
3. Uses student's name and references their interests
4. Is culturally responsive
5. Focuses on growth mindset
6. Provides clear next steps
7. Includes appropriate score based on rubric

Respond in JSON format:
{
  "overallMessage": "warm, personalized message",
  "strengths": ["specific praise points"],
  "growthAreas": [{"area": "...", "current": "...", "guidance": "...", "nextSteps": "...", "resources": []}],
  "score": 0-100,
  "nextSteps": ["actionable steps"],
  "encouragement": "motivating closing message",
  "culturallyResponsive": true
}`;
  }

  private buildScaffoldPrompt(
    problem: string,
    studentAttempts: any[],
    studentProfile: any
  ): string {
    return `You are a patient tutor helping a middle school student who is stuck.

PROBLEM:
${problem}

STUDENT ATTEMPTS:
${JSON.stringify(studentAttempts)}

STUDENT PROFILE:
- Learning Style: ${studentProfile.learningStyle}
- Interests: ${studentProfile.interests.join(', ')}
- Known Struggles: ${studentProfile.growthAreas.join(', ')}

PROVIDE scaffolding that:
1. Meets student at their level (don't give answer)
2. Uses their learning style (${studentProfile.learningStyle})
3. Connects to their interests where possible
4. Offers progressive hints (start small, build up)
5. Includes visual aids if student is visual learner
6. Encourages persistence

Respond as array of scaffolds:
[
  {"type": "hint", "content": "gentle nudge", "when": "struggling"},
  {"type": "visual", "content": "diagram description", "when": "moderate"},
  {"type": "example", "content": "similar worked problem", "when": "struggling"},
  {"type": "step-by-step", "content": "breakdown", "when": "struggling"}
]`;
  }

  private buildPredictionPrompt(
    currentPerformance: number[],
    learningVelocity: number,
    engagementMetrics: any,
    upcomingContent: string[]
  ): string {
    return `You are a data-driven education analyst predicting student performance.

CURRENT PERFORMANCE (recent scores): ${currentPerformance.join(', ')}
LEARNING VELOCITY: ${learningVelocity} (avg improvement per week)
ENGAGEMENT: ${JSON.stringify(engagementMetrics)}
UPCOMING CONTENT: ${upcomingContent.join(', ')}

PREDICT:
1. Topics student will likely struggle with
2. Optimal pacing for upcoming content
3. When to trigger interventions
4. Best pathway recommendation

Respond in JSON:
{
  "likelyStruggles": [{"topic": "...", "confidence": 0-1, "reason": "...", "preemptiveScaffold": "..."}],
  "optimalPacing": "description",
  "interventionTrigger": "condition to alert teacher",
  "pathwayRecommendation": "best track for this student",
  "confidence": 0-1
}`;
  }

  private buildCulturalAdaptationPrompt(
    baseContent: string,
    studentProfile: any
  ): string {
    return `You are a culturally-responsive educator adapting content.

BASE CONTENT:
${baseContent}

STUDENT CULTURAL IDENTITY:
${JSON.stringify(studentProfile.culturalIdentityMarkers)}

STUDENT INTERESTS:
${studentProfile.interests.join(', ')}

ADAPT this content to be culturally relevant by:
1. Using examples from student's culture/community
2. Incorporating their interests
3. Using names that reflect their identity
4. Including language support if bilingual
5. Ensuring visual representation matches identity

Respond in JSON:
{
  "examples": ["culturally-adapted example scenarios"],
  "namePersonalization": "personalized with culturally-appropriate name",
  "culturalReferences": ["specific cultural connections made"],
  "languageSupport": ["bilingual supports if applicable"],
  "visualRepresentation": "description of inclusive visuals"
}`;
  }

  // ========================================================================
  // RESPONSE PARSERS
  // ========================================================================

  private parseAnalysis(text: string): SubmissionAnalysis {
    try {
      // Remove markdown code blocks if present
      const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      return JSON.parse(cleaned);
    } catch (error) {
      console.error('Error parsing analysis:', error);
      // Return safe default
      return {
        understanding: 'Unable to parse analysis',
        understandingScore: 50,
        misconceptions: [],
        strengths: [],
        weaknesses: [],
        recommendedScaffolding: 'Review and retry',
        nextDifficultyLevel: 'same',
        culturallyRelevantExamples: [],
      };
    }
  }

  private parseGeneratedContent(text: string, topic: string): GeneratedContent {
    try {
      const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      const parsed = JSON.parse(cleaned);
      return {
        title: parsed.title || topic,
        description: parsed.description || '',
        instructions: parsed.instructions || '',
        content: parsed.content || '',
        examples: parsed.examples || [],
        practiceProblems: parsed.practiceProblems || [],
        scaffolds: parsed.scaffolds || [],
        culturalRelevance: parsed.culturalRelevance || {},
      };
    } catch (error) {
      console.error('Error parsing generated content:', error);
      throw error;
    }
  }

  private parseFeedback(text: string): PersonalizedFeedback {
    try {
      const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      return JSON.parse(cleaned);
    } catch (error) {
      console.error('Error parsing feedback:', error);
      return {
        overallMessage: 'Great effort on this assignment!',
        strengths: ['Completed the work'],
        growthAreas: [],
        score: 75,
        nextSteps: ['Continue practicing'],
        encouragement: 'Keep up the good work!',
        culturallyResponsive: false,
      };
    }
  }

  private parseScaffolds(text: string): Scaffold[] {
    try {
      const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      return JSON.parse(cleaned);
    } catch (error) {
      console.error('Error parsing scaffolds:', error);
      return [];
    }
  }

  private parsePrediction(text: string): Prediction {
    try {
      const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      return JSON.parse(cleaned);
    } catch (error) {
      console.error('Error parsing prediction:', error);
      return {
        likelyStruggles: [],
        optimalPacing: 'standard pace',
        interventionTrigger: 'if score < 70%',
        pathwayRecommendation: 'continue current path',
        confidence: 0.5,
      };
    }
  }

  private parseCulturalAdaptation(text: string): CulturalAdaptation {
    try {
      const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      return JSON.parse(cleaned);
    } catch (error) {
      console.error('Error parsing cultural adaptation:', error);
      return {
        examples: [],
        namePersonalization: '',
        culturalReferences: [],
        languageSupport: [],
        visualRepresentation: '',
      };
    }
  }
}
