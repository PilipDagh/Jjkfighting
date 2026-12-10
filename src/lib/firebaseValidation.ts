import type { GameSettings } from '../game/hudTypes';
import type { GameMode, PlayableId } from '../game/rosterData';

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const ID_MAX_LEN = 128;
export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export const CALLSIGN_MIN_LEN = 1;
export const CALLSIGN_MAX_LEN = 20;
export const CALLSIGN_PATTERN = /^[a-zA-Z0-9_ '\-]+$/;

export const DISPLAY_NAME_MAX_LEN = 64;
export const EMAIL_MAX_LEN = 254;
export const OPPONENT_NAME_MAX_LEN = 40;

export const VALID_CHARACTERS: readonly PlayableId[] = [
  'gojo',
  'yuji',
  'sukuna',
  'toji',
  'hakari',
  'megumi',
  'nobara',
  'maki',
  'inumaki',
  'panda',
  'yuta',
  'todo',
  'nanami',
  'geto',
  'mahito',
  'jogo',
  'naoya',
  'choso',
  'higuruma',
  'kashimo',
  'ryu',
  'yuki',
  'kenjaku',
  'hanami',
  'uro',
  'dagon',
  'meimei',
  'kusakabe',
  'uraume',
];

export const VALID_GAME_MODES: readonly GameMode[] = [
  'multiplayer',
  'versus',
  'boss_hunt',
  'training',
];

export function sanitizeCallsign(raw: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9_ '\-]/g, '')
    .trim()
    .slice(0, CALLSIGN_MAX_LEN);
  if (cleaned.length < CALLSIGN_MIN_LEN || !CALLSIGN_PATTERN.test(cleaned)) {
    return 'Sorcerer';
  }
  return cleaned;
}

export function sanitizeDisplayName(raw: string | null | undefined): string {
  const cleaned = (raw ?? 'Sorcerer').trim().slice(0, DISPLAY_NAME_MAX_LEN);
  return cleaned.length >= 1 ? cleaned : 'Sorcerer';
}

export function sanitizeOpponentName(raw: string): string {
  const cleaned = raw.trim().slice(0, OPPONENT_NAME_MAX_LEN);
  return cleaned.length >= 1 ? cleaned : 'Opponent';
}

export function clampSettings(s: GameSettings): GameSettings {
  const sens = Number(Math.min(2.5, Math.max(0.3, s.mouseSensitivity)).toFixed(2));
  const fov = Math.round(Math.min(105, Math.max(65, s.fov)));
  return {
    mouseSensitivity: Number.isFinite(sens) ? sens : 1.0,
    fov: Number.isFinite(fov) ? fov : 78,
    invertY: Boolean(s.invertY),
    muted: Boolean(s.muted),
    mobileControls: Boolean(s.mobileControls),
  };
}

export function isValidCharacter(id: string): id is PlayableId {
  return (VALID_CHARACTERS as readonly string[]).includes(id);
}

export function isValidMode(mode: string): mode is GameMode {
  return (VALID_GAME_MODES as readonly string[]).includes(mode);
}

export function makeSafeMatchId(uid: string): string {
  const cleanUid = uid.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 24) || 'user';
  const rand = Math.random().toString(36).slice(2, 10);
  const id = `m_${cleanUid}_${Date.now().toString(36)}_${rand}`;
  return id.slice(0, ID_MAX_LEN);
}

export function normalizeYawRadians(yaw: number): number {
  if (!Number.isFinite(yaw)) return 0;
  let r = yaw % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return Number(r.toFixed(4));
}

