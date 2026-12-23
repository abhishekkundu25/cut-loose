precision highp float;
precision highp int;
in vec4 aWay; // where from, and which way
in vec4 aTime; // when, how long, how large, what
in vec4 aColor; // and how fast the hole draws it in
uniform vec2 uHalf;
uniform float uTime;
out vec2 vAt;
out vec2 vPlace; // metres from the hole
flat out vec3 vColor;
flat out vec2 vTime; // how far through its life, and for a line how long it is, in widths
flat out int vKind;
void main() {
  float gone = uTime - aTime.x, t = gone / aTime.y;
  vKind = int(aTime.w + 0.5);
  if (!(t >= 0.0 && t < 1.0)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec2 corner = vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1) * 2.0 - 1.0, at = aWay.xy, along = vec2(1.0, 0.0), size = vec2(aTime.z);
  vTime = vec2(t, 1.0);
  if (vKind == 0) {
    float way = length(aWay.zw);
    along = aWay.zw / max(way, 1e-3);
    at += 0.5 * aWay.zw;
    size = vec2(0.5 * way + aTime.z, aTime.z);
    vTime.y = size.x / size.y;
  } else if (vKind == 1) size = vec2(mix(aWay.z, aTime.z, 1.0 - pow(1.0 - t, 3.0)));
  else if (vKind == 2) {
    vec2 fall = -aColor.w * normalize(aWay.xy + 1e-4);
    at += aWay.zw * (1.0 - exp(-4.0 * gone)) / 4.0 + 0.5 * fall * gone * gone;
    vec2 speed = aWay.zw * exp(-4.0 * gone) + fall * gone;
    along = speed / max(length(speed), 1e-3);
    size = vec2(aTime.z + 0.022 * length(speed), aTime.z);
  } else size *= 0.75 + 0.25 * (1.0 - pow(1.0 - t, 3.0));
  vAt = corner;
  vColor = aColor.rgb;
  vPlace = at + along * corner.x * size.x + vec2(-along.y, along.x) * corner.y * size.y;
  gl_Position = vec4(vPlace / uHalf, 0.0, 1.0);
}
