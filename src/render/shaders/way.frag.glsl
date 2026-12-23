// Dots along the way to the top of a throw. They are cool, since all that is warm here is the hole or the blade.
in vec2 vAt;
out vec4 outColor;
uniform float uWay; // how strongly it shows
uniform vec2 uWayLong; // pixels to its end, and how many of them are drawn so far
const float STEP = 11.0;
void main() {
  // Counted from the top, so that the dots stand still while the jelly eats them.
  float left = uWayLong.x - vAt.y, dot2 = (fract(left / STEP) - 0.5) * STEP, head = uWayLong.y - vAt.y, d = length(vec2(vAt.x, dot2));
  if (head < 0.0) discard;
  // The last one is larger: so high it goes.
  float size = mix(1.5, 2.9, smoothstep(1.2 * STEP, 0.8 * STEP, left)), light = (1.0 - smoothstep(size - 0.6, size + 0.5, d)) * (0.72 + 1.3 * exp(-0.045 * head)) * smoothstep(10.0, 40.0, vAt.y);
  outColor = vec4(vec3(0.66, 0.86, 1.0) * light, 0.6 * light) * uWay;
}
