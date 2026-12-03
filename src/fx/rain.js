import * as THREE from 'three';
import { U } from '../core/ctx.js';
import { WHALE_SURFACE_GLSL } from '../shaders/whale-shape.js';
import { OCEAN_CONTACT_GLSL } from '../world/water.js';

const CELL_SIZE = 2.8;     // metres between drop columns
const DRIFT_SPEED = 4.6;  // metres per second at normal wind strength

const RAIN_VERTEX = /* glsl */`
uniform vec4 uGrid;       // world column at the eye (xz), offset inside that column
uniform float uTime;
uniform float uIntensity;
uniform vec4 uWind;
uniform vec4 uWhaleOrigin;  // xyz = world centre, w = enabled
varying vec2 vStreak;
varying float vOpacity;
varying float vBeadOffset;
varying float vRippleAge;

${WHALE_SURFACE_GLSL}
${OCEAN_CONTACT_GLSL}

// Give each world column and layer a repeatable drop position, speed and brightness.
vec4 dropSeed(ivec2 cell, int layer) {
  uvec3 key = uvec3(ivec3(cell, layer));
  uint bits = (key.x * 1597334677u) ^ (key.y * 3812015801u) ^ ((key.z + 1u) * 2798796415u);
  bits = (bits ^ (bits >> 16u)) * 2246822519u;
  bits ^= bits >> 13u;
  uvec4 bytes = (uvec4(bits) >> uvec4(0u, 8u, 16u, 24u)) & uvec4(255u);
  return (vec4(bytes) + 0.5) / 256.0;
}

void main() {
  const int columns = GRID_SIDE * GRID_SIDE;
  int column = gl_InstanceID % columns;
  int layer = gl_InstanceID / columns;
  ivec2 offset = ivec2(column % GRID_SIDE, column / GRID_SIDE) - ivec2(GRID_SIDE / 2);
  vec4 seed = dropSeed(ivec2(uGrid.xy) + offset, layer);
  vec2 lateral = (vec2(offset) + seed.xy - uGrid.zw) * CELL_SIZE_M;
  float radius = (float(GRID_SIDE / 2) - 0.5) * CELL_SIZE_M;
  float fallSpeed = mix(12.0, 19.0, seed.w);
  float phase = (float(layer) + seed.z) / float(DROP_LAYERS);
  float height = mod(2.0 * radius * phase - uTime * fallSpeed - cameraPosition.y + radius, 2.0 * radius) - radius;
  vec3 local = vec3(lateral.x, height, lateral.y);
  float distanceToEye = length(local);

  // Fade out before columns or heights wrap, and keep large streaks away from the lens.
  float envelope = smoothstep(1.4, 3.5, distanceToEye) * (1.0 - smoothstep(0.70 * radius, radius, distanceToEye));
  vec2 drift = uWind.xy * uWind.z * DRIFT_SPEED_M;
  vec3 fall = normalize(vec3(drift.x, -fallSpeed, drift.y));
  vec3 widthAxis = cross(fall, local);
  float axisLength = length(widthAxis);
  widthAxis = axisLength > 0.001 ? widthAxis / axisLength : vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  float lengthM = mix(0.53, 1.04, seed.w);
  float halfWidth = 0.014 + 0.001 * distanceToEye;
  vec3 centre = cameraPosition + local;
  vStreak = position.xy;
  vBeadOffset = 0.0;
  vRippleAge = -1.0;
  vOpacity = uIntensity * envelope * mix(0.47, 0.78, seed.z);
  float along = position.y * (0.5 * lengthM);

  // Only drops beside or below the whale need the more detailed surface lookup.
  vec3 relative = centre - uWhaleOrigin.xyz;
  if (uWhaleOrigin.w > 0.5 && relative.y < 15.0 &&
      abs(relative.x) < 44.0 && abs(relative.z) < 20.0) {
    float surface = whaleTop(relative.xz, uTime);
    if (surface > -999.0) {
      float gap = relative.y - surface;
      if (gap < 0.0) {
        // A drop has entered the rain shadow. Rewind its wind drift to the contact point,
        // then use its quad for two short-lived beads spreading out under gravity.
        float age = -gap / fallSpeed;
        if (age >= 0.24) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        vec2 contact = relative.xz - drift * age;
        float contactY = whaleTop(contact, uTime - age);
        if (contactY < -999.0) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float beadRadius = mix(0.055, 0.080, seed.w);
        float spread = 0.035 + age * mix(0.9, 1.8, seed.y);
        float arc = age * (mix(1.25, 1.9, seed.x) - 4.9 * age);
        vec3 impact = uWhaleOrigin.xyz + vec3(contact.x, contactY + arc + beadRadius, contact.y);
        vec3 beads = impact + right * position.x * (spread + beadRadius) + up * position.y * beadRadius;
        vBeadOffset = spread / beadRadius;
        vStreak.x = position.x * (1.0 + vBeadOffset);
        vOpacity *= 1.0 - smoothstep(0.12, 0.24, age);
        gl_Position = projectionMatrix * viewMatrix * vec4(beads, 1.0);
        return;
      }
      // Stop the leading tip of the falling streak at the wet surface.
      along = min(along, gap / -fall.y);
    }
  }
  // The time and XZ at which this drop crosses mean sea level stay fixed as it falls.
  // Use that reference to intersect its wind-slanted path with the moving wave.
  const float rippleLife = 0.52;
  if (centre.y < 3.0 && centre.y > -3.0 - fallSpeed * rippleLife) {
    float toSeaLevel = centre.y / fallSpeed;
    vec2 seaLevelXZ = centre.xz + drift * toSeaLevel;
    float surfaceY;
    vec3 normal;
    if (oceanSurfaceAt(seaLevelXZ, uTime + toSeaLevel, surfaceY, normal)) {
      float closingSpeed = fallSpeed - dot(normal.xz, drift) / normal.y;
      float beforeSeaLevel = surfaceY / closingSpeed;
      float age = beforeSeaLevel - toSeaLevel;
      if (age < 0.0) {
        along = min(along, -age * length(vec3(drift, fallSpeed)));
      } else {
        vec2 contact = seaLevelXZ - drift * beforeSeaLevel;
        if (age >= rippleLife || !oceanSurfaceAt(contact, uTime, surfaceY, normal)) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        // Keep the centre at the impact XZ while the swell lifts and tilts the ring.
        vec2 offsetXZ = position.xy * (0.045 + age * mix(0.72, 1.02, seed.z));
        vec3 p = vec3(contact.x + offsetXZ.x,
                      surfaceY - dot(normal.xz, offsetXZ) / normal.y + 0.022,
                      contact.y + offsetXZ.y);
        float range = distance(cameraPosition, vec3(contact.x, surfaceY, contact.y));
        vRippleAge = age / rippleLife;
        vOpacity = uIntensity * (1.0 - smoothstep(0.70 * radius, radius, range))
                 * (1.0 - smoothstep(0.20, 1.0, vRippleAge)) * mix(0.65, 1.0, seed.w);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        return;
      }
    }
  }
  vec3 vertex = centre + widthAxis * position.x * halfWidth + fall * along;
  gl_Position = projectionMatrix * viewMatrix * vec4(vertex, 1.0);
}`;

