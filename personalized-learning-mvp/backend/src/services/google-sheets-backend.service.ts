/**
 * Google Sheets Backend Service
 *
 * This service treats Google Sheets as the backend database for:
 * - Student profiles
 * - Pathway templates
 * - Content library
 * - Progress tracking
 * - Cultural contexts
 *
 * It provides CRUD operations and caching for performance.
 */

import { google } from 'googleapis';
import {
  StudentProfile,
  Pathway,
  Resource,
  ProgressRecord,
  CulturalContext,
  SheetRow,
  LearningStyle,
  CulturalIdentity,
  Subject
} from '../types';

export class GoogleSheetsBackendService {
  private sheets;
  private auth;

  constructor(private accessToken: string) {
    this.auth = new google.auth.OAuth2();
    this.auth.setCredentials({ access_token: accessToken });
    this.sheets = google.sheets({ version: 'v4', auth: this.auth });
  }

  // ========================================================================
  // STUDENT PROFILES
  // ========================================================================

  /**
   * Fetch all student profiles from Google Sheets
   */
  async getAllStudentProfiles(spreadsheetId: string): Promise<StudentProfile[]> {
    try {
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId,
        range: 'Student Profiles!A:N', // Adjust based on columns
      });

      const rows = response.data.values;
      if (!rows || rows.length === 0) {
        return [];
      }

      // First row is headers
      const headers = rows[0];
      const dataRows = rows.slice(1);

