import { DurableObject } from 'cloudflare:workers';
import {
  HEARTBEAT_TIMEOUT, MAX_MESSAGE_BYTES, PROTOCOL_VERSION, RECONNECT_WINDOW, WORLD_VERSION,
  isSecret, randomSecret, validSnapshot, validWorldPosition,
} from '../src/net/duo-protocol.mjs';

const AUTH_WINDOW = 5_000;
const EMPTY_WINDOW = 600_000;
const encoder = new TextEncoder();

function json(value, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function sessionBody(request) {
  if (!request.body || Number(request.headers.get('Content-Length')) > MAX_MESSAGE_BYTES) return null;
  const reader = request.body.getReader();
  const bytes = new Uint8Array(MAX_MESSAGE_BYTES);
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > bytes.length - size) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
    return JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function send(socket, value) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(value));
}

function reject(socket, reason) {
  send(socket, { type: 'reject', reason });
  socket.close(4003, reason);
}

export default {
  fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowed = origin && env.ROOM_ORIGINS?.split(',').some((entry) => entry.trim() === origin);
    return handleRooms(request, env, allowed);
  },
};

async function roomPost(request, env, existingRoomId) {
  const body = await sessionBody(request);
  if (!isSecret(body?.resume)) return json({ error: 'invalid_session' }, 400);
  if (existingRoomId) {
    return env.ROOMS.getByName(existingRoomId).fetch('https://room/leave', {
      method: 'POST', body: JSON.stringify({ secret: await digest(body.resume) }),
    });
  }

  if (env.ROOM_CREATIONS) {
    const key = 'petalwake-create:' + (request.headers.get('CF-Connecting-IP') || 'unknown');
    const { success } = await env.ROOM_CREATIONS.limit({ key });
    if (!success) {
      const response = json({ error: 'rate_limited' }, 429);
      response.headers.set('Retry-After', '60');
      return response;
    }
  }
  const roomId = randomSecret();
  const invite = randomSecret();
  const result = await env.ROOMS.getByName(roomId).fetch('https://room/create', {
    method: 'POST', body: JSON.stringify({ secret: await digest(body.resume), invite: await digest(invite) }),
  });
  return result.ok ? json({ roomId, invite }, 201) : result;
}

export async function handleRooms(request, env, allowed) {
  if (!allowed) return json({ error: 'origin' }, 403);
  const origin = request.headers.get('Origin');
  const cors = {
    'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin',
  };
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

  const { pathname } = new URL(request.url);
  const match = /^\/rooms\/([a-f0-9]{32})\/(socket|leave)$/.exec(pathname);
  if (match?.[2] === 'socket' && request.method === 'GET' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
    return env.ROOMS.getByName(match[1]).fetch('https://room/socket', request);
  }

  let response = json({ error: 'not_found' }, 404);
  if (request.method === 'POST' && (pathname === '/rooms' || match?.[2] === 'leave')) {
    response = await roomPost(request, env, match?.[1]);
  }
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(cors)) headers.set(key, value);
  return new Response(response.body, { status: response.status, headers });
}

