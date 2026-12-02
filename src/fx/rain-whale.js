import * as THREE from 'three';
import { U } from '../core/ctx.js';
import { WHALE_SURFACE_GLSL } from '../shaders/whale-shape.js';

const SURFACE_VERTEX = /* glsl */`
uniform float uTime;
varying vec3 vLocal, vNormal, vView;
varying float vPart, vBuried;
${WHALE_SURFACE_GLSL}

vec3 surfacePoint(float u, float angle, float part) {
  float c = cos(angle), s = sin(angle);
  if (part == 0.0) {
    float x = mix(-33.0, 34.0, u);
    vec3 h = hullSection(x, uTime);
    return vec3(x, h.z + h.y * c + dorsalHeight(x) * pow(max(0.0, c), 12.0), h.x * s);
  }
  bool fluke = abs(part) == 1.0;
  vec4 f = finSection(u, fluke, uTime);
  float dx = -sign(part) * f.z * s;
  float z = (fluke ? 14.6 * u : 4.5 + 12.1 * u) * sign(part);
  return vec3(f.x + dx, f.y + f.w * c + dx * (fluke ? 0.16 : 0.20), z);
}

void main() {
  float u = position.x, a = position.y;
  vPart = position.z;
  vLocal = surfacePoint(u, a, vPart);
  // Take tangents just inside the tips, where the actual cross-section contracts to a point.
  float mid = clamp(u, 0.002, 0.998);
  vec3 du = surfacePoint(mid + 0.001, a, vPart) - surfacePoint(mid - 0.001, a, vPart);
  vec3 da = surfacePoint(mid, a + 0.015, vPart) - surfacePoint(mid, a - 0.015, vPart);
  vNormal = normalize(cross(da, du));
  vBuried = 1.0;
  if (vPart != 0.0 && vLocal.x > -33.0 && vLocal.x < 34.0) {
    vec3 h = hullSection(vLocal.x, uTime);
    vec2 section = vec2(vLocal.z, vLocal.y - h.z) / max(h.xy, vec2(0.001));
    vBuried = dot(section, section) - 1.0;
  }
  vec4 world = modelMatrix * vec4(vLocal, 1.0);
  vView = cameraPosition - world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

// Both rendering passes use the same impact position and clock for each grid cell.
const IMPACTS = /* glsl */`
const float cellSize = 3.25;
float cellHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.11369, 0.13787));
  q += dot(q, q.yzx + 19.19);
  return fract((q.x + q.y) * q.z);
}
vec2 impactOffset(vec2 cell) {
  return 0.24 + 0.52 * vec2(cellHash(cell+3.9), cellHash(cell.yx+18.7));
}
float impactClock(vec2 cell, float time) {
  return fract(time * mix(0.61, 1.18, cellHash(cell+1.2)) + cellHash(cell+7.1));
}`;

const SURFACE_FRAGMENT = /* glsl */`
uniform float uTime, uWet;
varying vec3 vLocal, vNormal, vView;
varying float vPart, vBuried;
${IMPACTS}
void main() {
  if (vBuried < -0.02) discard;
  vec3 n = normalize(vNormal);
  float rim = pow(1.0 - clamp(dot(n, normalize(vView)), 0.0, 1.0), 2.3);

  // Expanding drops on the back leave narrow rivulets that run down the flanks.
  vec2 grid = vLocal.xz / cellSize;
  vec2 cell = floor(grid);
  float tick = impactClock(cell, uTime);
  float wave = clamp((tick - 0.42) / 0.53, 0.0, 1.0);
  float r = length(fract(grid) - impactOffset(cell));
  float edge = max(fwidth(r), 0.015);
  float ring = (1.0 - smoothstep(0.014, 0.029 + edge, abs(r - wave * 0.34)))
    * (1.0 - wave) * step(0.42, tick) * smoothstep(0.05, 0.65, n.y);

  float lane = vLocal.x * 0.72 + 0.19 * sin(vLocal.y * 0.53 + vLocal.x * 0.36);
  float seed = cellHash(vec2(floor(lane), sign(vLocal.z)));
  float lateral = abs(fract(lane) - mix(0.21, 0.79, seed));
  float run = fract(0.10 * vLocal.y + uTime * (0.27 + 0.19 * seed) + seed * 7.0);
  float stream = (1.0 - smoothstep(0.016, 0.056 + 0.5 * fwidth(lane), lateral))
    * smoothstep(0.27, 0.91, run) * (1.0 - smoothstep(0.95, 1.0, run)) * (1.0 - abs(n.y));

  // Ventral pleats fan along the jaw. A thin wet lip and a small eye catch the side light.
  float heave = 0.70 * sin(0.48 * uTime);
  float y = vLocal.y - heave;
  float jaw = smoothstep(0.0, 10.0, vLocal.x) * (1.0 - smoothstep(31.0, 34.0, vLocal.x));
  float pleatAngle = vLocal.z * 1.55 / (1.0 + 0.026 * max(0.0, vLocal.x));
  float pleats = pow(0.5 + 0.5 * cos(pleatAngle), 7.0) * smoothstep(0.15, 0.82, -n.y) * jaw;
  float lipY = -0.65 + 0.009 * (vLocal.x - 17.0) * (vLocal.x - 17.0);
  float lip = (1.0 - smoothstep(0.06, 0.18 + fwidth(y), abs(y - lipY))) * smoothstep(12.0, 16.0, vLocal.x);
  float eye = 1.0 - smoothstep(0.16, 0.46 + fwidth(y), length(vec2(vLocal.x - 16.7, y - 0.75)));
  float detail = abs(vPart) < 0.5 ? max(max(lip * 0.6, eye), pleats * 0.43) : 0.0;
  float silver = clamp(rim * 0.84 + stream * 0.74 + ring * 0.85 + detail, 0.0, 1.0);
  vec3 film = mix(vec3(0.07, 0.22, 0.31), vec3(0.29, 0.56, 0.65), 0.5 + 0.5 * n.y);
  vec3 color = mix(film, vec3(1.38, 1.66, 1.68), silver);
  float alpha = uWet * (0.12 + 0.77 * silver);
  gl_FragColor = vec4(color, alpha);
}`;

// This small rain patch stays over the whale at long viewing distances, outside the near-camera rain.
const SPRAY_VERTEX = /* glsl */`
uniform float uTime, uWet;
uniform vec4 uWind;
varying vec2 vUV;
varying float vAlpha;
${WHALE_SURFACE_GLSL}
${IMPACTS}
void main() {
  int source = gl_InstanceID / 3;
  int bead = gl_InstanceID % 3;
  vec2 cell = vec2(source % 25 - 13, source / 25 - 6);
  vec2 xz = (cell + impactOffset(cell)) * cellSize;
  float top = whaleTop(xz, uTime);
  float tick = impactClock(cell, uTime);
  vUV = position.xy;
  vAlpha = 0.0;
  if (top < -999.0 || (bead == 0 && tick > 0.42) || (bead != 0 && (tick < 0.42 || tick > 0.67))) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec3 contact = (modelMatrix * vec4(xz.x, top + 0.09, xz.y, 1.0)).xyz;
  float age = (tick - 0.42) / mix(0.61, 1.18, cellHash(cell+1.2));
  vec3 p;
  vec3 right = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x);
  vec3 up = vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y);
  if (bead == 0) {
    vec3 velocity = vec3(uWind.x * uWind.z * 4.6, -16.0, uWind.y * uWind.z * 4.6);
    p = contact + velocity * age + normalize(velocity) * position.y * 0.34 + right * position.x * 0.047;
    vAlpha = uWet * smoothstep(0.0, 0.15, tick) * 0.65;
  } else {
    float bearing = 6.28318 * cellHash(cell+6.4) + float(bead) * 3.14159;
    vec2 spread = vec2(cos(bearing), sin(bearing)) * age * 3.0;
    p = contact + vec3(spread.x, age * (3.2 - 9.0 * age), spread.y);
    p += (right * position.x + up * position.y) * 0.088;
    vAlpha = uWet * (1.0 - smoothstep(0.51, 0.67, tick));
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const SPRAY_FRAGMENT = /* glsl */`
varying vec2 vUV;
varying float vAlpha;
void main() {
  float coverage = 1.0 - smoothstep(0.16, 1.0, length(vUV));
  gl_FragColor = vec4(1.3, 1.65, 1.72, coverage * vAlpha);
}`;

function skinGeometry() {
  const vertices = [], indices = [];
  function section(part, rows, slices) {
    const start = vertices.length / 3;
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= slices; j++) {
        vertices.push(i / rows, j / slices * 2 * Math.PI, part);
        if (i === rows || j === slices) continue;
        const a = start + i * (slices + 1) + j, b = a + slices + 1;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  section(0, 88, 42);
  for (const part of [-2, -1, 1, 2]) section(part, 25, 16);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 45);
  return geo;
}

export class RainWhale {
  constructor() {
    const uniforms = this.uniforms = { uTime: { value: 0 }, uWet: { value: 0 }, uWind: U.uWind };
    this.mesh = new THREE.Group();
    this.mesh.name = 'Rain whale';
    this.mesh.visible = false;
    const skin = new THREE.Mesh(skinGeometry(), new THREE.ShaderMaterial({
      uniforms, vertexShader: SURFACE_VERTEX, fragmentShader: SURFACE_FRAGMENT,
      transparent: true, depthWrite: false,
    }));
    skin.renderOrder = 42;
    const quads = new THREE.InstancedBufferGeometry();
    quads.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, -1,1,0, 1,1,0], 3));
    quads.setIndex([0, 1, 2, 2, 1, 3]);
    quads.instanceCount = 25 * 12 * 3;
    quads.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);
    const spray = new THREE.Mesh(quads, new THREE.ShaderMaterial({
      uniforms, vertexShader: SPRAY_VERTEX, fragmentShader: SPRAY_FRAGMENT,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    }));
    spray.renderOrder = 43;
    this.mesh.add(skin, spray);
  }

  update(camera, time, intensity) {
    const distance = this.mesh.position.distanceTo(camera.position);
    const wet = intensity * (1.0 - THREE.MathUtils.smoothstep(distance, 330, 520));
    this.uniforms.uWet.value = wet;
    this.uniforms.uTime.value = time;
    this.mesh.visible = wet > 0.001;
  }
}