      return dataRows.map((row) => this.parseStudentProfileRow(row, headers));
    } catch (error) {
      console.error('Error fetching student profiles:', error);
      throw new Error(`Failed to fetch student profiles: ${error}`);
    }
  }

  /**
   * Get a specific student profile by ID
   */
  async getStudentProfile(
    spreadsheetId: string,
    studentId: string
  ): Promise<StudentProfile | null> {
    const profiles = await this.getAllStudentProfiles(spreadsheetId);
    return profiles.find((p) => p.studentId === studentId) || null;
  }

  /**
   * Update a student profile (finds by studentId and updates the row)
   */
  async updateStudentProfile(
    spreadsheetId: string,
    studentId: string,
    updates: Partial<StudentProfile>
  ): Promise<void> {
    try {
      // Get all data to find the row
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId,
        range: 'Student Profiles!A:N',
      });

      const rows = response.data.values;
      if (!rows || rows.length === 0) {
        throw new Error('No student profiles found');
      }

      const headers = rows[0];
      const dataRows = rows.slice(1);

      // Find the row index (add 2 for header + 0-indexing)
      const rowIndex = dataRows.findIndex((row) => row[0] === studentId);
      if (rowIndex === -1) {
        throw new Error(`Student ${studentId} not found`);
      }

      const actualRowNumber = rowIndex + 2; // +1 for header, +1 for 1-based indexing

      // Build the update row
      const profile = this.parseStudentProfileRow(dataRows[rowIndex], headers);
      const updated = { ...profile, ...updates, updatedAt: new Date() };
      const rowData = this.serializeStudentProfileRow(updated);

      await this.sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `Student Profiles!A${actualRowNumber}:N${actualRowNumber}`,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [rowData],
        },
      });
    } catch (error) {
      console.error('Error updating student profile:', error);
      throw new Error(`Failed to update student profile: ${error}`);
    }
  }

  /**
   * Add a new student profile
   */
  async addStudentProfile(
    spreadsheetId: string,
    profile: StudentProfile
  ): Promise<void> {
    try {
      const rowData = this.serializeStudentProfileRow(profile);

      await this.sheets.spreadsheets.values.append({
        spreadsheetId,
        range: 'Student Profiles!A:N',
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [rowData],
        },
      });
    } catch (error) {
      console.error('Error adding student profile:', error);
      throw new Error(`Failed to add student profile: ${error}`);
    }
  }

  // ========================================================================
  // PATHWAY TEMPLATES
  // ========================================================================

  /**
   * Fetch all pathway templates
   */
  async getAllPathways(spreadsheetId: string): Promise<Pathway[]> {
    try {
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId,
        range: 'Pathway Templates!A:M',
      });

      const rows = response.data.values;
      if (!rows || rows.length === 0) {
        return [];
      }

      const headers = rows[0];
      const dataRows = rows.slice(1);

      return dataRows.map((row) => this.parsePathwayRow(row, headers));
    } catch (error) {
      console.error('Error fetching pathways:', error);
      throw new Error(`Failed to fetch pathways: ${error}`);
    }
  }

  /**
   * Get a specific pathway by ID
   */
  async getPathway(spreadsheetId: string, pathwayId: string): Promise<Pathway | null> {
    const pathways = await this.getAllPathways(spreadsheetId);
    return pathways.find((p) => p.pathwayId === pathwayId) || null;
  }

  // ========================================================================
  // CONTENT LIBRARY
  // ========================================================================

  /**
   * Fetch resources from content library
   */
  async getContentLibrary(
    spreadsheetId: string,
    filters?: {
      subjects?: Subject[];
      culturalContextTags?: string[];
      difficultyLevel?: number;
    }
  ): Promise<Resource[]> {
    try {
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId,
        range: 'Content Library!A:J',
      });

      const rows = response.data.values;
      if (!rows || rows.length === 0) {
        return [];
      }

      const headers = rows[0];
      const dataRows = rows.slice(1);

      let resources = dataRows.map((row) => this.parseResourceRow(row, headers));

      // Apply filters
      if (filters) {
        if (filters.subjects) {
          resources = resources.filter((r) =>
            filters.subjects!.some((s) => r.culturalContextTags.includes(s))
          );
        }
        if (filters.culturalContextTags) {
          resources = resources.filter((r) =>
            filters.culturalContextTags!.some((tag) =>
              r.culturalContextTags.includes(tag)
            )
          );
        }
        if (filters.difficultyLevel) {
          resources = resources.filter((r) => r.difficultyLevel === filters.difficultyLevel);
        }
      }

      return resources;
    } catch (error) {
      console.error('Error fetching content library:', error);
      throw new Error(`Failed to fetch content library: ${error}`);
    }
  }

  // ========================================================================
  // PROGRESS TRACKING
  // ========================================================================

  /**
   * Get progress records for a student
   */
  async getStudentProgress(
    spreadsheetId: string,
    studentId: string,
    pathwayId?: string
  ): Promise<ProgressRecord[]> {
    try {
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId,
        range: 'Progress Tracking!A:N',
      });

      const rows = response.data.values;
      if (!rows || rows.length === 0) {
        return [];
      }

      const headers = rows[0];
      const dataRows = rows.slice(1);

      let records = dataRows.map((row) => this.parseProgressRow(row, headers));

      // Filter by student ID
      records = records.filter((r) => r.studentId === studentId);

      // Optionally filter by pathway
      if (pathwayId) {
        records = records.filter((r) => r.pathwayId === pathwayId);
      }

      return records;
    } catch (error) {
      console.error('Error fetching progress:', error);
      throw new Error(`Failed to fetch progress: ${error}`);
    }
  }

  /**
   * Add or update a progress record
   */
  async upsertProgressRecord(
    spreadsheetId: string,
    record: ProgressRecord
  ): Promise<void> {
    try {
      // Try to find existing record
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId,
        range: 'Progress Tracking!A:N',
      });

      const rows = response.data.values;
      const headers = rows ? rows[0] : [];
      const dataRows = rows ? rows.slice(1) : [];

      const existingIndex = dataRows.findIndex(
        (row) =>
          row[1] === record.studentId &&
          row[2] === record.pathwayId &&
          row[3] === record.moduleId &&
          row[4] === record.activityId
      );

      const rowData = this.serializeProgressRow(record);

      if (existingIndex !== -1) {
        // Update existing
        const actualRowNumber = existingIndex + 2;
        await this.sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `Progress Tracking!A${actualRowNumber}:N${actualRowNumber}`,
          valueInputOption: 'USER_ENTERED',
          requestBody: {
            values: [rowData],
          },
        });
      } else {
        // Append new
        await this.sheets.spreadsheets.values.append({
          spreadsheetId,
          range: 'Progress Tracking!A:N',
          valueInputOption: 'USER_ENTERED',
          requestBody: {
            values: [rowData],
          },
        });
      }
    } catch (error) {
      console.error('Error upserting progress record:', error);
      throw new Error(`Failed to upsert progress record: ${error}`);
    }
  }

  // ========================================================================
  // CULTURAL CONTEXTS
  // ========================================================================

  /**
   * Fetch cultural context adaptations
   */
  async getCulturalContexts(spreadsheetId: string): Promise<CulturalContext[]> {
    try {
      const response = await this.sheets.spreadsheets.values.get({
        spreadsheetId,
        range: 'Cultural Contexts!A:F',
      });

      const rows = response.data.values;
      if (!rows || rows.length === 0) {
        return [];
      }

      const headers = rows[0];
      const dataRows = rows.slice(1);

      return dataRows.map((row) => this.parseCulturalContextRow(row, headers));
    } catch (error) {
      console.error('Error fetching cultural contexts:', error);
      throw new Error(`Failed to fetch cultural contexts: ${error}`);
    }
  }

  // ========================================================================
  // PARSING UTILITIES
  // ========================================================================

  private parseStudentProfileRow(row: any[], headers: string[]): StudentProfile {
    const getValue = (colName: string) => {
      const index = headers.indexOf(colName);
      return index !== -1 ? row[index] : null;
    };

    return {
      studentId: getValue('Student ID') || '',
      name: getValue('Name') || '',
      email: getValue('Email') || '',
      gradeLevel: parseInt(getValue('Grade Level')) || 6,
      academicStrengths: (getValue('Academic Strengths') || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      growthAreas: (getValue('Growth Areas') || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      learningStyle: (getValue('Learning Style') || 'mixed') as LearningStyle,
      interests: (getValue('Interests') || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      culturalIdentityMarkers: this.parseCulturalIdentity(getValue('Cultural Identity Markers')),
      currentPathwayId: getValue('Current Pathway ID') || undefined,
      progressPercentage: parseFloat(getValue('Progress Percentage')) || 0,
      lastAssessmentDate: getValue('Last Assessment Date') ? new Date(getValue('Last Assessment Date')) : undefined,
      nextMilestone: getValue('Next Milestone') || undefined,
      createdAt: getValue('Created At') ? new Date(getValue('Created At')) : new Date(),
      updatedAt: new Date(),
    };
  }

  private serializeStudentProfileRow(profile: StudentProfile): any[] {
    return [
      profile.studentId,
      profile.name,
      profile.email,
      profile.gradeLevel,
      profile.academicStrengths.join(', '),
      profile.growthAreas.join(', '),
      profile.learningStyle,
      profile.interests.join(', '),
      JSON.stringify(profile.culturalIdentityMarkers),
      profile.currentPathwayId || '',
      profile.progressPercentage,
      profile.lastAssessmentDate ? profile.lastAssessmentDate.toISOString() : '',
      profile.nextMilestone || '',
      profile.updatedAt.toISOString(),
    ];
  }

  private parseCulturalIdentity(jsonString: string | null): CulturalIdentity {
    if (!jsonString) return {};
    try {
      return JSON.parse(jsonString);
    } catch {
      return {};
    }
  }

  private parsePathwayRow(row: any[], headers: string[]): Pathway {
    const getValue = (colName: string) => {
      const index = headers.indexOf(colName);
      return index !== -1 ? row[index] : null;
    };

    return {
      pathwayId: getValue('Pathway ID') || '',
      name: getValue('Pathway Name') || '',
      description: getValue('Description') || '',
      gradeLevels: this.parseGradeLevels(getValue('Grade Levels')),
      subjectIntegration: (getValue('Subject Integration') || '').split(',').map((s: string) => s.trim()) as Subject[],
      prerequisiteSkills: (getValue('Prerequisite Skills') || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      learningObjectives: JSON.parse(getValue('Learning Objectives') || '[]'),
      modules: JSON.parse(getValue('Modules') || '[]'),
      estimatedDurationWeeks: parseInt(getValue('Estimated Duration')) || 4,
      culturalContextTags: (getValue('Cultural Contexts') || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      difficultyLevel: parseInt(getValue('Difficulty Level')) || 3,
      createdBy: getValue('Created By') || '',
      createdAt: getValue('Created At') ? new Date(getValue('Created At')) : new Date(),
      updatedAt: new Date(),
    };
  }

  private parseGradeLevels(value: string | null): [number, number] {
    if (!value) return [6, 8];
    const parts = value.split('-');
    return [parseInt(parts[0]) || 6, parseInt(parts[1]) || 8];
  }

  private parseResourceRow(row: any[], headers: string[]): Resource {
    const getValue = (colName: string) => {
      const index = headers.indexOf(colName);
      return index !== -1 ? row[index] : null;
    };

    return {
      id: getValue('Resource ID') || '',
      title: getValue('Title') || '',
      type: (getValue('Type') || 'article') as any,
      url: getValue('URL') || undefined,
      driveId: getValue('Drive ID') || undefined,
      description: getValue('Description') || '',
      culturalContextTags: (getValue('Cultural Context Tags') || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      difficultyLevel: parseInt(getValue('Difficulty')) || 2,
    };
  }

  private parseProgressRow(row: any[], headers: string[]): ProgressRecord {
    const getValue = (colName: string) => {
      const index = headers.indexOf(colName);
      return index !== -1 ? row[index] : null;
    };

    return {
      id: getValue('ID') || '',
      studentId: getValue('Student ID') || '',
      pathwayId: getValue('Pathway ID') || '',
      moduleId: getValue('Module ID') || '',
      activityId: getValue('Activity ID') || '',
      status: (getValue('Status') || 'not_started') as any,
      startDate: getValue('Start Date') ? new Date(getValue('Start Date')) : undefined,
      completionDate: getValue('Completion Date') ? new Date(getValue('Completion Date')) : undefined,
      score: getValue('Score') ? parseFloat(getValue('Score')) : undefined,
      attempts: parseInt(getValue('Attempts')) || 0,
      timeSpentMinutes: parseInt(getValue('Time Spent')) || 0,
      feedbackReceived: getValue('Feedback Received') || undefined,
      nextRecommendedActivity: getValue('Next Recommended Activity') || undefined,
      createdAt: getValue('Created At') ? new Date(getValue('Created At')) : new Date(),
      updatedAt: new Date(),
    };
  }

  private serializeProgressRow(record: ProgressRecord): any[] {
    return [
      record.id,
      record.studentId,
      record.pathwayId,
      record.moduleId,
      record.activityId,
      record.status,
      record.startDate ? record.startDate.toISOString() : '',
      record.completionDate ? record.completionDate.toISOString() : '',
      record.score || '',
      record.attempts,
      record.timeSpentMinutes,
      record.feedbackReceived || '',
      record.nextRecommendedActivity || '',
      record.updatedAt.toISOString(),
    ];
  }

  private parseCulturalContextRow(row: any[], headers: string[]): CulturalContext {
    const getValue = (colName: string) => {
      const index = headers.indexOf(colName);
      return index !== -1 ? row[index] : null;
    };

    return {
      contextId: getValue('Context ID') || '',
      identityMarker: getValue('Identity Marker') || '',
      value: getValue('Value') || '',
      contentAdaptations: JSON.parse(getValue('Content Adaptations') || '{}'),
      exampleReferences: (getValue('Example References') || '').split(',').map((s: string) => s.trim()).filter(Boolean),
      representationResources: [],
    };
  }
}
