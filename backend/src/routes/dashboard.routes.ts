import express from 'express';
import { FirestoreService } from '../services/firestore.service';
import { DashboardStats } from '../types';

const router = express.Router();
const firestoreService = new FirestoreService();

/**
 * Get dashboard statistics for a teacher
 */
router.get('/stats/:teacherId', async (req, res) => {
  try {
    const teacherId = req.params.teacherId;

    // Get sync configs
    const configs = await firestoreService.getSyncConfigsByTeacher(teacherId);
    const activeConfigs = configs.filter(c => c.enabled);

    // Get recent sync logs
    const recentSyncs = await firestoreService.getSyncLogsByTeacher(teacherId, 10);

    // Calculate success rate
    const completedSyncs = recentSyncs.filter(s => s.status === 'success' || s.status === 'partial');
    const successRate = recentSyncs.length > 0
      ? (completedSyncs.length / recentSyncs.length) * 100
      : 0;

    const stats: DashboardStats = {
      totalConfigs: configs.length,
      activeConfigs: activeConfigs.length,
      totalSyncs: recentSyncs.length,
      recentSyncs: recentSyncs.slice(0, 5),
      successRate: Math.round(successRate),
    };

    res.json(stats);
  } catch (error: any) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get all recent sync logs for a teacher
 */
router.get('/logs/:teacherId', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20;
    const logs = await firestoreService.getSyncLogsByTeacher(req.params.teacherId, limit);
    res.json(logs);
  } catch (error: any) {
    console.error('Error fetching sync logs:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
