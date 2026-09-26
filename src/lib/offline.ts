import { openDB } from 'idb';

const DB_NAME = 'saiseva-offline-store';
const STORE_NAME = 'activities-sync-queue';

export async function initDB() {
  try {
    return await openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        }
      },
    });
  } catch (error) {
    console.error("Failed to initialize IndexedDB:", error);
    throw error;
  }
}

export async function queueActivitySubmission(payload: any) {
  try {
    const db = await initDB();
    return await db.add(STORE_NAME, {
      ...payload,
      queuedAt: Date.now(),
    });
  } catch (error) {
    console.error("Failed to queue activity submission:", error);
    throw new Error("Unable to access local storage for offline save. Please check your browser settings or ensure you are not in private browsing mode.");
  }
}

export async function getQueuedActivities() {
  try {
    const db = await initDB();
    return await db.getAll(STORE_NAME);
  } catch (error) {
    console.error("Failed to get queued activities:", error);
    return [];
  }
}

export async function removeQueuedActivity(id: number) {
  try {
    const db = await initDB();
    return await db.delete(STORE_NAME, id);
  } catch (error) {
    console.error("Failed to remove queued activity:", error);
  }
}
