// Dots along the way to the top of a throw. They are cool, since all that is warm here is the hole or the blade.
in vec2 vAt;
out vec4 outColor;
uniform float uWay; // how strongly it shows
uniform vec2 uWayLong; // pixels to its end, and how many of them are drawn so far
const float STEP = 9.0;
void main() {
  // Counted from the top, so that the dots stand still while the jelly eats them.
  float left = uWayLong.x - vAt.y, dot2 = (fract(left / STEP) - 0.5) * STEP, d = length(vec2(vAt.x, dot2)), head = vAt.y - uWayLong.y;
  if (head > 0.0) discard;
  float light = (1.0 - smoothstep(0.7, 1.7, d)) * (0.55 + 1.6 * exp(0.045 * head)) * smoothstep(8.0, 34.0, vAt.y);
  outColor = vec4(vec3(0.62, 0.84, 1.0) * light, 0.5 * light) * uWay;
}
