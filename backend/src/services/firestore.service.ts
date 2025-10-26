import { Firestore } from '@google-cloud/firestore';
import { SyncConfig, Teacher, SyncLog } from '../types';
import { config } from '../config';

export class FirestoreService {
  private db: Firestore;

  constructor() {
    this.db = new Firestore({
      projectId: config.googleCloudProjectId,
    });
  }

  // Teacher methods
  async getTeacher(teacherId: string): Promise<Teacher | null> {
    const doc = await this.db.collection('teachers').doc(teacherId).get();
    return doc.exists ? (doc.data() as Teacher) : null;
  }

  async getTeacherByEmail(email: string): Promise<Teacher | null> {
    const snapshot = await this.db.collection('teachers').where('email', '==', email).limit(1).get();
    return snapshot.empty ? null : (snapshot.docs[0].data() as Teacher);
  }

  async createTeacher(teacher: Teacher): Promise<void> {
    await this.db.collection('teachers').doc(teacher.id).set(teacher);
  }

  async updateTeacher(teacherId: string, updates: Partial<Teacher>): Promise<void> {
    await this.db.collection('teachers').doc(teacherId).update({
      ...updates,
      updatedAt: new Date(),
    });
  }

  // Sync config methods
  async getSyncConfig(configId: string): Promise<SyncConfig | null> {
    const doc = await this.db.collection('sync-configs').doc(configId).get();
    return doc.exists ? (doc.data() as SyncConfig) : null;
  }

  async getSyncConfigsByTeacher(teacherId: string): Promise<SyncConfig[]> {
    const snapshot = await this.db
      .collection('sync-configs')
      .where('teacherId', '==', teacherId)
      .get();

    return snapshot.docs.map(doc => doc.data() as SyncConfig);
  }

  async getActiveSyncConfigs(): Promise<SyncConfig[]> {
    const snapshot = await this.db
      .collection('sync-configs')
      .where('enabled', '==', true)
      .get();

    return snapshot.docs.map(doc => doc.data() as SyncConfig);
  }

  async createSyncConfig(syncConfig: SyncConfig): Promise<void> {
    await this.db.collection('sync-configs').doc(syncConfig.id).set(syncConfig);
  }

  async updateSyncConfig(configId: string, updates: Partial<SyncConfig>): Promise<void> {
    await this.db.collection('sync-configs').doc(configId).update({
      ...updates,
      updatedAt: new Date(),
    });
  }

  async deleteSyncConfig(configId: string): Promise<void> {
    await this.db.collection('sync-configs').doc(configId).delete();
  }

  // Sync log methods
  async createSyncLog(syncLog: SyncLog): Promise<void> {
    await this.db.collection('sync-logs').doc(syncLog.id).set(syncLog);
  }

  async updateSyncLog(logId: string, updates: Partial<SyncLog>): Promise<void> {
    await this.db.collection('sync-logs').doc(logId).update(updates);
  }

  async getSyncLogsByConfig(configId: string, limit: number = 10): Promise<SyncLog[]> {
    const snapshot = await this.db
      .collection('sync-logs')
      .where('configId', '==', configId)
      .orderBy('startedAt', 'desc')
      .limit(limit)
      .get();

    return snapshot.docs.map(doc => doc.data() as SyncLog);
  }

  async getRecentSyncLogs(limit: number = 20): Promise<SyncLog[]> {
    const snapshot = await this.db
      .collection('sync-logs')
      .orderBy('startedAt', 'desc')
      .limit(limit)
      .get();

    return snapshot.docs.map(doc => doc.data() as SyncLog);
  }

  async getSyncLogsByTeacher(teacherId: string, limit: number = 20): Promise<SyncLog[]> {
    // First get all config IDs for this teacher
    const configs = await this.getSyncConfigsByTeacher(teacherId);
    const configIds = configs.map(c => c.id);

    if (configIds.length === 0) {
      return [];
    }

    // Get logs for these configs
    const snapshot = await this.db
      .collection('sync-logs')
      .where('configId', 'in', configIds)
      .orderBy('startedAt', 'desc')
      .limit(limit)
      .get();

    return snapshot.docs.map(doc => doc.data() as SyncLog);
  }
}
