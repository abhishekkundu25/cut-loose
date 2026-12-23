in vec2 vAt;
out vec4 outColor;
uniform vec3 uWake[3]; // the colours of the jelly
uniform float uGlow; // how strong it is
uniform float uTime;
void main() {
  // Each colour is a strand of its own, and all of them come together at the end, as in the tail of a comet.
  float old = vAt.y, left = 1.0 - old, x = vAt.x;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float off = x - (float(i) - 1.0) * 0.50 - 0.10 * sin(7.0 * old - 9.0 * uTime + 2.1 * float(i));
    sum += uWake[i] * exp(-9.0 * off * off);
  }
  float fine = 0.72 + 0.28 * sin(26.0 * x + 5.0 * sin(5.0 * old - 6.0 * uTime));
  // Nothing next to the jelly itself, which would lie under it.
  outColor = vec4(sum * fine * uGlow * left * left * smoothstep(1.0, 0.7, abs(x)) * smoothstep(0.08, 0.26, old), 0.0);
}
