import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLUEPRINT_LIMITS,
  clampEqGains,
  cycleRepeatMode,
  filterTracks,
  formatCountdown,
  formatFileSize,
  formatSeconds,
  getNextTrackIndex,
  getPrevTrackIndex,
  isValidEntityId,
  parseFilenameMetadata,
  sanitizePlaylistInput,
  sanitizeTrackPayload,
} from './playerLogic';
import type { Playlist, Track } from '../types/music';

function makeTrack(overrides: Partial<Track> = {}): Track {
  return {
    id: 'trk_1',
    ownerId: 'local',
    title: 'Midnight Harbor',
    artist: 'Studio Ensemble',
    album: 'Nocturne Sessions',
    format: 'WAV',
    duration: 215,
    audioUrl: 'local-indexeddb',
    storagePath: '',
    coverUrl: '',
    source: 'demo',
    liked: false,
    fileSize: 3145728,
    createdAtMs: 1700000000000,
    ...overrides,
  };
}

test('formatSeconds handles invalid, standard, and hour-long durations', () => {
  assert.equal(formatSeconds(0), '0:00');
  assert.equal(formatSeconds(-5), '0:00');
  assert.equal(formatSeconds(Number.NaN), '0:00');
  assert.equal(formatSeconds(65), '1:05');
  assert.equal(formatSeconds(3661), '1:01:01');
});

test('formatFileSize and formatCountdown produce clean tabular labels', () => {
  assert.equal(formatFileSize(0), '—');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(1536), '1.5 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.0 MB');
  assert.equal(formatCountdown(95), '1:35');
  assert.equal(formatCountdown(0), '0:00');
});

test('parseFilenameMetadata extracts artist, title, and audio format cleanly', () => {
  const parsed = parseFilenameMetadata('01 - Daft Punk - Giorgio by Moroder.flac');
  assert.equal(parsed.artist, 'Daft Punk');
  assert.equal(parsed.title, 'Giorgio by Moroder');
  assert.equal(parsed.format, 'FLAC');

  const simple = parseFilenameMetadata('ambient_rain_loop.mp3');
  assert.equal(simple.artist, 'Unknown Artist');
  assert.equal(simple.title, 'ambient_rain_loop');
  assert.equal(simple.format, 'MP3');
});

test('getNextTrackIndex respects shuffle (never repeating current) and repeat modes', () => {
  const tracks = [makeTrack({ id: 'a' }), makeTrack({ id: 'b' }), makeTrack({ id: 'c' })];

  // Repeat-one loops current track on auto-advance, skips on manual click
  assert.equal(getNextTrackIndex(tracks, 1, false, 'one', false), 1);
  assert.equal(getNextTrackIndex(tracks, 1, false, 'one', true), 2);

  // Repeat-off stops at end on auto-advance, wraps on manual next
  assert.equal(getNextTrackIndex(tracks, 2, false, 'off', false), -1);
  assert.equal(getNextTrackIndex(tracks, 2, false, 'off', true), 0);

  // Shuffle never picks the same index when >1 track exists
  assert.equal(getNextTrackIndex(tracks, 0, true, 'all', true, () => 0.0), 1);
  assert.equal(getNextTrackIndex(tracks, 1, true, 'all', true, () => 0.4), 2);

  assert.equal(cycleRepeatMode('off'), 'all');
  assert.equal(cycleRepeatMode('all'), 'one');
  assert.equal(cycleRepeatMode('one'), 'off');
});

test('getPrevTrackIndex restarts track past 3 seconds and uses play history otherwise', () => {
  const tracks = [makeTrack({ id: 'a' }), makeTrack({ id: 'b' }), makeTrack({ id: 'c' })];

  const restart = getPrevTrackIndex(tracks, 1, 12, ['a']);
  assert.equal(restart.restartCurrent, true);
  assert.equal(restart.index, 1);

  const fromHistory = getPrevTrackIndex(tracks, 2, 1, ['a']);
  assert.equal(fromHistory.restartCurrent, false);
  assert.equal(fromHistory.index, 0);
  assert.deepEqual(fromHistory.nextHistory, []);
});

test('filterTracks filters by category, playlist order, and live search', () => {
  const tracks = [
    makeTrack({ id: 't1', title: 'Solar Echo', artist: 'Kairo', liked: true, source: 'cloud' }),
    makeTrack({ id: 't2', title: 'Rain Tape', artist: 'Mila', liked: false, source: 'local' }),
    makeTrack({ id: 't3', title: 'Velvet Pulse', artist: 'Kairo', liked: true, source: 'demo' }),
  ];
  const playlist: Playlist = {
    id: 'pl_1',
    ownerId: 'u1',
    name: 'Focus',
    description: 'Deep work',
    trackIds: ['t3', 't1'],
    createdAtMs: 1,
  };

  assert.deepEqual(
    filterTracks(tracks, 'liked', '', null).map((t) => t.id),
    ['t1', 't3']
  );
  assert.deepEqual(
    filterTracks(tracks, 'cloud', '', null).map((t) => t.id),
    ['t1']
  );
  assert.deepEqual(
    filterTracks(tracks, 'all', 'kairo', null).map((t) => t.id),
    ['t1', 't3']
  );
  assert.deepEqual(
    filterTracks(tracks, 'all', '', playlist).map((t) => t.id),
    ['t3', 't1']
  );
});

test('Blueprint payload sanitizers enforce exact schema bounds', () => {
  assert.equal(isValidEntityId('trk_123-abc'), true);
  assert.equal(isValidEntityId('bad id!'), false);

  const sanitized = sanitizeTrackPayload(
    makeTrack({
      id: 'bad id!',
      title: 'A'.repeat(300),
      duration: -50,
    })
  );
  assert.equal(isValidEntityId(sanitized.id), true);
  assert.equal(sanitized.title.length, BLUEPRINT_LIMITS.TITLE_MAX);
  assert.equal(sanitized.duration, 0);

  assert.equal(sanitizePlaylistInput('   ', 'desc'), null);
  assert.deepEqual(sanitizePlaylistInput('Late Drive', 'Night synth'), {
    name: 'Late Drive',
    description: 'Night synth',
  });

  assert.deepEqual(clampEqGains([-20, 2.3, 18, Number.NaN]), [-12, 2.5, 12, 0, 0]);
});
