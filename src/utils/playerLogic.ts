import type {
  EqPresetKey,
  FilterCategory,
  Playlist,
  RepeatMode,
  Track,
  UserPreferences,
} from '../types/music';

export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  DISPLAY_NAME_MAX: 100,
  PHOTO_URL_MAX: 500,
  EQ_PRESET_MAX: 40,
  TITLE_MAX: 160,
  ARTIST_MAX: 160,
  ALBUM_MAX: 160,
  FORMAT_MAX: 20,
  AUDIO_URL_MAX: 2000,
  STORAGE_PATH_MAX: 500,
  COVER_URL_MAX: 2000,
  PLAYLIST_NAME_MAX: 100,
  PLAYLIST_DESC_MAX: 300,
  PLAYLIST_TRACKS_MAX: 200,
  MAX_DURATION: 86400,
  MAX_FILE_SIZE: 524288000,
} as const;

export const EQ_BANDS = [
  { freq: 60, label: '60 Hz', role: 'Sub Bass' },
  { freq: 230, label: '230 Hz', role: 'Warmth' },
  { freq: 910, label: '910 Hz', role: 'Midrange' },
  { freq: 3600, label: '3.6 kHz', role: 'Presence' },
  { freq: 14000, label: '14 kHz', role: 'Air' },
] as const;

export const EQ_PRESETS: Record<Exclude<EqPresetKey, 'Custom'>, [number, number, number, number, number]> = {
  Flat: [0, 0, 0, 0, 0],
  'Studio Warmth': [2.5, 1.5, 0, 1, 2],
  'Bass Boost': [6, 4, 0, -1, 1],
  'Vocal Clarity': [-1.5, 0.5, 3.5, 4, 1.5],
  Acoustic: [2, 1.5, 1, 2.5, 3],
  'Late Night': [3, 2, -1.5, -2, -1],
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  volume: 0.8,
  isShuffle: false,
  repeatMode: 'off',
  eqPreset: 'Flat',
  eqGains: [0, 0, 0, 0, 0],
  lastTrackId: '',
};

