import { t } from '../ui/i18n.js';
import { DuoView } from './local-duo.js';
import {
  HEARTBEAT_INTERVAL, HEARTBEAT_TIMEOUT, PROTOCOL_VERSION, RECONNECT_WINDOW, WORLD_VERSION,
  isSecret, parseInvite, randomSecret,
} from './duo-protocol.mjs';

const STORAGE_KEY = 'petalwake.room.v1';
const MESSAGES = {
  full: ['This room is full', '房间已满'],
  invite: ['This invitation is invalid', '邀请链接无效'],
  expired: ['The room or your seat has expired', '房间或你的席位已过期'],
  version: ['Game version mismatch · refresh both browsers', '游戏版本不一致 · 请刷新两个浏览器'],
  offline: ['The local room service is unavailable', '本地房间服务不可用'],
  replaced: ['This seat is open in another tab', '此席位已在另一个标签页打开'],
};

function savedSeat(roomId) {
  try {
    const seat = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    return seat?.roomId === roomId && isSecret(seat.resume) ? seat : null;
  } catch { return null; }
}

export class PrivateDuo extends DuoView {
  constructor(game, api) {
    super(game);
    this.api = api;
    game.duo = this;
    this.panel = document.getElementById('roomSession');
    this.status = document.getElementById('roomStatus');
    this.copy = document.getElementById('roomCopy');
    this.leave = document.getElementById('roomLeave');
    this.link = document.getElementById('roomLink');
    this.link.setAttribute('aria-label', t('Invite link', '邀请链接'));
    this.events = new AbortController();
    this.retryStep = 0;
    this.retryUntil = null;
    this.ended = false;
    const options = { signal: this.events.signal };
    this.copy.addEventListener('click', () => this.copyInvite(), options);
    this.leave.addEventListener('click', () => this.leaveRoom(), options);
    this.panel.addEventListener('keydown', (event) => event.stopPropagation(), options);
    window.addEventListener('online', () => this.wake(), options);
    window.addEventListener('pageshow', () => this.wake(), options);
    document.addEventListener('visibilitychange', () => this.wake(), options);
    this.heartbeat = setInterval(() => this.wake(), HEARTBEAT_INTERVAL);
    this.panel.hidden = false;
    this.leave.hidden = false;
    this.show('Opening a private room…', '正在打开私人房间…');
    this.begin().catch(() => this.fail('offline'));
  }

  show(english, chinese) { this.status.textContent = t(english, chinese); }

