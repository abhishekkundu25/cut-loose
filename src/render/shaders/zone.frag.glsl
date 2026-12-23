in vec3 vAt;
out vec4 outColor;
uniform float uTime;
uniform float uFrees; // 0 to 1: how strongly it shows
void main() {
  float in2 = smoothstep(-0.8, 0.8, vAt.x) * smoothstep(-0.8, 0.8, vAt.y), side = abs(vAt.z), ends = smoothstep(1.0, 0.62, side);
  float lines = exp(-pow(vAt.x / 1.3, 2.0)) + exp(-pow(vAt.y / 1.3, 2.0)), flow = 0.5 + 0.5 * cos(9.0 * vAt.z - 14.0 * uTime);
  float light = ends * (0.95 * lines + in2 * (0.24 + 0.20 * flow)), dark = ends * 0.30 * (exp(-pow(vAt.x / 3.0, 2.0)) + exp(-pow(vAt.y / 3.0, 2.0)));
  outColor = vec4(vec3(1.0, 0.80, 0.30) * light, max(0.55 * lines * ends, dark)) * uFrees;
}
