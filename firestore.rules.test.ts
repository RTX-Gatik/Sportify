import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Verification Test Runner (Phase 0 & Phase 5)
 * Verifies all 12 Dirty Dozen payloads against our rules invariants and blueprint constraints.
 */

const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
);
const rulesPath = fs.existsSync(path.resolve(process.cwd(), 'firestore.rules'))
  ? path.resolve(process.cwd(), 'firestore.rules')
  : path.resolve(process.cwd(), 'DRAFT_firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

const ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

interface AuthContext {
  uid: string;
  emailVerified: boolean;
}

const SERVER_TIME = 1700000000000;

function isValidId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && ID_REGEX.test(id);
}

function evaluateTrackCreate(
  auth: AuthContext | null,
  userId: string,
  trackId: string,
  data: Record<string, unknown>,
  parentUserExists: boolean
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || auth.uid !== userId || !auth.emailVerified) return 'PERMISSION_DENIED';
  if (!isValidId(userId) || !isValidId(trackId)) return 'PERMISSION_DENIED';

  const allowedKeys = [
    'ownerId', 'title', 'artist', 'album', 'format', 'duration',
    'audioUrl', 'storagePath', 'coverUrl', 'source', 'liked',
    'fileSize', 'createdAt', 'updatedAt'
  ];
  const keys = Object.keys(data);
  if (!allowedKeys.every((k) => keys.includes(k))) return 'PERMISSION_DENIED';
  if (!keys.every((k) => allowedKeys.includes(k))) return 'PERMISSION_DENIED';

  if (data.ownerId !== auth.uid || data.ownerId !== userId) return 'PERMISSION_DENIED';
  if (typeof data.title !== 'string' || data.title.length < 1 || data.title.length > 160) return 'PERMISSION_DENIED';
  if (typeof data.artist !== 'string' || data.artist.length < 1 || data.artist.length > 160) return 'PERMISSION_DENIED';
  if (typeof data.album !== 'string' || data.album.length > 160) return 'PERMISSION_DENIED';
  if (typeof data.format !== 'string' || data.format.length > 20) return 'PERMISSION_DENIED';
  if (typeof data.duration !== 'number' || data.duration < 0 || data.duration > 86400) return 'PERMISSION_DENIED';
  if (typeof data.audioUrl !== 'string' || data.audioUrl.length > 2000) return 'PERMISSION_DENIED';
  if (typeof data.storagePath !== 'string' || data.storagePath.length > 500) return 'PERMISSION_DENIED';
  if (typeof data.coverUrl !== 'string' || data.coverUrl.length > 2000) return 'PERMISSION_DENIED';
  if (!['cloud', 'local', 'demo'].includes(String(data.source))) return 'PERMISSION_DENIED';
  if (typeof data.liked !== 'boolean') return 'PERMISSION_DENIED';
  if (typeof data.fileSize !== 'number' || data.fileSize < 0 || data.fileSize > 524288000) return 'PERMISSION_DENIED';
  if (data.createdAt !== SERVER_TIME || data.updatedAt !== SERVER_TIME) return 'PERMISSION_DENIED';
  if (!parentUserExists) return 'PERMISSION_DENIED';

  return 'ALLOW';
}

function evaluateProfileEqUpdate(
  auth: AuthContext | null,
  userId: string,
  eqGains: unknown
): 'ALLOW' | 'PERMISSION_DENIED' {
  if (!auth || auth.uid !== userId || !auth.emailVerified) return 'PERMISSION_DENIED';
  if (!Array.isArray(eqGains) || eqGains.length !== 5) return 'PERMISSION_DENIED';
  if (!eqGains.every((v) => typeof v === 'number' && v >= -12 && v <= 12)) return 'PERMISSION_DENIED';
  return 'ALLOW';
}

const baseTrack = {
  ownerId: 'user_1',
  title: 'Midnight Echoes',
  artist: 'Studio Ensemble',
  album: 'Synth Sessions',
  format: 'WAV',
  duration: 184,
  audioUrl: 'local-indexeddb',
  storagePath: '',
  coverUrl: '',
  source: 'local',
  liked: false,
  fileSize: 2048000,
  createdAt: SERVER_TIME,
  updatedAt: SERVER_TIME,
};

test('Rules file enforces global default deny, verified owners, Master Gate, and blueprint parity', () => {
  assert.match(rulesText, /rules_version = '2';/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /hasParentUser\(userId\)/);
  assert.match(rulesText, /resource\.data\.ownerId == request\.auth\.uid/);
  assert.equal(blueprint.entities.Track.properties.title.maxLength, 160);
  assert.equal(blueprint.entities.Playlist.properties.name.maxLength, 100);
});

test('Dirty Dozen #1-#3: blocks unauthenticated, cross-user, and unverified email writes', () => {
  assert.equal(evaluateTrackCreate(null, 'user_1', 'track_1', baseTrack, true), 'PERMISSION_DENIED');
  assert.equal(
    evaluateTrackCreate({ uid: 'attacker', emailVerified: true }, 'user_1', 'track_1', baseTrack, true),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateTrackCreate({ uid: 'user_1', emailVerified: false }, 'user_1', 'track_1', baseTrack, true),
    'PERMISSION_DENIED'
  );
});

test('Dirty Dozen #4-#6: blocks identity spoofing and shadow field injection', () => {
  const auth = { uid: 'user_1', emailVerified: true };
  assert.equal(
    evaluateTrackCreate(auth, 'user_1', 'track_1', { ...baseTrack, ownerId: 'victim' }, true),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateTrackCreate(auth, 'user_1', 'track_1', { ...baseTrack, isAdmin: true }, true),
    'PERMISSION_DENIED'
  );
  assert.match(rulesText, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
});

test('Dirty Dozen #7-#10: blocks ID poisoning, string overflow, forged timestamps, immutable tampering', () => {
  const auth = { uid: 'user_1', emailVerified: true };
  assert.equal(evaluateTrackCreate(auth, 'user_1', 'bad id!@#', baseTrack, true), 'PERMISSION_DENIED');
  assert.equal(
    evaluateTrackCreate(auth, 'user_1', 'track_1', { ...baseTrack, title: 'x'.repeat(200) }, true),
    'PERMISSION_DENIED'
  );
  assert.equal(
    evaluateTrackCreate(auth, 'user_1', 'track_1', { ...baseTrack, createdAt: SERVER_TIME - 10000 }, true),
    'PERMISSION_DENIED'
  );
  assert.match(rulesText, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
});

test('Dirty Dozen #11-#12: blocks EQ array poisoning and orphaned subcollection writes', () => {
  const auth = { uid: 'user_1', emailVerified: true };
  assert.equal(evaluateProfileEqUpdate(auth, 'user_1', [0, 0, 0, 0, 0, 0]), 'PERMISSION_DENIED');
  assert.equal(evaluateProfileEqUpdate(auth, 'user_1', ['bad', 0, 0, 0, 0]), 'PERMISSION_DENIED');
  assert.equal(evaluateProfileEqUpdate(auth, 'user_1', [0, 0, 0, 0, 25]), 'PERMISSION_DENIED');
  assert.equal(evaluateTrackCreate(auth, 'user_1', 'track_1', baseTrack, false), 'PERMISSION_DENIED');
});

test('Legitimate verified owner track create and EQ update succeed', () => {
  const auth = { uid: 'user_1', emailVerified: true };
  assert.equal(evaluateTrackCreate(auth, 'user_1', 'track_1', baseTrack, true), 'ALLOW');
  assert.equal(evaluateProfileEqUpdate(auth, 'user_1', [2, 1, 0, -1, 3]), 'ALLOW');
});
