export const PROTOCOL_VERSION = 1;
export const WORLD_VERSION = 'petalwake-island-1';
export const MAX_MESSAGE_BYTES = 1024;
export const RECONNECT_WINDOW = 90_000;
export const HEARTBEAT_INTERVAL = 15_000;
export const HEARTBEAT_TIMEOUT = 45_000;

const ACTIONS = new Set(['fly', 'slow', 'approach', 'settle', 'dismount', 'landed', 'mount', 'launch']);

export function isSecret(value) {
  return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
}

export function randomSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function parseInvite(value) {
  const parts = value?.split('.') ?? [];
  return parts.length === 2 && parts.every(isSecret) ? { roomId: parts[0], invite: parts[1] } : null;
}

function finiteArray(value, size, limit) {
  return Array.isArray(value) && value.length === size
    && value.every((item) => Number.isFinite(item) && Math.abs(item) <= limit);
}

function rotation(value) {
  return finiteArray(value, 4, 1.01) && Math.abs(Math.hypot(...value) - 1) < 0.02;
}

export function validWorldPosition(position) {
  return finiteArray(position, 3, 50000);
}

export function validSnapshot(s) {
  return s?.type === 'pose' && Number.isFinite(s.time) && s.time >= 0
    && validWorldPosition(s.position) && rotation(s.rotation)
    && Number.isFinite(s.speed) && s.speed >= 0 && s.speed <= 250 && ACTIONS.has(s.action)
    && typeof s.standing === 'boolean' && Number.isFinite(s.height) && Math.abs(s.height) <= 16
    && Number.isFinite(s.scaleY) && s.scaleY >= 0.25 && s.scaleY <= 4 && rotation(s.lean)
    && Number.isFinite(s.wind) && s.wind >= 0 && s.wind <= 4 && finiteArray(s.lantern, 2, 4);
}
