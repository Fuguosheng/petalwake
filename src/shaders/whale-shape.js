// All distances are metres in the whale's local frame. The nose points along +X.
// Rain and the visible water film use the same moving cross-sections.
export const WHALE_SURFACE_GLSL = /* glsl */`
float tailBeat(float x, float time) {
  return 3.0 * (1.0 - smoothstep(-32.0, -8.0, x)) * sin(0.88 * time + 0.045 * x);
}

// Half-width, half-height and centre height of an elliptical body section.
vec3 hullSection(float x, float time) {
  float axis = (x - 0.5) / 33.5;
  float cap = sqrt(max(0.0, 1.0 - axis * axis));
  float girth = smoothstep(-31.0, 2.0, x);
  float width = cap * mix(1.35, 8.15, girth);
  float height = cap * mix(1.80, 7.85, girth);
  float spine = 0.55 + 0.70 * sin(time * 0.48) + tailBeat(x, time);
  return vec3(width, height, spine);
}

float dorsalHeight(float x) {
  return 2.3 * smoothstep(-10.5, -8.8, x) * (1.0 - smoothstep(-8.8, -2.8, x));
}

// Fluke and pectoral sections run across Z. Return centre X, centre Y, chord radius and thickness.
vec4 finSection(float span, bool fluke, float time) {
  float tip = sqrt(max(0.0, 1.0 - span * span));
  if (fluke) {
    float x = -27.7 - 9.0 * span * span;
    float y = 0.55 + 0.70 * sin(time * 0.48) + tailBeat(x, time) + span * (2.4 + sin(0.88 * time));
    return vec4(x, y, (3.3 + 2.65 * sin(3.14159 * span)) * tip, 0.95 * tip);
  }
  float x = 9.6 - 14.0 * span;
  float y = -0.8 + 0.70 * sin(time * 0.48) - 6.8 * span + 0.85 * span * sin(time * 0.66);
  return vec4(x, y, (3.0 + 0.85 * sin(3.14159 * span)) * tip, 1.12 * tip);
}

float finTop(vec2 xz, bool fluke, float time) {
  float span = fluke ? abs(xz.y) / 14.6 : (abs(xz.y) - 4.5) / 12.1;
  if (span < 0.0 || span >= 1.0) return -1000.0;
  vec4 f = finSection(span, fluke, time);
  float along = (xz.x - f.x) / max(f.z, 0.0001);
  if (abs(along) > 1.0) return -1000.0;
  return f.y + (xz.x - f.x) * (fluke ? 0.16 : 0.20) + f.w * sqrt(max(0.0, 1.0 - along * along));
}

float whaleTop(vec2 xz, float time) {
  float top = -1000.0;
  if (xz.x > -33.0 && xz.x < 34.0) {
    vec3 h = hullSection(xz.x, time);
    float across = xz.y / max(h.x, 0.0001);
    if (abs(across) < 1.0) {
      float crown = sqrt(1.0 - across * across);
      top = h.z + h.y * crown + dorsalHeight(xz.x) * pow(crown, 12.0);
    }
  }
  if (xz.x < -23.0) top = max(top, finTop(xz, true, time));
  if (xz.x > -9.0 && xz.x < 14.0) top = max(top, finTop(xz, false, time));
  return top;
}`;