export class FlightRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.lastPoseAt = new WeakMap();
    this.lastMarkerAt = new WeakMap();
    this.ctx.blockConcurrencyWhile(async () => {
      this.room = await this.ctx.storage.get('room');
      this.alarmAt = await this.ctx.storage.getAlarm() ?? Infinity;
    });
  }

  fetch(request) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const path = new URL(request.url).pathname;
      const now = Date.now();
      if (path === '/create') {
        if (this.room) return json({ error: 'room_exists' }, 409);
        const { secret, invite } = await request.json();
        this.room = { invite, members: [{ id: randomSecret(), secret, until: now + RECONNECT_WINDOW }], idleUntil: null };
        await this.reconcile(now, true);
        return json({ ok: true });
      }
      if (path === '/leave') {
        await this.reconcile(now);
        const { secret } = await request.json();
        const member = this.room?.members.find((entry) => entry.secret === secret);
        if (member) {
          this.room.members = this.room.members.filter((entry) => entry !== member);
          for (const socket of this.connections()) {
            if (socket.deserializeAttachment().id === member.id) this.close(socket, 4002, 'left');
          }
          await this.reconcile(now, true);
          this.announce();
        }
        return json({ ok: true });
      }

      if (await this.reconcile(now)) this.announce();
      const [client, server] = Object.values(new WebSocketPair());
      const roomBusy = this.ctx.getWebSockets().length >= 6;
      this.ctx.acceptWebSocket(server);
      if (!this.room) reject(server, 'expired');
      else if (roomBusy) reject(server, 'busy');
      else {
        server.serializeAttachment({ deadline: now + AUTH_WINDOW });
        await this.schedule(now + AUTH_WINDOW);
      }
      return new Response(null, { status: 101, webSocket: client });
    });
  }

  async webSocketMessage(socket, raw) {
    if (typeof raw !== 'string' || encoder.encode(raw).length > MAX_MESSAGE_BYTES) return;
    let message;
    try { message = JSON.parse(raw); } catch { return; }
    const attachment = socket.deserializeAttachment();
    if (!attachment?.id) {
      if (message?.type === 'auth' && attachment?.deadline > Date.now()) await this.authenticate(socket, message);
      return;
    }
    const now = Date.now();
    if (attachment.deadline <= now) return;
    if (message?.type === 'ping') {
      socket.serializeAttachment({ id: attachment.id, deadline: now + HEARTBEAT_TIMEOUT });
      send(socket, { type: 'pong' });
      return;
    }
    if (message?.type === 'marker') {
      if (message.position === null || validWorldPosition(message.position)) await this.updateMarker(socket, message.position);
      return;
    }
    if (!validSnapshot(message) || now - (this.lastPoseAt.get(socket) ?? -Infinity) < 45) return;
    this.lastPoseAt.set(socket, now);
    for (const peer of this.connections()) if (peer !== socket) send(peer, message);
  }

  updateMarker(socket, position) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const now = Date.now();
      const member = socket.deserializeAttachment();
      if (!this.room || !member?.id || member.deadline <= now || socket.readyState !== WebSocket.OPEN) return;
      if (now - (this.lastMarkerAt.get(socket) ?? -Infinity) < 250) return;
      this.lastMarkerAt.set(socket, now);
      this.room.marker = position;
      await this.ctx.storage.put('room', this.room);
      for (const peer of this.connections()) send(peer, { type: 'marker', position });
    });
  }

  async authenticate(socket, message) {
    if (message.protocol !== PROTOCOL_VERSION || message.world !== WORLD_VERSION) { reject(socket, 'version'); return; }
    if (!isSecret(message.resume)) { reject(socket, 'invite'); return; }
    const secret = await digest(message.resume);
    const invite = isSecret(message.invite) ? await digest(message.invite) : null;
    await this.ctx.blockConcurrencyWhile(async () => {
      const now = Date.now();
      const pending = socket.deserializeAttachment();
      if (socket.readyState !== WebSocket.OPEN || pending?.id || !(pending?.deadline > now)) return;
      if (await this.reconcile(now)) this.announce();
      if (!this.room) { reject(socket, 'expired'); return; }
      let member = this.room.members.find((entry) => entry.secret === secret);
      if (!member) {
        if (!invite || invite !== this.room.invite) { reject(socket, invite ? 'invite' : 'expired'); return; }
        if (this.room.members.length === 2) { reject(socket, 'full'); return; }
        member = { id: randomSecret(), secret, until: null };
        this.room.members.push(member);
      }
      for (const peer of this.connections()) {
        if (peer !== socket && peer.deserializeAttachment().id === member.id) this.close(peer, 4001, 'replaced');
      }
      member.until = null;
      socket.serializeAttachment({ id: member.id, deadline: now + HEARTBEAT_TIMEOUT });
      await this.reconcile(now, true);
      send(socket, { type: 'ready', playerId: member.id, marker: this.room.marker ?? null });
      this.announce();
    });
  }

  connections() {
    return this.ctx.getWebSockets().filter((socket) => socket.readyState === WebSocket.OPEN && socket.deserializeAttachment()?.id);
  }

  close(socket, code, reason) {
    socket.serializeAttachment(null);
    if (socket.readyState === WebSocket.OPEN) socket.close(code, reason);
  }

  webSocketClose(socket) { return this.disconnected(socket); }
  webSocketError(socket) { return this.disconnected(socket); }

  disconnected(socket) {
    return this.ctx.blockConcurrencyWhile(async () => {
      if (!socket.deserializeAttachment()?.id) return;
      this.close(socket, 4000, 'connection_lost');
      await this.reconcile(Date.now());
      this.announce();
    });
  }

  alarm() {
    return this.ctx.blockConcurrencyWhile(async () => {
      this.alarmAt = Infinity;
      if (await this.reconcile(Date.now())) this.announce();
    });
  }

  async reconcile(now, changed = false) {
    if (!this.room) return false;
    let next = Infinity;
    const connected = new Set();
    for (const socket of this.ctx.getWebSockets()) {
      const attachment = socket.deserializeAttachment();
      if (!attachment || socket.readyState !== WebSocket.OPEN) continue;
      if (attachment.deadline <= now) {
        changed ||= !!attachment.id;
        this.close(socket, 4000, 'connection_lost');
      } else {
        next = Math.min(next, attachment.deadline);
        if (attachment.id) connected.add(attachment.id);
      }
    }
    this.room.members = this.room.members.filter((member) => {
      if (connected.has(member.id)) return true;
      if (member.until === null) { member.until = now + RECONNECT_WINDOW; changed = true; }
      if (member.until <= now) { changed = true; return false; }
      next = Math.min(next, member.until);
      return true;
    });
    if (this.room.members.length) {
      if (this.room.idleUntil !== null) { this.room.idleUntil = null; changed = true; }
    } else {
      if (this.room.idleUntil === null) { this.room.idleUntil = now + EMPTY_WINDOW; changed = true; }
      if (this.room.idleUntil <= now) {
        this.room = null;
        await this.ctx.storage.deleteAlarm();
        await this.ctx.storage.deleteAll();
        this.alarmAt = Infinity;
        return true;
      }
      next = Math.min(next, this.room.idleUntil);
    }
    if (changed) await this.ctx.storage.put('room', this.room);
    await this.schedule(next);
    return changed;
  }

  async schedule(deadline) {
    // An earlier alarm can inspect updated deadlines without a storage write on each heartbeat.
    if (deadline < this.alarmAt) {
      await this.ctx.storage.setAlarm(deadline);
      this.alarmAt = deadline;
    }
  }

  announce() {
    const sockets = this.connections();
    const reserved = this.room?.members.length > sockets.length;
    for (const socket of sockets) send(socket, { type: 'presence', count: sockets.length, reserved });
  }
}
