import { t, getLanguage } from '../ui/i18n.js';
import { regionName } from '../ui/world-text.js';
import { far } from './hud.js';
import { createMapTerrain, MAP_OCEAN } from './map-terrain.js';

// North is -Z. The terrain chart and every moving marker use this same projection.
const LOCAL_SPAN = 1200;
const FRIEND = '#74f3df', MEETING = '#ff9eb7', INK = '#183038', PAPER = '#fffae8';
const $ = id => document.getElementById(id);
const compassEn = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const compassZh = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function label(ctx, text, x, y, align = 'center') {
  ctx.textAlign = align;
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = PAPER;
  ctx.fillText(text, x, y);
}

function finishSymbol(ctx, fill) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function rider(ctx, x, y, yaw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(yaw);
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(5.5, 5.5);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5.5, 5.5);
  ctx.closePath();
  finishSymbol(ctx, PAPER);
  ctx.restore();
}

function diamond(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y-r);
  ctx.lineTo(x+r, y);
  ctx.lineTo(x, y+r);
  ctx.lineTo(x-r, y);
  ctx.closePath();
  finishSymbol(ctx, FRIEND);
}

function flag(ctx, x, y) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y-12);
  ctx.lineTo(x+9, y-10);
  ctx.lineTo(x, y-6);
  ctx.closePath();
  finishSymbol(ctx, MEETING);
}

function parcel(ctx, x, y) {
  ctx.beginPath();
  ctx.rect(x-4.5, y-3.5, 9, 7);
  finishSymbol(ctx, '#ffda83');
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x-4, y-3);
  ctx.lineTo(x, y);
  ctx.lineTo(x+4, y-3);
  ctx.stroke();
}

function whaleTail(ctx, x, y) {
  ctx.beginPath();
  ctx.moveTo(x, y+5);
  ctx.quadraticCurveTo(x-1, y, x-7, y-4);
  ctx.quadraticCurveTo(x-2, y-5, x, y-1);
  ctx.quadraticCurveTo(x+2, y-5, x+7, y-4);
  ctx.quadraticCurveTo(x+1, y, x, y+5);
  ctx.closePath();
  finishSymbol(ctx, '#a5dcff');
}

// The local map follows the rider. Clip rays from its centre to leave room for the arrowhead.
// On the island map every marker stays at its surveyed position, including out at sea.
function mapPin(x, y, size, island) {
  const centre = size / 2;
  const dx = x - centre, dy = y - centre;
  const extent = Math.max(Math.abs(dx), Math.abs(dy));
  const limit = centre - 13;
  if (island || extent <= limit) return { x, y, clipped: false };
  const scale = limit / extent;
  return { x: centre + dx * scale, y: centre + dy * scale, clipped: true };
}

function drawNorthAndScale(ctx, size, pixelsPerMetre) {
  ctx.font = 'bold 10px Karla, system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(12, 12, 8, 0, Math.PI*2);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = PAPER;
  ctx.fillText('N', 12, 15.5);

  const meters = [1000, 500, 200, 100, 50].find(n => n*pixelsPerMetre <= size*0.23) ?? 50;
  const end = size-7, start = end-meters*pixelsPerMetre, y = size-6;
  ctx.beginPath();
  ctx.moveTo(start, y-3); ctx.lineTo(start, y); ctx.lineTo(end, y); ctx.lineTo(end, y-3);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = PAPER; ctx.lineWidth = 1; ctx.stroke();
  ctx.font = '600 9px Karla, system-ui, sans-serif';
  label(ctx, meters >= 1000 ? '1 km' : `${meters} m`, end, y-4, 'right');
}