  saveSeat() {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.seat)); } catch { /* tab storage may be blocked */ }
  }

  post(path, resume) {
    return fetch(this.api + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resume }), keepalive: true,
    });
  }

  async begin() {
    const fragment = new URLSearchParams(location.hash.slice(1));
    const resume = randomSecret();
    if (fragment.has('invite')) {
      const code = parseInvite(fragment.get('invite'));
      if (!code) { this.fail('invite'); return; }
      this.seat = savedSeat(code.roomId) ?? { ...code, resume, joining: true };
    } else {
      const response = await this.post('/rooms', resume);
      if (!response.ok) throw Error('Room creation failed');
      const room = await response.json();
      if (!isSecret(room.roomId) || !isSecret(room.invite)) throw Error('Invalid room');
      if (this.ended) { this.post(`/rooms/${room.roomId}/leave`, resume).catch(() => {}); return; }
      this.seat = { ...room, resume, joining: false };
      history.replaceState(null, '', this.inviteUrl());
    }
    this.saveSeat();
    this.connect();
  }

  inviteUrl() {
    const url = new URL(location.href);
    url.hash = `invite=${this.seat.roomId}.${this.seat.invite}`;
    return url.href;
  }

  async copyInvite() {
    const value = this.inviteUrl();
    try {
      await navigator.clipboard.writeText(value);
      if (!this.ended) this.game.toast(t('Invite link copied', '已复制邀请链接'));
    } catch {
      if (this.ended) return;
      this.link.value = value;
      this.link.hidden = false;
      this.link.select();
    }
  }

  connect() {
    clearTimeout(this.retry);
    this.retry = null;
    if (this.ended || !this.seat || this.socket) return;
    if (this.retryUntil !== null && Date.now() >= this.retryUntil) { this.fail('expired'); return; }
    const url = new URL(`${this.api}/rooms/${this.seat.roomId}/socket`, location.href);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(url);
    this.socket = socket;
    this.lastHeard = Date.now();
    socket.addEventListener('open', () => {
      if (socket !== this.socket || socket.readyState !== WebSocket.OPEN) return;
      socket.send(JSON.stringify({
        type: 'auth', protocol: PROTOCOL_VERSION, world: WORLD_VERSION, resume: this.seat.resume,
        invite: this.seat.joining ? this.seat.invite : undefined,
      }));
    });
    socket.addEventListener('message', (event) => {
      if (socket !== this.socket) return;
      this.lastHeard = Date.now();
      let message;
      try { message = JSON.parse(event.data); } catch { return; }
      this.receive(message);
    });
    socket.addEventListener('close', (event) => {
      if (socket !== this.socket) return;
      this.socket = null;
      if (event.code === 4001) this.fail('replaced');
      else this.reconnect();
    });
  }

  receive(message) {
    switch (message?.type) {
      case 'ready':
        this.playerId = message.playerId;
        this.retryUntil = null;
        this.retryStep = 0;
        this.seat.joining = false;
        this.saveSeat();
        this.copy.hidden = false;
        break;
      case 'presence':
        this.setPresence(message.count);
        if (this.count === 2) this.show('Flying together', '正在与好友飞行');
        else if (message.reserved) this.show('Waiting for your friend to reconnect…', '正在等待好友重新连接…');
        else this.show('Waiting for an invited friend', '等待收到邀请的好友');
        break;
      case 'reject':
        if (message.reason === 'busy') this.socket.close();
        else this.fail(message.reason);
        break;
      case 'pose': this.receivePose(message); break;
    }
  }

  wake() {
    if (this.ended || document.hidden || !this.seat) return;
    if (!this.socket) {
      if (this.retryUntil !== null && navigator.onLine) this.connect();
    } else if (Date.now() - this.lastHeard >= HEARTBEAT_TIMEOUT) {
      this.socket.close();
    } else if (this.socket.readyState === WebSocket.OPEN && this.playerId) {
      this.socket.send('{"type":"ping"}');
    }
  }

  reconnect() {
    this.setPresence(0);
    this.retryUntil ??= Date.now() + RECONNECT_WINDOW;
    const remaining = this.retryUntil - Date.now();
    if (remaining <= 0) { this.fail('expired'); return; }
    this.show('Reconnecting to your room…', '正在重新连接房间…');
    const delay = Math.min(remaining, 500 * 2 ** Math.min(this.retryStep++, 4) + Math.random() * 250);
    this.retry = setTimeout(() => this.connect(), delay);
  }

  leaveRoom() {
    const seat = this.seat;
    this.stop();
    const url = new URL(location.href);
    url.hash = '';
    history.replaceState(null, '', url);
    this.show('You left the room', '已离开房间');
    if (seat) this.post(`/rooms/${seat.roomId}/leave`, seat.resume).catch(() => {});
  }

  fail(reason) {
    if (this.ended) return;
    this.stop();
    this.show(...(MESSAGES[reason] ?? MESSAGES.offline));
  }

  stop() {
    this.ended = true;
    clearInterval(this.heartbeat);
    clearTimeout(this.retry);
    this.events.abort();
    const socket = this.socket;
    this.socket = null;
    socket?.close();
    this.disposeView();
    this.game.duo = null;
    this.copy.hidden = this.leave.hidden = this.link.hidden = true;
    if (this.seat) {
      try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* tab storage may be blocked */ }
    }
  }
}
