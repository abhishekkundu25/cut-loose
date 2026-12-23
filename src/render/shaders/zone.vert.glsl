// Where a cut sets the jelly free: a gate that one swipes through from one end to the other. Its band lies between the least and the
// most that may be given up.
precision highp float;
precision highp int;
uniform vec4 uZone; // the middle of the band on the side of the hole, and on the other side
uniform float uZoneWide; // metres to each end
uniform float uZoneWay; // 1 when one begins at the end that lies against the clock, -1 at the other one
uniform vec2 uHalf;
uniform float uPoint;
out vec2 vAt; // pixels from the middle of the band, across it and along it to where one begins
flat out vec2 vHalf; // and half of how wide and how long it is
flat out float vRing; // how large the ring at each end is
const float MORE = 24.0;
void main() {
  vec2 way = uZone.zw - uZone.xy;
  float deep = length(way);
  vec2 out2 = deep > 1e-5 ? way / deep : normalize(uZone.xy), along = uZoneWay * vec2(-out2.y, out2.x);
  vHalf = vec2(0.5 * deep, uZoneWide) / uPoint;
  vRing = clamp(0.16 / uPoint, 9.0, 14.0);
  vAt = (vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1) * 2.0 - 1.0) * (vHalf + MORE);
  gl_Position = vec4((0.5 * (uZone.xy + uZone.zw) + (out2 * vAt.x + along * vAt.y) * uPoint) / uHalf, 0.0, 1.0);
}
