// Where a cut sets the jelly free: a band across it, between the least and the most that may be given up.
precision highp float;
precision highp int;
uniform vec4 uZone; // the middle of the band on the side of the hole, and on the other side
uniform float uZoneWide; // metres to each side of the jelly
uniform vec2 uHalf;
uniform float uPoint;
out vec3 vAt; // pixels from the first side, from the other one, and from -1 to 1 across
const float MORE = 5.0;
void main() {
  vec2 way = uZone.zw - uZone.xy;
  float deep = max(length(way), 1e-4);
  vec2 along = way / deep, corner = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1);
  float at = mix(-MORE, deep / uPoint + MORE, corner.x), aside = corner.y * 2.0 - 1.0;
  vAt = vec3(at, deep / uPoint - at, aside);
  gl_Position = vec4((uZone.xy + along * at * uPoint + vec2(-along.y, along.x) * aside * uZoneWide) / uHalf, 0.0, 1.0);
}
