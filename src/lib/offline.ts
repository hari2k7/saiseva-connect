import { openDB } from 'idb';

const DB_NAME = 'saiseva-offline-store';
const STORE_NAME = 'activities-sync-queue';

export async function initDB() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    },
  });
}

export async function queueActivitySubmission(payload: any) {
  const db = await initDB();
  return db.add(STORE_NAME, {
    ...payload,
    queuedAt: Date.now(),
  });
}

export async function getQueuedActivities() {
  const db = await initDB();
  return db.getAll(STORE_NAME);
}

export async function removeQueuedActivity(id: number) {
  const db = await initDB();
  return db.delete(STORE_NAME, id);
}
