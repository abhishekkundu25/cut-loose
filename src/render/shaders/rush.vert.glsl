// Stars that rush by on the way from one hole to the next. All come from the place to which one flies.
precision highp float;
precision highp int;
in vec3 aLane; // on which side it passes, how far away, and how far it has come at the beginning, from 0 to 1
uniform vec2 uHalf;
uniform float uPoint;
uniform vec4 uRush; // where they come from, how far one has come, and how fast
out vec2 vAt;
flat out float vLight;
void main() {
  float came = fract(aLane.z + uRush.z), ahead = max(1.0 - came, 0.03), before = ahead + 0.16 * uRush.w;
  // The nearer it is the faster it goes aside.
  float now = 0.22 * aLane.y / ahead, was = 0.22 * aLane.y / before, wide = uPoint * clamp(0.35 / ahead, 0.6, 2.6);
  vec2 corner = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1), along = vec2(cos(aLane.x), sin(aLane.x)), side = vec2(-along.y, along.x);
  vAt = vec2(corner.x, corner.y * 2.0 - 1.0);
  vLight = min(1.6 * uRush.w, 1.0) * smoothstep(1.0, 0.7, ahead);
  gl_Position = vec4((uRush.xy + along * mix(was - wide, now + wide, corner.x) + side * vAt.y * 2.0 * wide) / uHalf, 0.0, 1.0);
}
