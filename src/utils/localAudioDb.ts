const DB_NAME = 'spotify_studio_audio_v1';
const DB_VERSION = 1;
const STORE_AUDIO = 'audio_blobs';

interface StoredAudioRecord {
  id: string;
  blob: Blob;
  coverDataUrl?: string;
  updatedAt: number;
}

const activeBlobUrls = new Map<string, string>();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalAudioBlob(
  id: string,
  blob: Blob,
  coverDataUrl?: string
): Promise<string> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_AUDIO, 'readwrite');
      const store = tx.objectStore(STORE_AUDIO);
      const record: StoredAudioRecord = {
        id,
        blob,
        coverDataUrl,
        updatedAt: Date.now(),
      };
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Continue with in-memory ObjectURL if IndexedDB is blocked in private mode
  }

  const existing = activeBlobUrls.get(id);
  if (existing) URL.revokeObjectURL(existing);
  const url = URL.createObjectURL(blob);
  activeBlobUrls.set(id, url);
  return url;
}

export async function getLocalAudioUrl(id: string): Promise<string | null> {
  const cached = activeBlobUrls.get(id);
  if (cached) return cached;

  try {
    const db = await openDb();
    const record = await new Promise<StoredAudioRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_AUDIO, 'readonly');
      const req = tx.objectStore(STORE_AUDIO).get(id);
      req.onsuccess = () => resolve(req.result as StoredAudioRecord | undefined);
      req.onerror = () => reject(req.error);
    });

    if (!record?.blob) return null;
    const url = URL.createObjectURL(record.blob);
    activeBlobUrls.set(id, url);
    return url;
  } catch {
    return null;
  }
}

export async function getLocalCoverUrl(id: string): Promise<string | null> {
  try {
    const db = await openDb();
    const record = await new Promise<StoredAudioRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_AUDIO, 'readonly');
      const req = tx.objectStore(STORE_AUDIO).get(id);
      req.onsuccess = () => resolve(req.result as StoredAudioRecord | undefined);
      req.onerror = () => reject(req.error);
    });
    return record?.coverDataUrl || null;
  } catch {
    return null;
  }
}

export async function deleteLocalAudioBlob(id: string): Promise<void> {
  const existing = activeBlobUrls.get(id);
  if (existing) {
    URL.revokeObjectURL(existing);
    activeBlobUrls.delete(id);
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_AUDIO, 'readwrite');
      tx.objectStore(STORE_AUDIO).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore storage cleanup errors
  }
}

export async function clearAllLocalAudioBlobs(): Promise<void> {
  activeBlobUrls.forEach((url) => URL.revokeObjectURL(url));
  activeBlobUrls.clear();
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_AUDIO, 'readwrite');
      tx.objectStore(STORE_AUDIO).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore cleanup errors
  }
}
