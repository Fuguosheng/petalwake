// Grass-specific GLSL. meadow.js supplies the shared placement, terrain, wind and lighting functions.
export const GRASS_VERTEX = /* glsl */`
uniform vec3 uCamPos;
uniform float uTime;
uniform vec2 uBlade;
uniform float uLeanK;
varying vec2 vLeafCoord;    // width across the ribbon, height from the root
varying vec2 vIrradiance;   // baked sun visibility, ambient occlusion
varying vec3 vPosition;
varying vec3 vLeafNormal;
varying vec3 vPigment;

void main() {
  vec4 seed;
  vec2 field = placeInstance(seed);
  vec2 uv = worldUV(field);
  vec3 root = vec3(field.x, terrainH(field), field.y);
  vec4 ground = textureLod(uSplatTex, uv, 0.0);
  float coverage = ground.a * (1.0 - smoothstep(0.08, 0.5, townMaskV(field).a));
  float growth = lodFade(distance(root, uCamPos)) * smoothstep(0.0, 0.18, coverage - seed.z);
  if (growth <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  float bearing = seed.x * 6.2831853;
  vec3 restSide = vec3(cos(bearing), 0.0, sin(bearing));
  vec2 restFacing = vec2(-restSide.z, restSide.x);
  float gust = windGust(field, uTime);
  vec4 wake = wakeAt(field);
  float tremor = sin(11.0 * uTime + seed.y * 6.2831853);
  vec2 load = restFacing * (0.10 + 0.20 * seed.y);
  load += uWind.xy * uWind.z * uLeanK * (0.14 + 1.35 * gust);
  load += 1.6 * wake.xy + restFacing * tremor * clamp(wake.z, 0.0, 1.0) * 0.40;

  // Constant-curvature centreline. Integrating its unit tangent keeps blade length fixed.
  float strength = length(load);
  vec3 forward = vec3(load.x, 0.0, load.y) / max(strength, 0.00001);
  float bend = 2.15 * strength / (0.90 + strength);
  float t = position.y;
  float angle = t * bend;
  float sine = sin(angle), cosine = cos(angle);
  float halfSine = sin(0.5 * angle);
  float advance = 2.0 * halfSine * halfSine / max(bend, 0.00001);
  float rise = bend > 0.00001 ? sine / bend : t;
  float bladeLength = uBlade.y * mix(0.72, 1.28, seed.w) * mix(0.88, 1.12, ground.b) * growth;
  vec3 up = vec3(0.0, 1.0, 0.0);
  vec3 centre = root + bladeLength * (forward * advance + up * rise);
  vec3 tangent = forward * sine + up * cosine;

  // Rotate the blade's rest width in the same plane as the tangent, so the ribbon keeps its width.
  vec3 side = restSide + dot(restSide, forward) * ((cosine - 1.0) * forward - sine * up);
  float width = uBlade.x * mix(0.76, 1.24, seed.y) * (1.0 - t * t) * growth;
  vPosition = centre + position.x * width * side;
  vLeafNormal = normalize(cross(side, tangent) + 0.32 * position.x * side);
  vLeafCoord = position.xy;

  vec4 lighting = textureLod(uLightTex, uv, 0.0);
  vIrradiance = vec2(lighting.r * townShadowV(root + up * 0.3), lighting.g);
  vPigment = meadowTint(field, ground.b) * mix(0.88, 1.12, seed.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPosition, 1.0);
}`;

export const GRASS_FRAGMENT = /* glsl */`
uniform float uTime;
uniform float uRoot;    // near shells resolve individual roots and veins
varying vec2 vLeafCoord;
varying vec2 vIrradiance;
varying vec3 vPosition;
varying vec3 vLeafNormal;
varying vec3 vPigment;

void main() {
  float t = clamp(vLeafCoord.y, 0.0, 1.0);
  float canopy = smoothstep(0.03, 0.90, t);
  vec3 pigment = vPigment * mix(mix(1.0, 0.51, uRoot), 1.36, canopy);

  // Fade the bright midrib when a pixel covers most of the blade.
  float footprint = fwidth(vLeafCoord.x);
  float midrib = 1.0 - smoothstep(0.02, 0.14 + footprint, abs(vLeafCoord.x));
  midrib *= (1.0 - smoothstep(0.16, 0.85, footprint)) * uRoot;
  pigment *= 1.0 + 0.26 * midrib * canopy;

  vec3 normal = normalize(vLeafNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  float incident = dot(normal, uSunDir);
  float visibility = vIrradiance.x * cloudShadow(vPosition.xz, uTime) * riderShadow(vPosition);
  vec3 reflected = pigment * (0.18 + 0.82 * max(incident, 0.0));
  vec3 transmitted = pigment * vec3(0.65, 0.88, 0.32) * max(-incident, 0.0) * (0.25 + 0.75 * canopy);
  vec3 skyLight = mix(uAmbGround, uAmbSky, 0.5 + 0.5 * normal.y);
  float ambientAccess = vIrradiance.y * mix(1.0 - 0.56 * uRoot, 1.0, canopy);
  vec3 radiance = (reflected + transmitted) * uSunColor * visibility + pigment * skyLight * ambientAccess;
  gl_FragColor = vec4(applyAtmosphere(radiance, vPosition), 1.0);
}`;
