// idb is loaded only in the browser, when the queue is first used. Importing it at the top made
// server rendering of every page fail ("Element type is invalid") after the Next.js 14.2.35 update.
async function loadOpenDB() {
  const { openDB } = await import('idb');
  return openDB;
}

const DB_NAME = 'saiseva-offline-store';
const STORE_NAME = 'activities-sync-queue';

export async function initDB() {
  try {
    const openDB = await loadOpenDB();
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

// Random ID for one offline entry; the server uses it to ignore repeats of the same entry.
export function newClientRef(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function queueActivitySubmission(payload: any) {
  try {
    const db = await initDB();
    return await db.add(STORE_NAME, {
      ...payload,
      client_ref: payload.client_ref || newClientRef(),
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

// Saves changes to a queued entry (e.g. after some of its offline photos were uploaded).
export async function updateQueuedActivity(item: any) {
  const db = await initDB();
  return await db.put(STORE_NAME, item);
}
