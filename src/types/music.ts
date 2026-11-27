export type RepeatMode = 'off' | 'all' | 'one';

export type TrackSource = 'cloud' | 'local' | 'demo';

export type FilterCategory = 'all' | 'liked' | 'cloud' | 'local';

export type NavView = 'home' | 'library' | 'playlist';

export type EqPresetKey =
  | 'Flat'
  | 'Studio Warmth'
  | 'Bass Boost'
  | 'Vocal Clarity'
  | 'Acoustic'
  | 'Late Night'
  | 'Custom';

export interface Track {
  id: string;
  ownerId: string;
  title: string;
  artist: string;
  album: string;
  format: string;
  duration: number;
  audioUrl: string;
  storagePath: string;
  coverUrl: string;
  source: TrackSource;
  liked: boolean;
  fileSize: number;
  createdAtMs: number;
  demoSeed?: number;
}

export interface Playlist {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAtMs: number;
}

export interface UserPreferences {
  volume: number;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  eqPreset: EqPresetKey;
  eqGains: [number, number, number, number, number];
  lastTrackId: string;
}

export interface UploadProgressItem {
  id: string;
  title: string;
  progress: number;
  status: 'uploading' | 'saving' | 'done' | 'local-fallback';
}
