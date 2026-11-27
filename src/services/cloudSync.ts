import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from '../firebase';
import type { EqPresetKey, Playlist, RepeatMode, Track, UserPreferences } from '../types/music';
import {
  BLUEPRINT_LIMITS,
  clampEqGains,
  clampString,
  DEFAULT_PREFERENCES,
  isValidEntityId,
  makeSafeId,
  sanitizeTrackPayload,
} from '../utils/playerLogic';

function tsToMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const displayName = clampString(user.displayName || 'Music Listener', BLUEPRINT_LIMITS.DISPLAY_NAME_MAX);
    const photoURL = clampString(user.photoURL || '', BLUEPRINT_LIMITS.PHOTO_URL_MAX);

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        photoURL,
        volume: DEFAULT_PREFERENCES.volume,
        isShuffle: DEFAULT_PREFERENCES.isShuffle,
        repeatMode: DEFAULT_PREFERENCES.repeatMode,
        eqPreset: DEFAULT_PREFERENCES.eqPreset,
        eqGains: [...DEFAULT_PREFERENCES.eqGains],
        lastTrackId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data();
      if (existing.displayName !== displayName || existing.photoURL !== photoURL) {
        await updateDoc(userRef, {
          displayName,
          photoURL,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (prefs: UserPreferences) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      const repeatMode: RepeatMode =
        d.repeatMode === 'all' || d.repeatMode === 'one' ? d.repeatMode : 'off';
      onData({
        volume: typeof d.volume === 'number' ? Math.max(0, Math.min(1, d.volume)) : 0.8,
        isShuffle: Boolean(d.isShuffle),
        repeatMode,
        eqPreset: (typeof d.eqPreset === 'string' ? d.eqPreset : 'Flat') as EqPresetKey,
        eqGains: Array.isArray(d.eqGains) ? clampEqGains(d.eqGains) : [0, 0, 0, 0, 0],
        lastTrackId: typeof d.lastTrackId === 'string' ? d.lastTrackId : '',
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export function subscribeUserTracks(
  uid: string,
  onData: (tracks: Track[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/tracks`;
  const q = query(
    collection(db, 'users', uid, 'tracks'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const tracks: Track[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId || uid),
          title: String(d.title || 'Untitled Track'),
          artist: String(d.artist || 'Unknown Artist'),
          album: String(d.album || ''),
          format: String(d.format || 'AUDIO'),
          duration: typeof d.duration === 'number' ? d.duration : 0,
          audioUrl: String(d.audioUrl || ''),
          storagePath: String(d.storagePath || ''),
          coverUrl: String(d.coverUrl || ''),
          source: d.source === 'cloud' || d.source === 'demo' ? d.source : 'local',
          liked: Boolean(d.liked),
          fileSize: typeof d.fileSize === 'number' ? d.fileSize : 0,
          createdAtMs: tsToMillis(d.createdAt),
        };
      });
      onData(tracks);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export function subscribeUserPlaylists(
  uid: string,
  onData: (playlists: Playlist[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/playlists`;
  const q = query(
    collection(db, 'users', uid, 'playlists'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc')
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const playlists: Playlist[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId || uid),
          name: String(d.name || 'Untitled Playlist'),
          description: String(d.description || ''),
          trackIds: Array.isArray(d.trackIds) ? d.trackIds.map(String) : [],
          createdAtMs: tsToMillis(d.createdAt),
        };
      });
      onData(playlists);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export async function savePreferencesToCloud(
  uid: string,
  prefs: UserPreferences
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      volume: Math.max(0, Math.min(1, Number(prefs.volume) || 0)),
      isShuffle: Boolean(prefs.isShuffle),
      repeatMode: prefs.repeatMode,
      eqPreset: clampString(prefs.eqPreset, BLUEPRINT_LIMITS.EQ_PRESET_MAX) || 'Flat',
      eqGains: clampEqGains(prefs.eqGains),
      lastTrackId: clampString(prefs.lastTrackId, BLUEPRINT_LIMITS.ID_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function uploadAudioToCloudStorage(
  uid: string,
  trackId: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ downloadUrl: string; storagePath: string } | null> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const storagePath = `users/${uid}/tracks/${trackId}_${safeName}`.slice(
    0,
    BLUEPRINT_LIMITS.STORAGE_PATH_MAX
  );
  const storageRef = ref(storage, storagePath);

  return new Promise((resolve) => {
    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 18000);

    try {
      const task = uploadBytesResumable(storageRef, file, {
        contentType: file.type || 'audio/mpeg',
      });

      task.on(
        'state_changed',
        (snap) => {
          if (snap.totalBytes > 0 && onProgress) {
            onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
          }
        },
        () => {
          clearTimeout(timeout);
          if (!settled) {
            settled = true;
            resolve(null);
          }
        },
        async () => {
          clearTimeout(timeout);
          try {
            const downloadUrl = await getDownloadURL(task.snapshot.ref);
            if (!settled) {
              settled = true;
              resolve({ downloadUrl, storagePath });
            }
          } catch {
            if (!settled) {
              settled = true;
              resolve(null);
            }
          }
        }
      );
    } catch {
      clearTimeout(timeout);
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }
  });
}

export async function saveTrackToCloud(
  uid: string,
  rawTrack: Track
): Promise<void> {
  const clean = sanitizeTrackPayload({ ...rawTrack, ownerId: uid });
  const path = `users/${uid}/tracks/${clean.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'tracks', clean.id), {
      ownerId: uid,
      title: clean.title,
      artist: clean.artist,
      album: clean.album,
      format: clean.format,
      duration: clean.duration,
      audioUrl: clean.audioUrl,
      storagePath: clean.storagePath,
      coverUrl: clean.coverUrl.startsWith('data:') ? '' : clean.coverUrl,
      source: clean.source,
      liked: Boolean(clean.liked),
      fileSize: clean.fileSize,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTrackLikeInCloud(
  uid: string,
  trackId: string,
  liked: boolean
): Promise<void> {
  if (!isValidEntityId(trackId)) return;
  const path = `users/${uid}/tracks/${trackId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tracks', trackId), {
      liked: Boolean(liked),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function renameTrackInCloud(
  uid: string,
  trackId: string,
  title: string,
  artist: string,
  album: string
): Promise<void> {
  if (!isValidEntityId(trackId)) return;
  const path = `users/${uid}/tracks/${trackId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tracks', trackId), {
      title: clampString(title, BLUEPRINT_LIMITS.TITLE_MAX) || 'Untitled Track',
      artist: clampString(artist, BLUEPRINT_LIMITS.ARTIST_MAX) || 'Unknown Artist',
      album: clampString(album, BLUEPRINT_LIMITS.ALBUM_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTrackDurationInCloud(
  uid: string,
  trackId: string,
  duration: number
): Promise<void> {
  if (!isValidEntityId(trackId)) return;
  const path = `users/${uid}/tracks/${trackId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tracks', trackId), {
      duration: Math.max(0, Math.min(BLUEPRINT_LIMITS.MAX_DURATION, Math.round(duration))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTrackFromCloud(
  uid: string,
  track: Track
): Promise<void> {
  if (!isValidEntityId(track.id)) return;
  const path = `users/${uid}/tracks/${track.id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tracks', track.id));
    if (track.storagePath) {
      await deleteObject(ref(storage, track.storagePath)).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllTracksInCloud(
  uid: string,
  tracks: Track[]
): Promise<void> {
  const path = `users/${uid}/tracks`;
  try {
    const batch = writeBatch(db);
    for (const track of tracks) {
      if (isValidEntityId(track.id)) {
        batch.delete(doc(db, 'users', uid, 'tracks', track.id));
      }
    }
    await batch.commit();
    await Promise.all(
      tracks
        .filter((t) => Boolean(t.storagePath))
        .map((t) => deleteObject(ref(storage, t.storagePath)).catch(() => {}))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createPlaylistInCloud(
  uid: string,
  name: string,
  description: string,
  trackIds: string[] = []
): Promise<Playlist> {
  const id = makeSafeId('pl');
  const cleanName = clampString(name, BLUEPRINT_LIMITS.PLAYLIST_NAME_MAX) || 'New Playlist';
  const cleanDesc = clampString(description, BLUEPRINT_LIMITS.PLAYLIST_DESC_MAX);
  const cleanTrackIds = trackIds
    .filter(isValidEntityId)
    .slice(0, BLUEPRINT_LIMITS.PLAYLIST_TRACKS_MAX);
  const path = `users/${uid}/playlists/${id}`;

  try {
    await setDoc(doc(db, 'users', uid, 'playlists', id), {
      ownerId: uid,
      name: cleanName,
      description: cleanDesc,
      trackIds: cleanTrackIds,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      ownerId: uid,
      name: cleanName,
      description: cleanDesc,
      trackIds: cleanTrackIds,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePlaylistTracksInCloud(
  uid: string,
  playlistId: string,
  trackIds: string[]
): Promise<void> {
  if (!isValidEntityId(playlistId)) return;
  const cleanTrackIds = Array.from(new Set(trackIds.filter(isValidEntityId))).slice(
    0,
    BLUEPRINT_LIMITS.PLAYLIST_TRACKS_MAX
  );
  const path = `users/${uid}/playlists/${playlistId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'playlists', playlistId), {
      trackIds: cleanTrackIds,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlaylistInCloud(
  uid: string,
  playlistId: string
): Promise<void> {
  if (!isValidEntityId(playlistId)) return;
  const path = `users/${uid}/playlists/${playlistId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'playlists', playlistId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
