import { Group, Quaternion, Vector3, MathUtils } from 'three';
import { t } from '../ui/i18n.js';

const SEND_INTERVAL = 100;
const INTERPOLATION_DELAY = 150;
const STALE_AFTER = 1500;
const ACTIONS = new Set(['fly', 'slow', 'approach', 'settle', 'dismount', 'landed', 'mount', 'launch']);

function readSnapshot(rider, flight, landing, now) {
  const standing = Boolean(rider.standing?.root.visible);
  const visual = standing ? rider.standing.root : rider.tilt;
  const uniforms = standing ? rider.standing.uniforms : rider.uniforms;
  return {
    type: 'pose', time: now,
    position: rider.group.position.toArray(), rotation: rider.group.quaternion.toArray(),
    speed: flight.speed,
    action: landing.state === 'fly' && flight.speed < 22 ? 'slow' : landing.state,
    standing, height: visual.position.y, scaleY: visual.scale.y,
    lean: visual.quaternion.toArray(), wind: uniforms.uRiderWind.value,
    lantern: uniforms.uLantern.value.toArray(),
  };
}

function finiteArray(value, size, limit) {
  return Array.isArray(value) && value.length === size
    && value.every((item) => Number.isFinite(item) && Math.abs(item) <= limit);
}

function rotation(value) {
  return finiteArray(value, 4, 1.01) && Math.abs(Math.hypot(...value) - 1) < 0.02;
}

function validSnapshot(s) {
  return Number.isFinite(s.time) && finiteArray(s.position, 3, 50000) && rotation(s.rotation)
    && Number.isFinite(s.speed) && s.speed >= 0 && s.speed <= 250 && ACTIONS.has(s.action)
    && typeof s.standing === 'boolean' && Number.isFinite(s.height) && Math.abs(s.height) <= 16
    && Number.isFinite(s.scaleY) && s.scaleY >= 0.25 && s.scaleY <= 4 && rotation(s.lean)
    && Number.isFinite(s.wind) && s.wind >= 0 && s.wind <= 4 && finiteArray(s.lantern, 2, 4);
}

class RemoteRider {
  constructor(rider, scene) {
    this.rider = rider;
    this.group = new Group();
    this.group.visible = false;
    this.pose = new Group();
    this.group.add(this.pose);
    this.seated = rider.cloneVisual(false);
    this.standing = null;
    this.pose.add(this.seated.model);
    this.position = new Vector3();
    this.rotation = new Quaternion();
    scene.add(this.group);
  }

  draw(a, b, blend, time) {
    const { group, pose } = this;
    group.visible = true;
    group.position.fromArray(a.position).lerp(this.position.fromArray(b.position), blend);
    group.quaternion.fromArray(a.rotation).normalize().slerp(this.rotation.fromArray(b.rotation).normalize(), blend);
    group.userData.action = a.action;
    group.userData.speed = MathUtils.lerp(a.speed, b.speed, blend);

    if (a.standing && !this.standing && this.rider.standing) {
      this.standing = this.rider.cloneVisual(true);
      pose.add(this.standing.model);
    }
    const standing = a.standing && !!this.standing;
    this.seated.model.visible = !standing;
    if (this.standing) this.standing.model.visible = standing;

    // Switch models at the recorded transition. The two models have different origins.
    const visual = standing ? this.standing : this.seated;
    const mix = a.standing === b.standing ? blend : 0;
    const scaleY = MathUtils.lerp(a.scaleY, b.scaleY, mix);
    const width = 1 / Math.sqrt(scaleY);
    pose.position.y = MathUtils.lerp(a.height, b.height, mix);
    pose.scale.set(width, scaleY, width);
    pose.quaternion.fromArray(a.lean).normalize().slerp(this.rotation.fromArray(b.lean).normalize(), mix);
    const u = visual.uniforms;
    u.uRiderTime.value = time;
    u.uRiderWind.value = MathUtils.lerp(a.wind, b.wind, mix);
    u.uLantern.value.set(MathUtils.lerp(a.lantern[0], b.lantern[0], mix), MathUtils.lerp(a.lantern[1], b.lantern[1], mix));
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((object) => { if (object.isMesh) object.material.dispose(); });
  }
}

export class LocalDuo {
  constructor(game, status) {
    this.game = game;
    this.status = status;
    this.count = 0;
    this.lastSent = -Infinity;
    this.remote = null;
    this.samples = [];
    this.resetSamples();
    this.show('Connecting to local co-op…', '正在连接本地联机…');

    this.socket = new WebSocket('ws://127.0.0.1:6281/duo');
    this.socket.addEventListener('message', (event) => this.receive(event.data));
    this.socket.addEventListener('close', (event) => {
      this.count = 0;
      this.remote?.dispose();
      this.remote = null;
      this.resetSamples();
      if (event.code === 1008) this.show('Local room full', '本地房间已满');
      else this.show('Local co-op offline · refresh to retry', '本地联机已断开 · 刷新后重试');
    });
  }

  show(english, chinese) {
    this.status.textContent = t(english, chinese);
    this.status.hidden = false;
  }

  resetSamples() {
    this.samples.length = 0;
    this.lastReceived = -Infinity;
    this.clockOffset = Infinity;
    if (this.remote) this.remote.group.visible = false;
  }

  receive(text) {
    let message;
    try { message = JSON.parse(text); } catch { return; }
    if (message?.type === 'presence') {
      this.count = message.count;
      this.resetSamples();
      this.lastSent = -Infinity;
      if (this.count === 2) this.show('Flying together', '正在与好友飞行');
      else this.show('Waiting for a second browser', '等待第二个浏览器加入');
      return;
    }
    if (this.count !== 2 || message?.type !== 'pose' || !validSnapshot(message)) return;

    const now = performance.now();
    if (now - this.lastReceived >= STALE_AFTER) this.resetSamples();
    if (message.time <= (this.samples.at(-1)?.time ?? -Infinity)) return;
    this.lastReceived = now;
    // The browsers have different clock origins. The smallest observed offset excludes most jitter.
    this.clockOffset = Math.min(this.clockOffset, now - message.time);
    this.samples.push(message);
    if (this.samples.length > 24) this.samples.shift();
  }

  frame(now) {
    const g = this.game;
    if (this.count === 2 && this.socket.readyState === WebSocket.OPEN && this.socket.bufferedAmount < 1024
      && !g.paused && !document.hidden && now - this.lastSent >= SEND_INTERVAL) {
      this.socket.send(JSON.stringify(readSnapshot(g.rider, g.flight, g.gameplay.landing, now)));
      this.lastSent = now;
    }
    const samples = this.samples;
    if (!samples.length) return;
    if (now - this.lastReceived >= STALE_AFTER) {
      this.resetSamples();
      return;
    }
    const displayTime = now - this.clockOffset - INTERPOLATION_DELAY;
    while (samples.length > 1 && samples[1].time <= displayTime) samples.shift();
    const a = samples[0], b = samples[1] ?? a;
    const blend = a === b ? 0 : MathUtils.clamp((displayTime - a.time) / (b.time - a.time), 0, 1);
    this.remote ??= new RemoteRider(g.rider, g.pipeline.overlay);
    this.remote.draw(a, b, blend, g.time);
  }
}
