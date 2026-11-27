import type { Track } from '../types/music';

interface DemoRecipe {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  bpm: number;
  chords: number[][];
  bassNotes: number[];
  palette: [string, string];
  liked?: boolean;
}

const DEMO_RECIPES: DemoRecipe[] = [
  {
    id: 'demo_midnight_harbor',
    title: 'Midnight Harbor',
    artist: 'Nocturne Collective',
    album: 'Obsidian Sessions',
    durationSec: 28,
    bpm: 92,
    chords: [
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0],
      [164.81, 196.0, 246.94, 329.63],
    ],
    bassNotes: [110.0, 87.31, 98.0, 82.41],
    palette: ['#064e3b', '#09090b'],
    liked: true,
  },
  {
    id: 'demo_velvet_static',
    title: 'Velvet Static',
    artist: 'Kairo & Vale',
    album: 'Analog Horizon',
    durationSec: 26,
    bpm: 108,
    chords: [
      [246.94, 293.66, 369.99, 440.0],
      [196.0, 246.94, 293.66, 369.99],
      [220.0, 277.18, 329.63, 440.0],
      [185.0, 220.0, 277.18, 369.99],
    ],
    bassNotes: [123.47, 98.0, 110.0, 92.5],
    palette: ['#1e3a5f', '#09090b'],
  },
  {
    id: 'demo_glass_horizon',
    title: 'Glass Horizon',
    artist: 'Sora Meridian',
    album: 'Quiet Telemetry',
    durationSec: 30,
    bpm: 84,
    chords: [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 246.94, 293.66, 392.0],
    ],
    bassNotes: [130.81, 110.0, 87.31, 98.0],
    palette: ['#14532d', '#0f172a'],
    liked: true,
  },
  {
    id: 'demo_obsidian_drift',
    title: 'Obsidian Drift',
    artist: 'Mila Reyes',
    album: 'Late Tape Vol. II',
    durationSec: 24,
    bpm: 118,
    chords: [
      [196.0, 233.08, 293.66, 349.23],
      [155.56, 196.0, 233.08, 293.66],
      [174.61, 220.0, 261.63, 349.23],
      [146.83, 174.61, 220.0, 293.66],
    ],
    bassNotes: [98.0, 77.78, 87.31, 73.42],
    palette: ['#312e81', '#09090b'],
  },
  {
    id: 'demo_solar_echo',
    title: 'Solar Echo',
    artist: 'Studio Ensemble',
    album: 'Mastered Reference',
    durationSec: 28,
    bpm: 100,
    chords: [
      [293.66, 349.23, 440.0, 523.25],
      [233.08, 293.66, 349.23, 440.0],
      [261.63, 329.63, 392.0, 523.25],
      [220.0, 261.63, 329.63, 440.0],
    ],
    bassNotes: [146.83, 116.54, 130.81, 110.0],
    palette: ['#0f766e', '#09090b'],
  },
];

const cachedDemoUrls = new Map<string, string>();

function encodeWavPcm16(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function getDemoAudioUrl(trackId: string): string | null {
  const existing = cachedDemoUrls.get(trackId);
  if (existing) return existing;

  const recipe = DEMO_RECIPES.find((r) => r.id === trackId);
  if (!recipe) return null;

  const sampleRate = 22050;
  const totalSamples = recipe.durationSec * sampleRate;
  const samples = new Float32Array(totalSamples);
  const beatDur = 60 / recipe.bpm;
  const barDur = beatDur * 4;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const barIdx = Math.floor(t / barDur) % recipe.chords.length;
    const barTime = t % barDur;
    const beatTime = t % beatDur;
    const chord = recipe.chords[barIdx];
    const bassFreq = recipe.bassNotes[barIdx];

    // Warm electric piano / pad chord envelope
    const padEnv = Math.min(1, barTime / 0.12) * Math.exp(-barTime * 0.45);
    let chordSum = 0;
    for (let n = 0; n < chord.length; n++) {
      const f = chord[n];
      chordSum +=
        Math.sin(2 * Math.PI * f * t) * 0.55 +
        Math.sin(2 * Math.PI * f * 2 * t) * 0.12 * Math.exp(-barTime * 1.4);
    }

    // Sub-bass pulse on every beat
    const bassEnv = Math.min(1, beatTime / 0.02) * Math.exp(-beatTime * 3.2);
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * bassEnv * 0.34;

    // Gentle arpeggiated shimmer note
    const step = Math.floor((t / (beatDur / 2))) % chord.length;
    const stepTime = t % (beatDur / 2);
    const arpFreq = chord[step] * 2;
    const arpEnv = Math.min(1, stepTime / 0.015) * Math.exp(-stepTime * 5.8);
    const arp = Math.sin(2 * Math.PI * arpFreq * t) * arpEnv * 0.14;

    // Soft rhythmic kick transient on beats 1 and 3
    const twoBeatTime = t % (beatDur * 2);
    const kickEnv = Math.exp(-twoBeatTime * 18);
    const kickFreq = 52 + 88 * Math.exp(-twoBeatTime * 28);
    const kick = Math.sin(2 * Math.PI * kickFreq * twoBeatTime) * kickEnv * 0.25;

    // Smooth fade-in and fade-out at track edges
    const edgeFade =
      Math.min(1, t / 0.5) * Math.min(1, (recipe.durationSec - t) / 1.2);

    samples[i] = (chordSum * 0.16 * padEnv + bass + arp + kick) * edgeFade;
  }

  const blob = encodeWavPcm16(samples, sampleRate);
  const url = URL.createObjectURL(blob);
  cachedDemoUrls.set(trackId, url);
  return url;
}

export function createStarterDemoTracks(ownerId = 'local'): Track[] {
  const now = Date.now();
  return DEMO_RECIPES.map((r, idx) => ({
    id: r.id,
    ownerId,
    title: r.title,
    artist: r.artist,
    album: r.album,
    format: 'STUDIO WAV',
    duration: r.durationSec,
    audioUrl: `demo://${r.id}`,
    storagePath: '',
    coverUrl: '',
    source: 'demo',
    liked: Boolean(r.liked),
    fileSize: r.durationSec * 44100,
    createdAtMs: now - idx * 60000,
    demoSeed: idx,
  }));
}

export function getDemoPalette(trackId: string): [string, string] {
  const recipe = DEMO_RECIPES.find((r) => r.id === trackId);
  if (recipe) return recipe.palette;
  const palettes: [string, string][] = [
    ['#065f46', '#09090b'],
    ['#1e3a8a', '#09090b'],
    ['#3f3f46', '#09090b'],
    ['#134e4a', '#09090b'],
    ['#312e81', '#09090b'],
  ];
  let hash = 0;
  for (let i = 0; i < trackId.length; i++) {
    hash = (hash * 31 + trackId.charCodeAt(i)) >>> 0;
  }
  return palettes[hash % palettes.length];
}
