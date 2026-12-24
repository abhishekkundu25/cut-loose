in vec2 vAt;
flat in vec2 vHalf;
flat in float vRing;
out vec4 outColor;
uniform float uTime;
uniform float uFrees; // 0 to 1: how strongly it shows
uniform float uWaits; // 0 to 1: how strongly one sees before that where it will be
uniform float uLimits; // 0 to 1: how strongly a red line shows instead, beyond which too little is left
void main() {
  float off = abs(vAt.x), side = abs(vAt.y), post = vHalf.y - vRing, ends = smoothstep(post - vRing + 1.0, post - vRing - 3.0, side), d = length(vec2(vAt.x, side - post));
  // Gold is only as wide as it is true. Where that is hardly anything it is one line.
  float in2 = smoothstep(vHalf.x + 0.6, vHalf.x - 0.6, off), thin = smoothstep(4.0, 2.0, vHalf.x), edge = exp(-pow((off - vHalf.x + 0.8) / 1.1, 2.0));
  // A light runs from where one begins to the other end.
  float run = fract(0.5 * vAt.y / vHalf.y + 1.9 * uTime), light = pow(1.0 - run, 5.0), gold = ends * (mix(edge + in2 * (0.34 + 0.5 * light), exp(-pow(vAt.x / 1.5, 2.0)) * (1.1 + 0.6 * light), thin) + 0.30 * exp(-0.012 * vAt.x * vAt.x));
  // At each end there is a ring beside the jelly, so one sees it next to a thumb. The full one is where the finger begins, and the jelly flies towards that.
  float ring = exp(-pow((d - vRing) / 1.25, 2.0)), beat = 0.5 + 0.5 * sin(16.0 * uTime), full = step(0.0, vAt.y) * smoothstep(0.64 * vRing, 0.51 * vRing, d);
  gold += 1.2 * ring + (0.75 + 0.35 * beat) * full + (step(0.0, vAt.y) * 0.45 + 0.15) * exp(-0.010 * d * d);
  float dots = smoothstep(0.24, 0.36, abs(fract(vAt.y / 8.0) - 0.5)), pale = ends * dots * exp(-pow(vAt.x / 1.0, 2.0)) + 0.75 * ring + 0.6 * full;
  // A dark hair along all of it, or it would be lost on the glowing gas.
  float dark = 0.55 * ends * exp(-pow((off - max(vHalf.x, 1.6) - 1.6) / 1.6, 2.0)) + 0.5 * exp(-pow((d - vRing - 2.4) / 1.6, 2.0));
  // On its far side the red line glows: not beyond this.
  float whole = smoothstep(vHalf.y + 1.0, vHalf.y - 4.0, side), bar = whole * exp(-pow(vAt.x / 1.25, 2.0)), beyond = whole * step(0.0, vAt.x) * exp(-0.20 * vAt.x), hair = whole * exp(-pow((off - 2.6) / 1.4, 2.0));
  vec3 color = vec3(1.0, 0.80, 0.30) * gold * uFrees + vec3(0.90, 0.94, 1.0) * 0.75 * pale * uWaits * (1.0 - uFrees) + (vec3(1.0, 0.34, 0.26) * 1.25 * bar + vec3(1.0, 0.08, 0.05) * 0.55 * beyond) * uLimits;
  outColor = vec4(color, max(max(min(0.7 * gold, 0.85) * uFrees, dark * max(uFrees, 0.7 * uWaits)), max(0.9 * bar, 0.45 * hair) * uLimits));
}
