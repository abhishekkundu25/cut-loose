in vec2 vUv;
out vec4 outColor;
uniform vec4 uAura; // where the jelly is, how far its light reaches, and how strong that is
uniform vec3 uAuraColor;
// Nothing in it is an edge to be smoothed, or every star would get a cross.
void main() {
  vec2 p = (vUv * 2.0 - 1.0) * uHalf, off = (p - uAura.xy) / max(uAura.z, 1e-3);
  vec3 light = skyAt(p, 1.0) + uAuraColor * uAura.w * exp(-2.2 * dot(off, off));
  outColor = vec4(developed(light).rgb, 0.0);
}
