import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  CheckCircle2,
  Cloud,
  FolderOpen,
  Heart,
  Home,
  Library,
  MonitorDown,
  Moon,
  Pause,
  Play,
  Plus,
  Search,
  Sliders,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AudioVisualizer } from './components/AudioVisualizer';
import { DesktopExeModal } from './components/DesktopExeModal';
import { EqualizerModal } from './components/EqualizerModal';
import {
  AddToPlaylistModal,
  ConfirmClearModal,
  CreatePlaylistModal,
  RenameTrackModal,
  SleepTimerModal,
} from './components/Modals';
import { PlayerBar } from './components/PlayerBar';
import { Sidebar } from './components/Sidebar';
import { TrackList } from './components/TrackList';
import { auth, googleProvider } from './firebase';
import {
  clearAllTracksInCloud,
  createPlaylistInCloud,
  deletePlaylistInCloud,
  deleteTrackFromCloud,
  ensureUserProfile,
  renameTrackInCloud,
  savePreferencesToCloud,
  saveTrackToCloud,
  subscribeUserPlaylists,
  subscribeUserProfile,
  subscribeUserTracks,
  updatePlaylistTracksInCloud,
  updateTrackDurationInCloud,
  updateTrackLikeInCloud,
  uploadAudioToCloudStorage,
} from './services/cloudSync';
import type {
  EqPresetKey,
  FilterCategory,
  NavView,
  Playlist,
  Track,
  UploadProgressItem,
  UserPreferences,
} from './types/music';
import { readAudioFileMetadata } from './utils/audioMetadata';
import { createStarterDemoTracks, getDemoAudioUrl } from './utils/demoAudio';
import {
  clearAllLocalAudioBlobs,
  deleteLocalAudioBlob,
  getLocalAudioUrl,
  getLocalCoverUrl,
  saveLocalAudioBlob,
} from './utils/localAudioDb';
import {
  clampEqGains,
  cycleRepeatMode,
  DEFAULT_PREFERENCES,
  EQ_BANDS,
  EQ_PRESETS,
  filterTracks,
  formatCountdown,
  getNextTrackIndex,
  getPrevTrackIndex,
  makeSafeId,
  sanitizePlaylistInput,
} from './utils/playerLogic';

const LS_TRACKS_KEY = 'spotify_studio_tracks_v2';
const LS_PLAYLISTS_KEY = 'spotify_studio_playlists_v2';
const LS_PREFS_KEY = 'spotify_studio_prefs_v2';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    desktopBridge?: {
      isDesktop: boolean;
      platform: string;
      onMediaKey: (cb: (action: 'play-pause' | 'next' | 'prev') => void) => () => void;
    };
  }
}

