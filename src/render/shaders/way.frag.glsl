// Light flows along the way to the top of a throw, in the colour of the jelly, and a ring stands where it will be then.
in vec3 vAt;
out vec4 outColor;
uniform float uWay; // how strongly it shows
uniform vec2 uWayLong; // pixels to its end, and how many of them are drawn so far
uniform vec3 uWayColor;
uniform float uTime;
void main() {
  float x = abs(vAt.x), wide = vAt.z, left = uWayLong.x - vAt.y, head = uWayLong.y - vAt.y;
  if (head < 0.0) discard;
  float in2 = 1.0 - smoothstep(wide - 1.0, wide + 0.6, x), near = max(1.0 - x / (wide + 1.0), 0.0);
  // Lights that flow along it, and a breath of light as far to the side as the jelly will reach.
  float light = in2 * (0.055 + 0.18 * near * near + 0.36 * near * near * near * (0.5 + 0.5 * cos(6.2832 * (left + 60.0 * uTime) / 40.0)));
  // It begins beyond the jelly itself, and runs ahead when it is new.
  float comes = smoothstep(0.6 * wide, 2.2 * wide, vAt.y);
  light *= comes * (1.0 + 1.8 * exp(-0.020 * head)) * smoothstep(0.0, 0.7 * wide, head);
  // It ends in the round shape of the jelly.
  float cap = length(vec2(x, max(wide - left, 0.0)));
  light *= 1.0 - smoothstep(wide - 1.0, wide + 0.6, cap);
  light = max(light, comes * 0.70 * exp(-pow((length(vec2(x, wide - left)) - wide + 1.0) / 1.2, 2.0)) * smoothstep(2.2 * wide, 1.8 * wide, left));
  outColor = vec4(mix(uWayColor, vec3(0.86, 0.94, 1.0), 0.45) * light, 0.25 * light) * uWay;
}