/** A cached terrain survey under a live, north-up navigation overlay. */
export class Minimap {
  constructor(game) {
    this.game = game;
    this.button = $('minimap');
    this.canvas = $('minimapCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.chart = createMapTerrain(game.terrain, game.town);
    const { towns, peak, world } = game.terrain.meta;
    this.world = world;
    this.landmarks = [
      ...towns.filter(town => town.id !== 'fields'),
      { name: 'Mount Wren', x: peak[0], z: peak[2], peak: true },
    ];
    this.place = $('minimapPlace');
    this.mode = $('minimapMode');
    this.friend = $('minimapFriend');
    this.bearing = $('minimapBearing');
    this.island = false;
    this.nextDraw = 0;
    this.button.addEventListener('click', () => this.toggle());
    // Keep the focused button's native Space activation out of the flight controls.
    this.button.addEventListener('keydown', e => {
      if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation();
    });
  }

  toggle() {
    this.island = !this.island;
    this.button.setAttribute('aria-pressed', String(this.island));
    this.nextDraw = 0;
  }

  update(now, place) {
    if (now < this.nextDraw) return;
    this.nextDraw = now + 80;
    const size = this.canvas.clientWidth;
    if (!size || !this.ctx) return;
    const pixels = Math.round(size * Math.min(window.devicePixelRatio || 1, 2));
    if (this.canvas.width !== pixels || this.canvas.height !== pixels) {
      this.canvas.width = this.canvas.height = pixels;
    }
    const ctx = this.ctx;
    ctx.setTransform(pixels/size, 0, 0, pixels/size, 0, 0);
    ctx.lineJoin = ctx.lineCap = 'round';
    const { pos, yaw } = this.game.flight;
    const scale = size / (this.island ? this.world : LOCAL_SPAN);
    const ox = size/2 - (this.island ? 0 : pos.x*scale);
    const oy = size/2 - (this.island ? 0 : pos.z*scale);
    const selfX = ox + pos.x*scale, selfY = oy + pos.z*scale;
    const chartSize = this.world*scale;
    ctx.fillStyle = MAP_OCEAN;
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(this.chart, ox-chartSize/2, oy-chartSize/2, chartSize, chartSize);
    this.drawLandmarks(ctx, size, ox, oy, scale);
    drawNorthAndScale(ctx, size, scale);

    if (this.game.U.uRain.value > 0.05) {
      const whale = this.game.whale.mesh.position;
      const pin = mapPin(ox + whale.x * scale, oy + whale.z * scale, size, this.island);
      whaleTail(ctx, pin.x, pin.y);
    }

    const target = this.game.gameplay.courier.target?.pos;
    if (target) parcel(ctx, ox+target.x*scale, oy+target.z*scale);
    const meeting = this.game.duo?.meetingPosition;
    if (meeting) {
      const x = ox + meeting.x * scale, y = oy + meeting.z * scale;
      const pin = mapPin(x, y, size, this.island);
      flag(ctx, pin.x, pin.y);
    }
    const friend = this.game.duo?.friendPosition;
    if (friend) this.drawFriend(ctx, size, selfX, selfY, (friend.x-pos.x)*scale, (friend.z-pos.z)*scale);
    rider(ctx, selfX, selfY, yaw);
    setText(this.mode, this.island ? t('Island map', '全岛地图') : t('Local map', '附近地图'));
    setText(this.place, regionName(place, getLanguage()));
    this.updateFriendText(friend, pos);
  }

  drawLandmarks(ctx, size, ox, oy, scale) {
    ctx.font = '600 10px Karla, system-ui, sans-serif';
    for (const point of this.landmarks) {
      const x = ox+point.x*scale, y = oy+point.z*scale;
      if (x < 4 || y < 4 || x > size-4 || y > size-4) continue;
      ctx.beginPath();
      if (point.peak) {
        ctx.moveTo(x, y-3.5); ctx.lineTo(x+3.5, y+2.5); ctx.lineTo(x-3.5, y+2.5); ctx.closePath();
      } else ctx.arc(x, y, 2.8, 0, Math.PI*2);
      finishSymbol(ctx, '#e8d7a7');
      if (size < 115) continue;
      const name = regionName(point.name, getLanguage());
      const half = ctx.measureText(name).width/2;
      const labelX = Math.max(half+3, Math.min(size-half-3, x));
      label(ctx, name, labelX, y < size-25 ? y+14 : y-7);
    }
  }

  drawFriend(ctx, size, x, y, dx, dy) {
    const point = mapPin(x + dx, y + dy, size, this.island);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(point.x, point.y);
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();
    ctx.strokeStyle = FRIEND; ctx.lineWidth = 1.25; ctx.stroke();
    ctx.restore();
    if (point.clipped) {
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(Math.atan2(dx, -dy));
      ctx.beginPath();
      ctx.moveTo(-4, -6); ctx.lineTo(0, -10); ctx.lineTo(4, -6);
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = FRIEND; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    }
    // When riders meet, the wider diamond is still visible around the white arrow.
    diamond(ctx, point.x, point.y, Math.hypot(dx, dy) < 9 ? 10 : 5.5);
  }

  updateFriendText(friend, pos) {
    if (this.friend.hidden !== !friend) {
      this.friend.hidden = !friend;
      this.button.setAttribute('aria-describedby', friend
        ? 'minimapMode minimapPlace minimapFriend' : 'minimapMode minimapPlace');
    }
    if (!friend) {
      setText(this.bearing, '');
      if (this.friend.hasAttribute('title')) this.friend.removeAttribute('title');
      return;
    }
    const dx = friend.x-pos.x, dy = friend.y-pos.y, dz = friend.z-pos.z;
    const groundRange = Math.hypot(dx, dz), range = Math.hypot(groundRange, dy);
    const sector = (Math.round(Math.atan2(dx, -dz)/(Math.PI/4))+8)%8;
    const dir = groundRange < 15 ? (dy > 0 ? t('Above', '上方') : t('Below', '下方'))
      : t(compassEn[sector], compassZh[sector]);
    const summary = range < 15 ? t('Nearby', '就在附近') : `${dir} · ${far(range)}`;
    setText(this.bearing, summary);
    const hint = t(`Friend · ${summary}`, `队友 · ${summary}`);
    if (this.friend.title !== hint) this.friend.title = hint;
  }
}
