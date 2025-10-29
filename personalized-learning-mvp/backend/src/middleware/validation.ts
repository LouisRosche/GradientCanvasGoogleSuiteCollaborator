/**
 * Request Validation Middleware
 *
 * Validates request bodies and parameters
 */

import { Request, Response, NextFunction } from 'express';
import { AppError } from './error-handler';

export const validateBody = (requiredFields: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const missingFields: string[] = [];

    for (const field of requiredFields) {
      if (req.body[field] === undefined || req.body[field] === null || req.body[field] === '') {
        missingFields.push(field);
      }
    }

    if (missingFields.length > 0) {
      throw new AppError(
        400,
        `Missing required fields: ${missingFields.join(', ')}`
      );
    }

    next();
  };
};

export const validateParams = (requiredParams: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const missingParams: string[] = [];

    for (const param of requiredParams) {
      if (!req.params[param]) {
        missingParams.push(param);
      }
    }

    if (missingParams.length > 0) {
      throw new AppError(
        400,
        `Missing required parameters: ${missingParams.join(', ')}`
      );
    }

    next();
  };
};

export const validateQuery = (requiredQuery: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const missingQuery: string[] = [];

    for (const query of requiredQuery) {
      if (!req.query[query]) {
        missingQuery.push(query);
      }
    }

    if (missingQuery.length > 0) {
      throw new AppError(
        400,
        `Missing required query parameters: ${missingQuery.join(', ')}`
      );
    }

    next();
  };
};

// Specific validators

export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validateSheetId = (sheetId: string): boolean => {
  // Google Sheet IDs are typically 44 characters long
  return sheetId.length >= 40 && /^[a-zA-Z0-9_-]+$/.test(sheetId);
};

export const validateStudentProfile = (profile: any): string[] => {
  const errors: string[] = [];

  if (!profile.studentId) {
    errors.push('studentId is required');
  }

  if (!profile.name) {
    errors.push('name is required');
  }

  if (!profile.email || !validateEmail(profile.email)) {
    errors.push('valid email is required');
  }

  if (!profile.gradeLevel || profile.gradeLevel < 6 || profile.gradeLevel > 8) {
    errors.push('gradeLevel must be between 6 and 8');
  }

  return errors;
};

export const validatePathwayAssignment = (assignment: any): string[] => {
  const errors: string[] = [];

  if (!assignment.studentId) {
    errors.push('studentId is required');
  }

  if (!assignment.pathwayId) {
    errors.push('pathwayId is required');
  }

  return errors;
};