export function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const rem = total % 60;
  if (hours > 0) {
    return `${hours}:${mins < 10 ? '0' : ''}${mins}:${rem < 10 ? '0' : ''}${rem}`;
  }
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatCountdown(secondsLeft: number): string {
  if (!Number.isFinite(secondsLeft) || secondsLeft <= 0) return '0:00';
  const m = Math.floor(secondsLeft / 60);
  const s = Math.floor(secondsLeft % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function makeSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 24) || 'item';
  const rand = Math.random().toString(36).slice(2, 10);
  return `${cleanPrefix}_${Date.now()}_${rand}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

export function isValidEntityId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= BLUEPRINT_LIMITS.ID_MAX &&
    BLUEPRINT_LIMITS.ID_PATTERN.test(id)
  );
}

export function clampString(value: string, maxLength: number): string {
  return String(value ?? '').trim().slice(0, maxLength);
}

export function clampEqGains(
  gains: number[]
): [number, number, number, number, number] {
  const out: number[] = [];
  for (let i = 0; i < 5; i++) {
    const raw = Number(gains[i] ?? 0);
    const clamped = Number.isFinite(raw) ? Math.max(-12, Math.min(12, Math.round(raw * 2) / 2)) : 0;
    out.push(clamped);
  }
  return out as [number, number, number, number, number];
}

export function parseFilenameMetadata(filename: string): {
  title: string;
  artist: string;
  album: string;
  format: string;
} {
  const trimmed = filename.trim();
  const extMatch = trimmed.match(/\.([a-zA-Z0-9]+)$/);
  const format = (extMatch ? extMatch[1].toUpperCase() : 'AUDIO').slice(0, BLUEPRINT_LIMITS.FORMAT_MAX);
  const base = trimmed.replace(/\.[^/.]+$/, '').replace(/^\d+[\s._-]+/, '').trim();
  const parts = base.split(/\s+-\s+/);

  if (parts.length >= 2 && parts[0].trim() && parts[1].trim()) {
    return {
      artist: clampString(parts[0], BLUEPRINT_LIMITS.ARTIST_MAX),
      title: clampString(parts.slice(1).join(' - '), BLUEPRINT_LIMITS.TITLE_MAX),
      album: clampString(`Library · ${format}`, BLUEPRINT_LIMITS.ALBUM_MAX),
      format,
    };
  }

  return {
    artist: 'Unknown Artist',
    title: clampString(base || 'Untitled Track', BLUEPRINT_LIMITS.TITLE_MAX),
    album: clampString(`Library · ${format}`, BLUEPRINT_LIMITS.ALBUM_MAX),
    format,
  };
}

export function sanitizeTrackPayload(track: Track): Track {
  return {
    ...track,
    id: isValidEntityId(track.id) ? track.id : makeSafeId('trk'),
    title: clampString(track.title, BLUEPRINT_LIMITS.TITLE_MAX) || 'Untitled Track',
    artist: clampString(track.artist, BLUEPRINT_LIMITS.ARTIST_MAX) || 'Unknown Artist',
    album: clampString(track.album, BLUEPRINT_LIMITS.ALBUM_MAX),
    format: clampString(track.format || 'AUDIO', BLUEPRINT_LIMITS.FORMAT_MAX),
    duration: Math.max(0, Math.min(BLUEPRINT_LIMITS.MAX_DURATION, Math.round(track.duration || 0))),
    audioUrl: clampString(track.audioUrl, BLUEPRINT_LIMITS.AUDIO_URL_MAX),
    storagePath: clampString(track.storagePath, BLUEPRINT_LIMITS.STORAGE_PATH_MAX),
    coverUrl: clampString(track.coverUrl, BLUEPRINT_LIMITS.COVER_URL_MAX),
    fileSize: Math.max(0, Math.min(BLUEPRINT_LIMITS.MAX_FILE_SIZE, Math.round(track.fileSize || 0))),
  };
}

export function sanitizePlaylistInput(name: string, description: string): {
  name: string;
  description: string;
} | null {
  const cleanName = clampString(name, BLUEPRINT_LIMITS.PLAYLIST_NAME_MAX);
  if (!cleanName) return null;
  return {
    name: cleanName,
    description: clampString(description, BLUEPRINT_LIMITS.PLAYLIST_DESC_MAX),
  };
}

export function cycleRepeatMode(current: RepeatMode): RepeatMode {
  if (current === 'off') return 'all';
  if (current === 'all') return 'one';
  return 'off';
}

export function getNextTrackIndex(
  tracks: Track[],
  currentIndex: number,
  isShuffle: boolean,
  repeatMode: RepeatMode,
  isManualSkip: boolean,
  rng: () => number = Math.random
): number {
  if (tracks.length === 0) return -1;
  if (!isManualSkip && repeatMode === 'one' && currentIndex >= 0 && currentIndex < tracks.length) {
    return currentIndex;
  }
  if (tracks.length === 1) {
    return repeatMode === 'off' && !isManualSkip ? -1 : 0;
  }
  if (isShuffle) {
    let next = Math.floor(rng() * tracks.length);
    if (next === currentIndex) {
      next = (currentIndex + 1) % tracks.length;
    }
    return next;
  }
  const candidate = currentIndex + 1;
  if (candidate >= tracks.length) {
    return repeatMode === 'off' && !isManualSkip ? -1 : 0;
  }
  return candidate;
}

export function getPrevTrackIndex(
  tracks: Track[],
  currentIndex: number,
  currentTimeSec: number,
  historyIds: string[]
): { index: number; restartCurrent: boolean; nextHistory: string[] } {
  if (tracks.length === 0) {
    return { index: -1, restartCurrent: false, nextHistory: historyIds };
  }
  if (currentTimeSec > 3 && currentIndex >= 0) {
    return { index: currentIndex, restartCurrent: true, nextHistory: historyIds };
  }
  if (historyIds.length > 0) {
    const remaining = [...historyIds];
    while (remaining.length > 0) {
      const prevId = remaining.pop()!;
      const foundIdx = tracks.findIndex((t) => t.id === prevId);
      if (foundIdx >= 0 && foundIdx !== currentIndex) {
        return { index: foundIdx, restartCurrent: false, nextHistory: remaining };
      }
    }
  }
  const fallback = currentIndex <= 0 ? tracks.length - 1 : currentIndex - 1;
  return { index: fallback, restartCurrent: false, nextHistory: [] };
}

export function filterTracks(
  tracks: Track[],
  category: FilterCategory,
  searchQuery: string,
  activePlaylist: Playlist | null
): Track[] {
  let result = tracks;

  if (activePlaylist) {
    const idSet = new Set(activePlaylist.trackIds);
    const byId = new Map(tracks.map((t) => [t.id, t]));
    result = activePlaylist.trackIds
      .map((id) => byId.get(id))
      .filter((t): t is Track => Boolean(t && idSet.has(t.id)));
  } else if (category === 'liked') {
    result = result.filter((t) => t.liked);
  } else if (category === 'cloud') {
    result = result.filter((t) => t.source === 'cloud');
  } else if (category === 'local') {
    result = result.filter((t) => t.source === 'local');
  }

  const q = searchQuery.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        t.format.toLowerCase().includes(q)
    );
  }

  return result;
}
