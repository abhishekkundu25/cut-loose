in vec2 vAt; // in widths, with its long side along x and its head in front
flat in vec3 vColor;
flat in vec4 vKind;
out vec4 outColor;
void main() {
  float reach = abs(vKind.x);
  if (vKind.x < 0.0) {
    // A spark is only light, brightest at its head.
    float d = length(vec2(max(abs(vAt.x) - reach + 1.0, 0.0), vAt.y)), head = smoothstep(-reach, reach, vAt.x), light = exp(-2.6 * vAt.y * vAt.y) * smoothstep(1.8, 0.4, d) * head * head;
    outColor = vec4(mix(vColor, vec3(1.0, 0.97, 0.90), 0.65 * light) * light * vKind.y, 0.0);
    return;
  }
  // A drop of jelly: a round head and a pointed tail. Clear, so the light of the disc gathers on the side away from it.
  float back = clamp((reach - 1.0 - vAt.x) / (2.0 * reach - 1.0), 0.0, 1.0), wide = vAt.x > reach - 1.0 ? 1.0 : 1.0 - 0.85 * back * back;
  vec2 q = vec2(vAt.x > reach - 1.0 ? vAt.x - reach + 1.0 : (vAt.x - reach + 1.0) / (2.0 * reach - 1.0), vAt.y / max(wide, 0.15));
  float d = length(q), soft = clamp(1.6 * fwidth(d), 0.02, 0.6), cover = 1.0 - smoothstep(1.0 - soft, 1.0, d), away = 0.5 - 0.5 * dot(q, vKind.zw);
  vec3 body = vColor * (mix(0.34, 0.66, smoothstep(0.5, 0.95, min(vColor.r, min(vColor.g, vColor.b)))) + 0.95 * smoothstep(0.35, 0.95, away) * smoothstep(1.05, 0.55, d) + 0.30 * smoothstep(0.55, 0.95, d));
  body += 0.9 * (1.0 - smoothstep(0.08, 0.26, length(q - vec2(0.18, 0.38))));
  float glow = exp(-3.4 * max(d - 0.8, 0.0)) * smoothstep(1.6, 1.0, d) * (1.0 - cover);
  outColor = vec4(body * cover + vColor * 0.28 * glow, 0.86 * cover) * vKind.y;
}
