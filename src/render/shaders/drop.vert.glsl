// A drop or a spark on its way around the hole, see picture/drops.ts.
precision highp float;
precision highp int;
in vec4 aWay; // where it is, and how fast
in vec4 aKind; // how large, which part of its life is left, what it is, how long that life is
in vec4 aColor; // and from 0 to 1 how much it belongs to the jelly
uniform vec2 uHalf;
uniform float uPoint;
uniform float uStreak; // how far all is drawn out along its way: 1 when time goes as usual, and next to nothing while it stands still
uniform vec2 uFlies; // how fast the jelly is
uniform vec3 uHole; // where the hole is in the picture, and how large compared to usual
out vec2 vAt;
flat out vec3 vColor;
flat out vec4 vKind; // how long it is in widths, less than 0 for a spark, how much of it there is still, and where the hole is
void main() {
  // The eye goes along with the jelly, so what has just come out of it is drawn out along its way from there.
  vec2 way = aWay.zw - aColor.a * uFlies;
  float scale = domeAt(aWay.xy) * uHole.z, fast = length(way), quick = fast * uStreak;
  bool isSpark = aKind.z > 0.5;
  vec2 corner = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1) * 2.0 - 1.0, along = fast > 1e-3 ? way / fast : vec2(1.0, 0.0), aside = vec2(-along.y, along.x);
  // It is there at once, and gets smaller at the end of its life.
  float there = smoothstep(0.0, 0.35, aKind.y), wide = max(aKind.x * scale * (isSpark ? 1.0 : there), 0.75 * uPoint);
  float beyond = isSpark ? 2.2 : 1.6, reach = isSpark ? wide + 0.026 * quick * scale : wide * (1.0 + min(0.16 * quick, 0.9));
  vAt = corner * beyond * vec2(reach / wide, 1.0);
  vColor = aColor.rgb;
  vec2 hole = -aWay.xy / max(length(aWay.xy), 1e-3);
  vKind = vec4(isSpark ? -reach / wide : reach / wide, there, dot(hole, along), dot(hole, aside));
  gl_Position = vec4((uHole.xy + aWay.xy * scale + (along * corner.x * reach + aside * corner.y * wide) * beyond) / uHalf, 0.0, 1.0);
}
