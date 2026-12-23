in vec2 vAt;
out vec4 outColor;
uniform vec3 uWake; // its colour, and how strong it is
void main() {
  float left = 1.0 - vAt.y, soft = 1.0 - vAt.x * vAt.x;
  // Nothing next to the jelly itself, which would lie under it.
  outColor = vec4(uWake * soft * soft * left * left * smoothstep(0.10, 0.34, vAt.y), 0.0);
}
