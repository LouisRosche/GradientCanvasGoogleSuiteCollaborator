import express from 'express';
import { google } from 'googleapis';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import { FirestoreService } from '../services/firestore.service';
import { Teacher } from '../types';

const router = express.Router();
const firestoreService = new FirestoreService();

/**
 * Initiate Google OAuth flow
 */
router.get('/google', (req, res) => {
  const oauth2Client = new google.auth.OAuth2(
    config.googleClientId,
    config.googleClientSecret,
    config.googleRedirectUri
  );

  const scopes = [
    'https://www.googleapis.com/auth/spreadsheets.readonly',
    'https://www.googleapis.com/auth/drive.readonly',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/userinfo.profile',
  ];

  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: scopes,
    prompt: 'consent', // Force to get refresh token
  });

  res.redirect(url);
});

/**
 * Google OAuth callback
 */
router.get('/google/callback', async (req, res) => {
  const { code } = req.query;

  if (!code || typeof code !== 'string') {
    return res.status(400).send('Missing authorization code');
  }

  try {
    const oauth2Client = new google.auth.OAuth2(
      config.googleClientId,
      config.googleClientSecret,
      config.googleRedirectUri
    );

    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    // Get user info
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data: userInfo } = await oauth2.userinfo.get();

    if (!userInfo.email) {
      return res.status(400).send('Could not retrieve user email');
    }

    // Check if teacher already exists
    let teacher = await firestoreService.getTeacherByEmail(userInfo.email);

    if (teacher) {
      // Update tokens
      await firestoreService.updateTeacher(teacher.id, {
        googleAccessToken: tokens.access_token || '',
        googleRefreshToken: tokens.refresh_token || teacher.googleRefreshToken,
        lastLoginAt: new Date(),
      });
    } else {
      // Create new teacher
      teacher = {
        id: uuidv4(),
        email: userInfo.email,
        name: userInfo.name || userInfo.email,
        googleAccessToken: tokens.access_token || '',
        googleRefreshToken: tokens.refresh_token || '',
        canvasAccessToken: '', // To be set later
        canvasDomain: config.defaultCanvasDomain,
        createdAt: new Date(),
        lastLoginAt: new Date(),
      };
      await firestoreService.createTeacher(teacher);
    }

    // Redirect to frontend with teacher ID (in production, use proper session management)
    res.redirect(`${config.frontendUrl}/auth/success?teacherId=${teacher.id}`);
  } catch (error: any) {
    console.error('OAuth error:', error);
    res.status(500).send(`Authentication failed: ${error.message}`);
  }
});

/**
 * Set Canvas credentials
 */
router.post('/canvas', async (req, res) => {
  const { teacherId, canvasAccessToken, canvasDomain } = req.body;

  if (!teacherId || !canvasAccessToken) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    await firestoreService.updateTeacher(teacherId, {
      canvasAccessToken,
      canvasDomain: canvasDomain || config.defaultCanvasDomain,
    });

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error setting Canvas credentials:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get teacher info
 */
router.get('/teacher/:teacherId', async (req, res) => {
  try {
    const teacher = await firestoreService.getTeacher(req.params.teacherId);
    if (!teacher) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    // Don't send tokens to frontend
    const { googleAccessToken, googleRefreshToken, canvasAccessToken, ...safeTeacher } = teacher;

    res.json(safeTeacher);
  } catch (error: any) {
    console.error('Error fetching teacher:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