function loadLocalTracks(): Track[] {
  try {
    const raw = localStorage.getItem(LS_TRACKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Track[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Fall back to starter tracks
  }
  return createStarterDemoTracks('local');
}

function loadLocalPlaylists(): Playlist[] {
  try {
    const raw = localStorage.getItem(LS_PLAYLISTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Playlist[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore parse error
  }
  return [];
}

function loadLocalPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem(LS_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserPreferences>;
      return {
        volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : 0.8,
        isShuffle: Boolean(parsed.isShuffle),
        repeatMode: parsed.repeatMode === 'all' || parsed.repeatMode === 'one' ? parsed.repeatMode : 'off',
        eqPreset: (parsed.eqPreset || 'Flat') as EqPresetKey,
        eqGains: Array.isArray(parsed.eqGains) ? clampEqGains(parsed.eqGains) : [0, 0, 0, 0, 0],
        lastTrackId: typeof parsed.lastTrackId === 'string' ? parsed.lastTrackId : '',
      };
    }
  } catch {
    // Ignore parse error
  }
  return { ...DEFAULT_PREFERENCES };
}

export default function App() {
  // Core library & auth state
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [cloudError, setCloudError] = useState<Error | null>(null);

  const [tracks, setTracks] = useState<Track[]>(() => loadLocalTracks());
  const [playlists, setPlaylists] = useState<Playlist[]>(() => loadLocalPlaylists());
  const [prefs, setPrefs] = useState<UserPreferences>(() => loadLocalPrefs());
  const [localCoverMap, setLocalCoverMap] = useState<Record<string, string>>({});

  // Playback state
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(
    () => loadLocalPrefs().lastTrackId || null
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playHistory, setPlayHistory] = useState<string[]>([]);

  // Navigation & filter state
  const [activeNav, setActiveNav] = useState<NavView>('home');
  const [activeCategory, setActiveCategory] = useState<FilterCategory>('all');
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & UI feedback
  const [renamingTrack, setRenamingTrack] = useState<Track | null>(null);
  const [playlistTargetTrack, setPlaylistTargetTrack] = useState<Track | null>(null);
  const [showSleepModal, setShowSleepModal] = useState(false);
  const [showEqModal, setShowEqModal] = useState(false);
  const [showCreatePlaylistModal, setShowCreatePlaylistModal] = useState(false);
  const [showDesktopModal, setShowDesktopModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [uploads, setUploads] = useState<UploadProgressItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Sleep timer state
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState(0);

  // PWA install prompt
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  // Refs for audio engine, Web Audio graph, and inputs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const filtersRef = useRef<BiquadFilterNode[]>([]);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const prefsSyncTimerRef = useRef<number | null>(null);

  if (cloudError) {
    throw cloudError;
  }

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Persist local state when in offline mode
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(LS_TRACKS_KEY, JSON.stringify(tracks));
      } catch {
        // Quota exceeded fallback
      }
    }
  }, [tracks, user]);

  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem(LS_PLAYLISTS_KEY, JSON.stringify(playlists));
      } catch {
        // Ignore storage error
      }
    }
  }, [playlists, user]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage error
    }
    if (user) {
      if (prefsSyncTimerRef.current) window.clearTimeout(prefsSyncTimerRef.current);
      prefsSyncTimerRef.current = window.setTimeout(() => {
        savePreferencesToCloud(user.uid, prefs).catch(() => {
          setSyncStatus('error');
        });
      }, 450);
    }
  }, [prefs, user]);

  // Hydrate embedded local covers from IndexedDB
  useEffect(() => {
    let active = true;
    const localIds = tracks
      .filter((t) => t.source === 'local' && !t.coverUrl && !localCoverMap[t.id])
      .map((t) => t.id);

    if (localIds.length === 0) return;

    Promise.all(
      localIds.map(async (id) => ({ id, url: await getLocalCoverUrl(id) }))
    ).then((results) => {
      if (!active) return;
      const updates: Record<string, string> = {};
      for (const r of results) {
        if (r.url) updates[r.id] = r.url;
      }
      if (Object.keys(updates).length > 0) {
        setLocalCoverMap((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      active = false;
    };
  }, [tracks, localCoverMap]);

  // PWA install prompt listener
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Firebase Auth & Real-Time Firestore Subscriptions
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubTracks: (() => void) | null = null;
    let unsubPlaylists: (() => void) | null = null;

    const cleanupSubs = () => {
      unsubProfile?.();
      unsubTracks?.();
      unsubPlaylists?.();
      unsubProfile = null;
      unsubTracks = null;
      unsubPlaylists = null;
    };

    const unsubAuth = onAuthStateChanged(auth, async (nextUser) => {
      cleanupSubs();
      setUser(nextUser);

      if (!nextUser) {
        setSyncStatus('local');
        setTracks(loadLocalTracks());
        setPlaylists(loadLocalPlaylists());
        return;
      }

      setSyncStatus('syncing');
      try {
        await ensureUserProfile(nextUser);

        unsubProfile = subscribeUserProfile(
          nextUser.uid,
          (cloudPrefs) => {
            setPrefs((prev) => ({ ...prev, ...cloudPrefs }));
            setSyncStatus('synced');
          },
          (err) => {
            setSyncStatus('error');
            setCloudError(err);
          }
        );

        unsubTracks = subscribeUserTracks(
          nextUser.uid,
          (cloudTracks) => {
            if (cloudTracks.length === 0) {
              // Seed user's first cloud session with starter demo tracks so library is immediately playable
              const starters = createStarterDemoTracks(nextUser.uid);
              Promise.all(starters.map((t) => saveTrackToCloud(nextUser.uid, t))).catch(() => {});
              setTracks(starters);
            } else {
              setTracks(cloudTracks);
            }
            setSyncStatus('synced');
          },
          (err) => {
            setSyncStatus('error');
            setCloudError(err);
          }
        );

        unsubPlaylists = subscribeUserPlaylists(
          nextUser.uid,
          (cloudPlaylists) => {
            setPlaylists(cloudPlaylists);
            setSyncStatus('synced');
          },
          (err) => {
            setSyncStatus('error');
            setCloudError(err);
          }
        );
      } catch (err) {
        setSyncStatus('error');
        setCloudError(err instanceof Error ? err : new Error(String(err)));
      }
    });

    return () => {
      cleanupSubs();
      unsubAuth();
    };
  }, []);

  // Initialize Web Audio API Graph (5-Band Biquad EQ + AnalyserNode) on first playback interaction
  const ensureAudioGraph = useCallback(() => {
    const audioEl = audioRef.current;
    if (!audioEl || audioCtxRef.current) {
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audioEl);
      const filters = EQ_BANDS.map((band, idx) => {
        const filter = ctx.createBiquadFilter();
        filter.type = idx === 0 ? 'lowshelf' : idx === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = band.freq;
        filter.Q.value = 1.1;
        filter.gain.value = prefs.eqGains[idx] ?? 0;
        return filter;
      });

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.82;

      let prevNode: AudioNode = source;
      for (const f of filters) {
        prevNode.connect(f);
        prevNode = f;
      }
      prevNode.connect(analyser);
      analyser.connect(ctx.destination);

      audioCtxRef.current = ctx;
      filtersRef.current = filters;
      setAnalyserNode(analyser);
    } catch {
      // Fall back to direct HTML5 audio playback if Web Audio is restricted
    }
  }, [prefs.eqGains]);

  // Apply real-time EQ gains to BiquadFilterNodes
  useEffect(() => {
    filtersRef.current.forEach((filter, idx) => {
      const target = prefs.eqGains[idx] ?? 0;
      if (audioCtxRef.current) {
        filter.gain.setTargetAtTime(target, audioCtxRef.current.currentTime, 0.03);
      } else {
        filter.gain.value = target;
      }
    });
  }, [prefs.eqGains]);

  // Apply master volume to audio element
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : prefs.volume;
    }
  }, [prefs.volume, isMuted]);

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === activePlaylistId) || null,
    [playlists, activePlaylistId]
  );

  const visibleTracks = useMemo(
    () => filterTracks(tracks, activeCategory, searchQuery, activePlaylist),
    [tracks, activeCategory, searchQuery, activePlaylist]
  );

  const currentTrackIndex = useMemo(
    () => tracks.findIndex((t) => t.id === currentTrackId),
    [tracks, currentTrackId]
  );

  const currentTrack = currentTrackIndex >= 0 ? tracks[currentTrackIndex] : null;
  const likedCount = useMemo(() => tracks.filter((t) => t.liked).length, [tracks]);

  // Resolve playable source URL (demo WAV blob, IndexedDB blob, or Cloud Storage URL)
  const resolveTrackSource = useCallback(async (track: Track): Promise<string | null> => {
    if (track.source === 'demo' || track.audioUrl.startsWith('demo://')) {
      return getDemoAudioUrl(track.id);
    }
    if (track.audioUrl && track.audioUrl !== 'local-indexeddb' && !track.audioUrl.startsWith('blob:')) {
      return track.audioUrl;
    }
    return getLocalAudioUrl(track.id);
  }, []);

  const loadAndPlayTrack = useCallback(
    async (trackId: string, autoPlay: boolean, pushHistory = true) => {
      const target = tracks.find((t) => t.id === trackId);
      const audioEl = audioRef.current;
      if (!target || !audioEl) return;

      if (pushHistory && currentTrackId && currentTrackId !== trackId) {
        setPlayHistory((prev) => [...prev.slice(-30), currentTrackId]);
      }

      setCurrentTrackId(trackId);
      setPrefs((prev) =>
        prev.lastTrackId === trackId ? prev : { ...prev, lastTrackId: trackId }
      );
      setCurrentTime(0);
      setDuration(target.duration || 0);

      const resolvedUrl = await resolveTrackSource(target);
      if (!resolvedUrl) {
        setIsPlaying(false);
        showToast('Audio file is stored on another device. Re-import locally or sign in with cloud storage.');
        return;
      }

      ensureAudioGraph();
      audioEl.crossOrigin = resolvedUrl.startsWith('http') ? 'anonymous' : null;
      audioEl.src = resolvedUrl;
      audioEl.load();

      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: target.title,
          artist: target.artist,
          album: target.album || 'Spotify Studio',
        });
      }

      if (autoPlay) {
        try {
          await audioEl.play();
          setIsPlaying(true);
        } catch {
          setIsPlaying(false);
        }
      }
    },
    [tracks, currentTrackId, resolveTrackSource, ensureAudioGraph, showToast]
  );

  const handleTogglePlay = useCallback(async () => {
    const audioEl = audioRef.current;
    if (!audioEl) return;

    if (!currentTrack) {
      const first = visibleTracks[0] || tracks[0];
      if (first) {
        await loadAndPlayTrack(first.id, true, false);
      } else {
        fileInputRef.current?.click();
      }
      return;
    }

    if (!audioEl.src) {
      await loadAndPlayTrack(currentTrack.id, true, false);
      return;
    }

    ensureAudioGraph();
    if (audioEl.paused) {
      try {
        await audioEl.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      audioEl.pause();
      setIsPlaying(false);
    }
  }, [currentTrack, visibleTracks, tracks, loadAndPlayTrack, ensureAudioGraph]);

  const handleRowPlay = useCallback(
    async (trackId: string) => {
      if (trackId === currentTrackId) {
        await handleTogglePlay();
      } else {
        await loadAndPlayTrack(trackId, true);
      }
    },
    [currentTrackId, handleTogglePlay, loadAndPlayTrack]
  );

  const handleNext = useCallback(
    async (isManualSkip = true) => {
      if (tracks.length === 0) return;
      const nextIdx = getNextTrackIndex(
        tracks,
        currentTrackIndex,
        prefs.isShuffle,
        prefs.repeatMode,
        isManualSkip
      );
      if (nextIdx < 0) {
        setIsPlaying(false);
        return;
      }
      if (nextIdx === currentTrackIndex && audioRef.current) {
        audioRef.current.currentTime = 0;
        await audioRef.current.play().catch(() => {});
        setIsPlaying(true);
        return;
      }
      await loadAndPlayTrack(tracks[nextIdx].id, true);
    },
    [tracks, currentTrackIndex, prefs.isShuffle, prefs.repeatMode, loadAndPlayTrack]
  );

  const handlePrev = useCallback(async () => {
    if (tracks.length === 0) return;
    const res = getPrevTrackIndex(tracks, currentTrackIndex, currentTime, playHistory);
    if (res.restartCurrent && audioRef.current) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    setPlayHistory(res.nextHistory);
    if (res.index >= 0) {
      await loadAndPlayTrack(tracks[res.index].id, true, false);
    }
  }, [tracks, currentTrackIndex, currentTime, playHistory, loadAndPlayTrack]);

  // Wire HTML5 Audio element events
  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl) return;

    const onTimeUpdate = () => {
      setCurrentTime(audioEl.currentTime || 0);
      if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
        setDuration(audioEl.duration);
      }
    };

    const onLoadedMetadata = () => {
      if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
        const dur = Math.round(audioEl.duration);
        setDuration(audioEl.duration);
        if (currentTrack && currentTrack.duration === 0) {
          setTracks((prev) =>
            prev.map((t) => (t.id === currentTrack.id ? { ...t, duration: dur } : t))
          );
          if (user) {
            updateTrackDurationInCloud(user.uid, currentTrack.id, dur).catch(() => {});
          }
        }
      }
    };

    const onEnded = () => {
      void handleNext(false);
    };

    const onPause = () => setIsPlaying(false);
    const onPlay = () => setIsPlaying(true);

    audioEl.addEventListener('timeupdate', onTimeUpdate);
    audioEl.addEventListener('loadedmetadata', onLoadedMetadata);
    audioEl.addEventListener('ended', onEnded);
    audioEl.addEventListener('pause', onPause);
    audioEl.addEventListener('play', onPlay);

    return () => {
      audioEl.removeEventListener('timeupdate', onTimeUpdate);
      audioEl.removeEventListener('loadedmetadata', onLoadedMetadata);
      audioEl.removeEventListener('ended', onEnded);
      audioEl.removeEventListener('pause', onPause);
      audioEl.removeEventListener('play', onPlay);
    };
  }, [handleNext, currentTrack, user]);

  // Hardware Media Session & Electron global shortcut bridge
  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => void handleTogglePlay());
      navigator.mediaSession.setActionHandler('pause', () => void handleTogglePlay());
      navigator.mediaSession.setActionHandler('nexttrack', () => void handleNext(true));
      navigator.mediaSession.setActionHandler('previoustrack', () => void handlePrev());
    }

    const unsubDesktop = window.desktopBridge?.onMediaKey((action) => {
      if (action === 'play-pause') void handleTogglePlay();
      if (action === 'next') void handleNext(true);
      if (action === 'prev') void handlePrev();
    });

    return () => {
      unsubDesktop?.();
    };
  }, [handleTogglePlay, handleNext, handlePrev]);

  // Sleep Timer Countdown (Fixes the original HTML modal toggle bug!)
  useEffect(() => {
    if (sleepSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSleepSecondsLeft((prev) => {
        if (prev <= 1) {
          audioRef.current?.pause();
          setIsPlaying(false);
          showToast('Sleep timer finished — playback paused');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepSecondsLeft > 0, showToast]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        setRenamingTrack(null);
        setPlaylistTargetTrack(null);
        setShowSleepModal(false);
        setShowEqModal(false);
        setShowCreatePlaylistModal(false);
        setShowDesktopModal(false);
        setShowClearConfirm(false);
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        void handleTogglePlay();
      } else if (e.code === 'ArrowRight' && audioRef.current && duration > 0) {
        audioRef.current.currentTime = Math.min(duration, audioRef.current.currentTime + 5);
      } else if (e.code === 'ArrowLeft' && audioRef.current) {
        audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 5);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setIsMuted(false);
        setPrefs((p) => ({ ...p, volume: Math.min(1, Number((p.volume + 0.05).toFixed(2))) }));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setPrefs((p) => ({ ...p, volume: Math.max(0, Number((p.volume - 0.05).toFixed(2))) }));
      } else if (e.key.toLowerCase() === 'm') {
        setIsMuted((m) => !m);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, duration]);

  // Audio file import (IndexedDB local persistence + Firebase Cloud Storage & Firestore sync)
  const processAudioFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const allowedExts = /\.(mp3|m4a|aac|wav|ogg|flac|opus|webm)$/i;
      const validFiles = Array.from(fileList).filter(
        (f) => f.type.startsWith('audio/') || allowedExts.test(f.name)
      );

      if (validFiles.length === 0) {
        showToast('No supported audio files found (MP3, WAV, FLAC, M4A, OGG).');
        return;
      }

      showToast(`Importing ${validFiles.length} audio ${validFiles.length === 1 ? 'file' : 'files'}...`);
      let firstAddedId: string | null = null;

      for (const file of validFiles) {
        const trackId = makeSafeId('trk');
        if (!firstAddedId) firstAddedId = trackId;

        const meta = await readAudioFileMetadata(file);
        await saveLocalAudioBlob(trackId, file, meta.coverDataUrl || undefined);

        if (meta.coverDataUrl) {
          setLocalCoverMap((prev) => ({ ...prev, [trackId]: meta.coverDataUrl }));
        }

        let audioUrl = 'local-indexeddb';
        let storagePath = '';
        let source: Track['source'] = 'local';

        if (user) {
          setUploads((prev) => [
            ...prev,
            { id: trackId, title: meta.title, progress: 5, status: 'uploading' },
          ]);

          const uploaded = await uploadAudioToCloudStorage(
            user.uid,
            trackId,
            file,
            (pct) => {
              setUploads((prev) =>
                prev.map((u) => (u.id === trackId ? { ...u, progress: pct } : u))
              );
            }
          );

          if (uploaded) {
            audioUrl = uploaded.downloadUrl;
            storagePath = uploaded.storagePath;
            source = 'cloud';
            setUploads((prev) =>
              prev.map((u) => (u.id === trackId ? { ...u, progress: 100, status: 'done' } : u))
            );
          } else {
            setUploads((prev) =>
              prev.map((u) =>
                u.id === trackId ? { ...u, progress: 100, status: 'local-fallback' } : u
              )
            );
          }
        }

        const newTrack: Track = {
          id: trackId,
          ownerId: user?.uid || 'local',
          title: meta.title,
          artist: meta.artist,
          album: meta.album,
          format: meta.format,
          duration: 0,
          audioUrl,
          storagePath,
          coverUrl: '',
          source,
          liked: false,
          fileSize: file.size,
          createdAtMs: Date.now(),
        };

        if (user) {
          await saveTrackToCloud(user.uid, newTrack);
        } else {
          setTracks((prev) => [newTrack, ...prev]);
        }

        window.setTimeout(() => {
          setUploads((prev) => prev.filter((u) => u.id !== trackId));
        }, 2400);
      }

      showToast(
        user
          ? `Imported & synced ${validFiles.length} ${validFiles.length === 1 ? 'track' : 'tracks'}`
          : `Saved ${validFiles.length} ${validFiles.length === 1 ? 'track' : 'tracks'} for offline playback`
      );
    },
    [user, showToast]
  );

  // Track actions
  const handleToggleLike = useCallback(
    (trackId: string) => {
      const target = tracks.find((t) => t.id === trackId);
      if (!target) return;
      const nextLiked = !target.liked;
      setTracks((prev) =>
        prev.map((t) => (t.id === trackId ? { ...t, liked: nextLiked } : t))
      );
      if (user) {
        updateTrackLikeInCloud(user.uid, trackId, nextLiked).catch(() => {});
      }
      showToast(nextLiked ? `Added "${target.title}" to Liked Songs` : `Removed "${target.title}" from Liked Songs`);
    },
    [tracks, user, showToast]
  );

  const handleRenameTrack = useCallback(
    (trackId: string, title: string, artist: string, album: string) => {
      setTracks((prev) =>
        prev.map((t) => (t.id === trackId ? { ...t, title, artist, album } : t))
      );
      if (user) {
        renameTrackInCloud(user.uid, trackId, title, artist, album).catch(() => {});
      }
      showToast(`Updated "${title}"`);
    },
    [user, showToast]
  );

  const handleRemoveTrack = useCallback(
    async (trackId: string) => {
      const target = tracks.find((t) => t.id === trackId);
      if (!target) return;

      if (currentTrackId === trackId && audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
        setIsPlaying(false);
        setCurrentTrackId(null);
        setCurrentTime(0);
        setDuration(0);
      }

      setTracks((prev) => prev.filter((t) => t.id !== trackId));
      await deleteLocalAudioBlob(trackId);
      if (user) {
        deleteTrackFromCloud(user.uid, target).catch(() => {});
      }
      showToast(`Removed "${target.title}"`);
    },
    [tracks, currentTrackId, user, showToast]
  );

  const handleClearLibrary = useCallback(async () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    setIsPlaying(false);
    setCurrentTrackId(null);
    setCurrentTime(0);
    setDuration(0);

    const snapshot = [...tracks];
    setTracks([]);
    await clearAllLocalAudioBlobs();
    if (user) {
      await clearAllTracksInCloud(user.uid, snapshot).catch(() => {});
    }
    showToast('Library cleared');
  }, [tracks, user, showToast]);

  // Playlist actions
  const handleCreatePlaylist = useCallback(
    async (name: string, description: string) => {
      const valid = sanitizePlaylistInput(name, description);
      if (!valid) return;
      if (user) {
        const created = await createPlaylistInCloud(user.uid, valid.name, valid.description);
        setActivePlaylistId(created.id);
        setActiveNav('playlist');
      } else {
        const localPl: Playlist = {
          id: makeSafeId('pl'),
          ownerId: 'local',
          name: valid.name,
          description: valid.description,
          trackIds: [],
          createdAtMs: Date.now(),
        };
        setPlaylists((prev) => [localPl, ...prev]);
        setActivePlaylistId(localPl.id);
        setActiveNav('playlist');
      }
      showToast(`Created playlist "${valid.name}"`);
    },
    [user, showToast]
  );

  const handleToggleTrackInPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      const exists = pl.trackIds.includes(trackId);
      const nextIds = exists
        ? pl.trackIds.filter((id) => id !== trackId)
        : [...pl.trackIds, trackId];

      setPlaylists((prev) =>
        prev.map((p) => (p.id === playlistId ? { ...p, trackIds: nextIds } : p))
      );
      if (user) {
        updatePlaylistTracksInCloud(user.uid, playlistId, nextIds).catch(() => {});
      }
      showToast(exists ? `Removed from "${pl.name}"` : `Added to "${pl.name}"`);
    },
    [playlists, user, showToast]
  );

  const handleDeletePlaylist = useCallback(
    (playlistId: string) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      if (activePlaylistId === playlistId) {
        setActivePlaylistId(null);
        setActiveNav('home');
      }
      if (user) {
        deletePlaylistInCloud(user.uid, playlistId).catch(() => {});
      }
      showToast(`Deleted playlist "${pl.name}"`);
    },
    [playlists, activePlaylistId, user, showToast]
  );

  // Auth actions
  const handleSignIn = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in — cloud sync enabled');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Unable to sign in right now. Offline mode remains active.');
      }
    } finally {
      setAuthLoading(false);
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    showToast('Signed out — switched to local offline mode');
  }, [showToast]);

  // Equalizer actions
  const handleSelectEqPreset = useCallback(
    (preset: Exclude<EqPresetKey, 'Custom'>) => {
      setPrefs((prev) => ({
        ...prev,
        eqPreset: preset,
        eqGains: [...EQ_PRESETS[preset]],
      }));
    },
    []
  );

  const handleChangeEqBand = useCallback((idx: number, gainDb: number) => {
    setPrefs((prev) => {
      const next = [...prev.eqGains] as [number, number, number, number, number];
      next[idx] = Math.max(-12, Math.min(12, gainDb));
      return { ...prev, eqPreset: 'Custom', eqGains: next };
    });
  }, []);

  // Desktop PWA Install
  const handleTriggerPwaInstall = useCallback(async () => {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      showToast('Desktop app installation started');
    }
    setDeferredInstallPrompt(null);
  }, [deferredInstallPrompt, showToast]);

  const currentCoverSrc = currentTrack
    ? currentTrack.coverUrl || localCoverMap[currentTrack.id] || ''
    : '';

  const sectionHeading = activePlaylist
    ? activePlaylist.name
    : activeCategory === 'liked'
      ? 'Liked Songs'
      : activeCategory === 'cloud'
        ? 'Cloud Synced Tracks'
        : activeCategory === 'local'
          ? 'Offline Local Storage'
          : activeNav === 'library'
            ? 'Your Saved Library'
            : 'Library Tracks';

  return (
    <div
      className="h-screen w-screen flex flex-col bg-[#09090b] text-zinc-100 overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDraggingFiles) setIsDraggingFiles(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFiles(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFiles(false);
        if (e.dataTransfer.files?.length) {
          void processAudioFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Hidden Audio Engine & File Pickers */}
      <audio ref={audioRef} preload="metadata" />
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac,.opus"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void processAudioFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac,.opus"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void processAudioFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Drag & Drop Audio Overlay */}
      {isDraggingFiles && (
        <div className="fixed inset-0 z-50 bg-[#09090b]/90 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-none">
          <div className="border-2 border-dashed border-[#1ed760] rounded-2xl px-10 py-12 text-center space-y-3 bg-[#121215]">
            <Upload className="w-10 h-10 text-[#1ed760] mx-auto" />
            <div className="text-lg font-bold text-white">Drop Audio Files to Import</div>
            <p className="text-xs text-zinc-400">
              Supports MP3, WAV, FLAC, M4A, AAC, and OGG with ID3 metadata extraction.
            </p>
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex flex-1 min-h-0 p-2 gap-2 overflow-hidden">
        <Sidebar
          activeNav={activeNav}
          activeCategory={activeCategory}
          activePlaylistId={activePlaylistId}
          likedCount={likedCount}
          playlists={playlists}
          user={user}
          authLoading={authLoading}
          syncStatus={syncStatus}
          onSelectHome={() => {
            setActiveNav('home');
            setActiveCategory('all');
            setActivePlaylistId(null);
          }}
          onSelectLibrary={() => {
            setActiveNav('library');
            setActivePlaylistId(null);
          }}
          onSelectLiked={() => {
            setActiveNav('library');
            setActiveCategory('liked');
            setActivePlaylistId(null);
          }}
          onSelectPlaylist={(id) => {
            setActivePlaylistId(id);
            setActiveNav('playlist');
          }}
          onDeletePlaylist={handleDeletePlaylist}
          onOpenCreatePlaylist={() => setShowCreatePlaylistModal(true)}
          onOpenEqualizer={() => setShowEqModal(true)}
          onOpenDesktopModal={() => setShowDesktopModal(true)}
          onTriggerFolderPicker={() => folderInputRef.current?.click()}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
        />

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 bg-[#121215] border border-white/[0.06] rounded-xl flex flex-col overflow-hidden">
          {/* Compact Top Bar */}
          <header className="h-14 px-4 md:px-6 border-b border-white/[0.06] flex items-center justify-between gap-4 shrink-0">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="search"
                aria-label="Search library tracks"
                placeholder="Search title, artist, album, or format..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-1.5 rounded-lg bg-[#0c0c0f] border border-white/[0.08] focus:border-white/25 text-sm text-white placeholder-zinc-500 outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {sleepSecondsLeft > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSleepModal(true)}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] text-xs font-mono tabular-nums text-[#1ed760] hover:bg-white/[0.1] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>{formatCountdown(sleepSecondsLeft)}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowEqModal(true)}
                aria-label="Open Studio Equalizer"
                className="md:hidden p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <Sliders className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1ed760] hover:bg-[#1fdf64] text-black text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Music</span>
              </button>
            </div>
          </header>

          {/* Scrollable Content Region */}
          <div className="flex-1 overflow-y-auto px-4 md:px-6 py-5 space-y-6">
            {/* Upload Progress Bar (only visible during active cloud uploads) */}
            {uploads.length > 0 && (
              <div className="border border-white/[0.08] bg-[#16161b] rounded-xl p-3.5 space-y-2">
                {uploads.map((item) => (
                  <div key={item.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-200 truncate pr-3">
                        {item.status === 'local-fallback'
                          ? `Saved offline: ${item.title}`
                          : `Syncing to cloud: ${item.title}`}
                      </span>
                      <span className="font-mono tabular-nums text-zinc-400">
                        {item.progress}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1ed760] transition-all duration-150"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Studio Hero & 60fps Audio Spectrum Deck (Home view) */}
            {activeNav === 'home' && !activePlaylist && (
              <section className="rounded-xl border border-white/[0.07] bg-gradient-to-br from-[#142a1e] via-[#13171b] to-[#111114] p-5 md:p-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                  <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-zinc-400 flex items-center gap-2">
                        <span className="text-[#1ed760] font-semibold">Studio Audio Engine</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{user ? 'Cloud Synced' : 'Offline Ready'}</span>
                      </div>
                      <h1 className="text-2xl md:text-4xl font-extrabold tracking-tight text-white [text-wrap:balance]">
                        {currentTrack ? currentTrack.title : 'Your High-Fidelity Library'}
                      </h1>
                      <p className="text-sm text-zinc-300 max-w-xl leading-relaxed">
                        {currentTrack
                          ? `${currentTrack.artist} · ${currentTrack.album || 'Single'} · ${currentTrack.format}`
                          : 'Lossless local IndexedDB playback, real-time 5-band Web Audio EQ, and seamless cross-device Firebase cloud sync.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleTogglePlay()}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1ed760] hover:bg-[#1fdf64] text-black text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="w-4 h-4 fill-current" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4 fill-current translate-x-[1px]" />
                            <span>{currentTrack ? 'Resume Playback' : 'Play Library'}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => folderInputRef.current?.click()}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <FolderOpen className="w-4 h-4" />
                        <span>Import Folder</span>
                      </button>

                      {!user && (
                        <button
                          type="button"
                          onClick={() => void handleSignIn()}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Cloud className="w-4 h-4 text-[#1ed760]" />
                          <span>Sync Across Devices</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right: Live 60fps Hardware-Accelerated Spectrum Deck */}
                  <div className="lg:col-span-5 bg-[#0a0a0d]/80 border border-white/[0.07] rounded-xl p-4 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span className="font-medium text-zinc-200">
                        Live Spectrum Analyzer
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-zinc-400">
                        EQ: {prefs.eqPreset}
                      </span>
                    </div>
                    <AudioVisualizer analyser={analyserNode} isPlaying={isPlaying} />
                    <div className="flex items-center justify-between text-[11px] text-zinc-500">
                      <span>Web Audio FFT · 60fps Canvas</span>
                      <button
                        type="button"
                        onClick={() => setShowEqModal(true)}
                        className="text-zinc-300 hover:text-[#1ed760] font-medium transition-colors cursor-pointer"
                      >
                        Tune EQ &rarr;
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Filter Toolbar & Tracks Header */}
            <section className="space-y-3 pb-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-baseline gap-3">
                  <h2 className="text-lg font-bold tracking-tight text-white">
                    {sectionHeading}
                  </h2>
                  <span className="text-xs font-mono tabular-nums text-zinc-400">
                    {visibleTracks.length} {visibleTracks.length === 1 ? 'song' : 'songs'}
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {!activePlaylist && (
                    <div
                      role="group"
                      aria-label="Filter tracks"
                      className="inline-flex items-center p-1 bg-[#0c0c0f] border border-white/[0.06] rounded-lg"
                    >
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'liked', label: 'Liked' },
                          { id: 'cloud', label: 'Cloud' },
                          { id: 'local', label: 'Local' },
                        ] as { id: FilterCategory; label: string }[]
                      ).map((tab) => {
                        const active = activeCategory === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveCategory(tab.id)}
                            aria-pressed={active}
                            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-white text-black font-semibold'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowSleepModal(true)}
                    aria-label="Open sleep timer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0c0c0f] border border-white/[0.07] hover:bg-white/[0.07] text-xs font-medium text-zinc-300 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Moon className={`w-3.5 h-3.5 ${sleepSecondsLeft > 0 ? 'text-[#1ed760]' : ''}`} />
                    <span>{sleepSecondsLeft > 0 ? formatCountdown(sleepSecondsLeft) : 'Sleep Timer'}</span>
                  </button>

                  {tracks.length > 0 && !activePlaylist && (
                    <button
                      type="button"
                      onClick={() => setShowClearConfirm(true)}
                      aria-label="Clear all tracks from library"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0c0c0f] border border-white/[0.07] hover:border-red-500/40 hover:text-red-400 text-xs font-medium text-zinc-400 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Clear</span>
                    </button>
                  )}
                </div>
              </div>

              {activePlaylist?.description && (
                <p className="text-xs text-zinc-400">{activePlaylist.description}</p>
              )}

              <TrackList
                tracks={visibleTracks}
                currentTrackId={currentTrackId}
                isPlaying={isPlaying}
                localCoverMap={localCoverMap}
                searchQuery={searchQuery}
                emptyContext={
                  activePlaylist
                    ? `"${activePlaylist.name}" has no tracks yet`
                    : activeCategory === 'liked'
                      ? 'No liked tracks yet'
                      : activeCategory === 'cloud'
                        ? user
                          ? 'No cloud-uploaded audio files yet'
                          : 'Sign in with Google to sync audio across devices'
                        : 'Your music library is empty'
                }
                onPlay={(id) => void handleRowPlay(id)}
                onToggleLike={handleToggleLike}
                onOpenRename={setRenamingTrack}
                onOpenAddToPlaylist={setPlaylistTargetTrack}
                onRemove={(id) => void handleRemoveTrack(id)}
                onAddMusic={() => fileInputRef.current?.click()}
                onClearSearch={() => setSearchQuery('')}
              />
            </section>
          </div>
        </main>
      </div>

      {/* Bottom Playback Controls Bar */}
      <PlayerBar
        track={currentTrack}
        coverSrc={currentCoverSrc}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={prefs.volume}
        isMuted={isMuted}
        isShuffle={prefs.isShuffle}
        repeatMode={prefs.repeatMode}
        sleepSecondsLeft={sleepSecondsLeft}
        eqPreset={prefs.eqPreset}
        onTogglePlay={() => void handleTogglePlay()}
        onNext={() => void handleNext(true)}
        onPrev={() => void handlePrev()}
        onSeek={(sec) => {
          if (audioRef.current) {
            audioRef.current.currentTime = sec;
          }
          setCurrentTime(sec);
        }}
        onVolumeChange={(vol) => {
          setIsMuted(vol === 0);
          setPrefs((p) => ({ ...p, volume: vol }));
        }}
        onToggleMute={() => setIsMuted((m) => !m)}
        onToggleShuffle={() => {
          setPrefs((p) => {
            const next = !p.isShuffle;
            showToast(next ? 'Shuffle enabled' : 'Shuffle disabled');
            return { ...p, isShuffle: next };
          });
        }}
        onCycleRepeat={() => {
          setPrefs((p) => {
            const next = cycleRepeatMode(p.repeatMode);
            showToast(`Repeat: ${next}`);
            return { ...p, repeatMode: next };
          });
        }}
        onToggleLikeCurrent={() => {
          if (currentTrack) handleToggleLike(currentTrack.id);
        }}
        onOpenEqualizer={() => setShowEqModal(true)}
        onOpenSleepTimer={() => setShowSleepModal(true)}
        onJumpToActiveTrack={() => {
          if (!currentTrack) return;
          setActivePlaylistId(null);
          setActiveCategory('all');
          setSearchQuery('');
          const el = document.querySelector(`[data-testid="track-row-${currentTrack.id}"]`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
      />

      {/* Compact Mobile Navigation (Kept slim for mobile viewport budget) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden h-12 bg-[#09090b] border-t border-white/[0.08] flex items-center justify-around shrink-0"
      >
        <button
          type="button"
          onClick={() => {
            setActiveNav('home');
            setActiveCategory('all');
            setActivePlaylistId(null);
          }}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            activeNav === 'home' ? 'text-[#1ed760]' : 'text-zinc-400'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveNav('library');
            setActiveCategory('liked');
            setActivePlaylistId(null);
          }}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            activeCategory === 'liked' ? 'text-[#1ed760]' : 'text-zinc-400'
          }`}
        >
          <Heart className="w-4 h-4" />
          <span>Liked</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveNav('library');
            setActiveCategory('all');
            setActivePlaylistId(null);
          }}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            activeNav === 'library' && activeCategory === 'all' ? 'text-[#1ed760]' : 'text-zinc-400'
          }`}
        >
          <Library className="w-4 h-4" />
          <span>Library</span>
        </button>

        <button
          type="button"
          onClick={() => setShowDesktopModal(true)}
          className="flex flex-col items-center gap-0.5 text-[10px] font-medium text-zinc-400 cursor-pointer"
        >
          <MonitorDown className="w-4 h-4" />
          <span>Desktop</span>
        </button>

        <button
          type="button"
          onClick={() => (user ? void handleSignOut() : void handleSignIn())}
          className={`flex flex-col items-center gap-0.5 text-[10px] font-medium cursor-pointer ${
            user ? 'text-[#1ed760]' : 'text-zinc-400'
          }`}
        >
          <Cloud className="w-4 h-4" />
          <span>{user ? 'Synced' : 'Sync'}</span>
        </button>
      </nav>

      {/* Modals */}
      <RenameTrackModal
        track={renamingTrack}
        onSave={handleRenameTrack}
        onClose={() => setRenamingTrack(null)}
      />

      <SleepTimerModal
        open={showSleepModal}
        secondsLeft={sleepSecondsLeft}
        onSetMinutes={(mins) => {
          setSleepSecondsLeft(mins * 60);
          showToast(`Sleep timer set for ${mins} minutes`);
        }}
        onCancelTimer={() => {
          setSleepSecondsLeft(0);
          showToast('Sleep timer turned off');
        }}
        onClose={() => setShowSleepModal(false)}
      />

      <CreatePlaylistModal
        open={showCreatePlaylistModal}
        onCreate={(name, desc) => void handleCreatePlaylist(name, desc)}
        onClose={() => setShowCreatePlaylistModal(false)}
      />

      <AddToPlaylistModal
        track={playlistTargetTrack}
        playlists={playlists}
        onToggleTrackInPlaylist={handleToggleTrackInPlaylist}
        onCreateNew={() => setShowCreatePlaylistModal(true)}
        onClose={() => setPlaylistTargetTrack(null)}
      />

      <EqualizerModal
        open={showEqModal}
        preset={prefs.eqPreset}
        gains={prefs.eqGains}
        onSelectPreset={handleSelectEqPreset}
        onChangeBand={handleChangeEqBand}
        onClose={() => setShowEqModal(false)}
      />

      <DesktopExeModal
        open={showDesktopModal}
        canInstallPwa={Boolean(deferredInstallPrompt)}
        onTriggerPwaInstall={() => void handleTriggerPwaInstall()}
        onClose={() => setShowDesktopModal(false)}
      />

      <ConfirmClearModal
        open={showClearConfirm}
        trackCount={tracks.length}
        onConfirm={() => void handleClearLibrary()}
        onClose={() => setShowClearConfirm(false)}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-[#1c1c21] border border-white/15 text-zinc-100 text-xs font-medium px-4 py-2.5 rounded-lg shadow-2xl flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#1ed760] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
