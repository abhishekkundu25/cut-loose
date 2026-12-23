// Bright where the blade has been, and beyond that a dotted line that says where it will come out. It shows on both sides of a
// thumb, and on bright as on dark, because it has a dark hair on each side.
in vec2 vAt;
flat in float vLong;
out vec4 outColor;
uniform float uPoint;
uniform float uReached; // which part of the way the finger has made
uniform float uAimed;
uniform float uWarns; // 0 to 1: this cut would be the end
uniform float uGolden; // 1 when this cut would set the jelly free, and up to 2 for a moment when it begins to
void main() {
  // It snaps into gold, and is thicker then, so that one sees it beside a thumb.
  float gold = min(uGolden, 1.0), d = abs(vAt.y) / (1.0 + 0.55 * uGolden), along = vAt.x, tip = uReached * vLong;
  float core = 1.0 - smoothstep(0.35, 1.15, d), shade = exp(-pow((d - 1.9) * 0.9, 2.0));
  float out2 = max(-along, along - vLong), ends = 1.0 - smoothstep(0.08, 0.78, max(out2, 0.0));
  float dots = smoothstep(0.30, 0.42, abs(fract(along / (9.0 * uPoint)) - 0.5) + 0.16);
  // A warning is all of the line at once, since nobody has time for more than a glance.
  float made = max(smoothstep(tip + 0.02, tip - 0.02, along) * step(0.0, along), max(uWarns, gold));
  float line = mix(0.70 * dots * (along < 0.0 || along > vLong ? 0.80 : 1.0), 1.0, made) * ends;
  float glow = exp(-0.10 * d * d) * made * ends;
  vec3 light = mix(mix(vec3(1.0, 0.93, 0.80), vec3(1.0, 0.16, 0.10), uWarns), vec3(1.0, 0.86, 0.42) * max(uGolden, 1.0), gold) * core * line + mix(mix(vec3(1.0, 0.60, 0.22) * 0.26, vec3(1.0, 0.06, 0.04) * 1.1, uWarns), vec3(1.0, 0.70, 0.18) * 1.3 * max(uGolden, 1.0), gold) * glow;
  outColor = vec4(light, max(0.85 * core * line, 0.42 * shade * line)) * uAimed * smoothstep(9.0, 6.0, d);
}
