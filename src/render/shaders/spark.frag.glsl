in vec2 vAt;
in vec2 vPlace;
flat in vec3 vColor;
flat in vec2 vTime;
flat in int vKind;
out vec4 outColor;
uniform float uRim;
void main() {
  // Nothing is ever seen in the hole.
  if (dot(vPlace, vPlace) < uRim * uRim) discard;
  float d = length(vAt), t = vTime.x;
  if (vKind == 0) {
    // Closes from its ends to the middle.
    float open = 1.0 - smoothstep(0.0, 1.0, t), x = abs(vAt.x), lens = max(1.0 - x * x, 0.0) * open, y = abs(vAt.y);
    float core = smoothstep(0.13 * lens + 0.02, 0.04 * lens, y) * smoothstep(0.0, 0.2, lens), glow = exp(-y * 5.0 / max(lens, 0.05)) * lens * (1.0 - smoothstep(0.7, 1.0, y));
    outColor = vec4(mix(vColor, vec3(1.0, 0.98, 0.94), 0.8) * core + vColor * 0.7 * glow, 0.7 * core);
  } else if (vKind == 1) {
    float thick = mix(0.030, 0.006, t), ring = exp(-pow((d - 0.94) / thick, 2.0));
    outColor = vec4(vColor * ring * pow(1.0 - t, 1.6), 0.0);
  } else if (vKind == 2) {
    float light = exp(-9.0 * vAt.y * vAt.y) * (1.0 - vAt.x * vAt.x) * smoothstep(1.0, 0.4, abs(vAt.y));
    outColor = vec4(mix(vColor, vec3(1.0), 0.5 * light) * light * (1.0 - t * t), 0.0);
  } else {
    float soft = 1.0 - smoothstep(0.0, 1.0, d);
    outColor = vec4(vColor * soft * soft * smoothstep(0.0, 0.06, t) * pow(1.0 - t, 1.7), 0.0);
  }
}
