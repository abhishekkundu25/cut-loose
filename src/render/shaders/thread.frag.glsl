in vec3 vAt;
out vec4 outColor;
uniform vec3 uThread; // its colour
uniform float uHot; // 0 to 1: how near the flash is
void main() {
  float d = abs(vAt.x), soft = 0.8 / max(vAt.z, 0.8), cover = 1.0 - smoothstep(1.0 - soft, 1.0 + soft, d), round2 = sqrt(max(1.0 - d * d, 0.0)), there = smoothstep(0.0, 1.0, vAt.y);
  float glow = exp(-1.9 * max(d - 0.7, 0.0)) * smoothstep(2.6, 1.4, d) * (1.0 - cover);
  vec3 body = mix(uThread, vec3(1.0, 0.95, 0.84), (0.25 + 0.75 * uHot) * round2), light = mix(uThread, vec3(1.0, 0.62, 0.28), uHot);
  outColor = there * vec4(body * cover + light * glow * (0.35 + 0.5 * uHot), cover);
}
