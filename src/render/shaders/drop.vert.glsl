// A drop or a spark on its way around the hole, see picture/drops.ts.
precision highp float;
precision highp int;
in vec4 aWay; // where it is, and how fast
in vec4 aKind; // how large, which part of its life is left, what it is, how long that life is
in vec3 aColor;
uniform vec2 uHalf;
uniform float uPoint;
uniform float uStreak; // how far all is drawn out along its way: 1 when time goes as usual, and next to nothing while it stands still
out vec2 vAt;
flat out vec3 vColor;
flat out vec4 vKind; // what it is, how much of it there is still, where the hole is
void main() {
  float scale = domeAt(aWay.xy), fast = length(aWay.zw), isSpark = step(0.5, aKind.z);
  vec2 corner = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1) * 2.0 - 1.0, along = fast > 1e-3 ? aWay.zw / fast : vec2(1.0, 0.0), aside = vec2(-along.y, along.x);
  // It comes at once and shrinks at the end of its life.
  float there = smoothstep(0.0, 0.35, aKind.y), wide = max(aKind.x * scale * mix(there, 1.0, isSpark), 0.75 * uPoint), quick = fast * uStreak;
  float beyond = mix(1.55, 2.2, isSpark), reach = mix(wide * (1.0 + min(0.07 * quick, 1.6)), wide + 0.022 * quick * scale, isSpark);
  vAt = corner * beyond * vec2(reach / wide, 1.0);
  vColor = aColor;
  vec2 hole = -aWay.xy / max(length(aWay.xy), 1e-3);
  vKind = vec4(reach / wide, there, dot(hole, along), dot(hole, aside));
  if (isSpark > 0.5) vKind.x = -vKind.x;
  gl_Position = vec4((aWay.xy * scale + (along * corner.x * reach + aside * corner.y * wide) * beyond) / uHalf, 0.0, 1.0);
}
