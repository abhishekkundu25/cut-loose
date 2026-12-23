in vec2 vAt; // in widths, with its long side along x
flat in vec3 vColor;
flat in vec4 vKind;
out vec4 outColor;
void main() {
  float reach = abs(vKind.x), x = max(abs(vAt.x) - reach + 1.0, 0.0), d = length(vec2(x, vAt.y));
  if (vKind.x < 0.0) {
    // A spark is only light, brightest at its head.
    float head = smoothstep(-reach, reach, vAt.x), light = exp(-2.6 * vAt.y * vAt.y) * smoothstep(1.8, 0.4, d) * head * head;
    outColor = vec4(mix(vColor, vec3(1.0, 0.97, 0.90), 0.65 * light) * light * vKind.y, 0.0);
    return;
  }
  // A bead of jelly: dark at its edge, with the light of the disc on one side and a spark of a window on the other.
  float cover = 1.0 - smoothstep(0.86, 1.0, d), lit = 0.5 + 0.5 * dot(normalize(vAt + 1e-4), vKind.zw) * min(d, 1.0);
  vec3 body = vColor * (0.42 + 0.35 * (1.0 - d * d) + 0.75 * lit * lit) + vec3(1.0, 0.75, 0.42) * 0.35 * pow(lit, 6.0) * smoothstep(0.3, 0.9, d);
  body += 0.85 * (1.0 - smoothstep(0.10, 0.30, length(vec2(x * sign(vAt.x), vAt.y) - vec2(-0.30, 0.36))));
  float glow = exp(-3.2 * max(d - 0.8, 0.0)) * smoothstep(1.55, 1.0, d) * (1.0 - cover);
  outColor = vec4(body * cover + vColor * 0.30 * glow, cover) * vKind.y;
}