const RAIN_FRAGMENT = /* glsl */`
uniform vec3 uAmbSky;
uniform vec3 uSunDir;
varying vec2 vStreak;
varying float vOpacity;
varying float vBeadOffset;
varying float vRippleAge;
void main() {
  if (vRippleAge >= 0.0) {
    float r = length(vStreak);
    float width = clamp(fwidth(r), 0.035, 0.28);
    float rim = 1.0 - smoothstep(0.035, 0.08 + width, abs(r - 0.78));
    float inner = (1.0 - smoothstep(0.02, 0.06 + width, abs(r - 0.50)))
                * smoothstep(0.18, 0.55, vRippleAge);
    float centreFlash = (1.0 - smoothstep(0.12, 0.50, r)) * (1.0 - smoothstep(0.0, 0.30, vRippleAge));
    // Catch more sky on the lit arc and leave a weaker capillary wave inside it.
    float light = 0.5 + 0.5 * dot(vStreak / max(r, 0.001), normalize(uSunDir.xz));
    vec3 tint = mix(vec3(0.075, 0.16, 0.20), vec3(0.44, 0.59, 0.64) + 0.55 * uAmbSky, light);
    gl_FragColor = vec4(tint, vOpacity * (0.65 * rim + 0.20 * inner + centreFlash));
    return;
  }
  float axial = 1.0 - smoothstep(0.28, 1.0, abs(vStreak.y));
  float across = 1.0 - smoothstep(0.0, 1.0, abs(vStreak.x));
  float alpha = vOpacity * across * axial;
  if (vBeadOffset > 0.0) {
    float r = length(vec2(abs(vStreak.x) - vBeadOffset, vStreak.y));
    alpha = vOpacity * (1.0 - smoothstep(0.35, 1.0, r));
  }
  vec3 reflectedSky = vec3(0.59, 0.72, 0.85) + 0.62 * uAmbSky;
  gl_FragColor = vec4(reflectedSky, alpha);
}`;

export class Rain {
  constructor(water, phone = false) {
    const gridSide = phone ? 13 : 17;
    const layers = phone ? 6 : 9;
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      -1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0,
    ], 3));
    geometry.setIndex([0, 1, 2, 2, 1, 3]);
    geometry.instanceCount = gridSide * gridSide * layers;
    this.uniforms = {
      ...water.surfaceUniforms,
      uTime: { value: 0 }, uIntensity: { value: 0 }, uGrid: { value: new THREE.Vector4() },
      uWhaleOrigin: { value: new THREE.Vector4(0, 0, 0, 0) },
      uWind: U.uWind, uAmbSky: U.uAmbSky, uSunDir: U.uSunDir,
    };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      defines: { GRID_SIDE: gridSide, DROP_LAYERS: layers, CELL_SIZE_M: CELL_SIZE, DRIFT_SPEED_M: DRIFT_SPEED },
      vertexShader: RAIN_VERTEX, fragmentShader: RAIN_FRAGMENT,
      transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'Rain';
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 50;
  }

  setWhalePosition(center) {
    const origin = this.uniforms.uWhaleOrigin.value;
    if (center) origin.set(center.x, center.y, center.z, 1);
    else origin.w = 0;
  }

  update(camera, elapsedSeconds, intensity) {
    this.mesh.visible = intensity > 0;
    if (!this.mesh.visible) return;
    this.uniforms.uTime.value = elapsedSeconds;
    this.uniforms.uIntensity.value = THREE.MathUtils.clamp(intensity, 0, 1);
    const wind = U.uWind.value;
    const travel = elapsedSeconds * DRIFT_SPEED * wind.z;
    const x = (camera.position.x - wind.x * travel) / CELL_SIZE;
    const z = (camera.position.z - wind.y * travel) / CELL_SIZE;
    const cellX = Math.floor(x), cellZ = Math.floor(z);
    this.uniforms.uGrid.value.set(cellX, cellZ, x - cellX, z - cellZ);
  }
}
