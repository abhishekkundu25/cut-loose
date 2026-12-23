// What shines on the jelly.
uniform samplerCube uRoom;
uniform vec3 uToKey;
uniform vec3 uGlowAt[LAMPS]; // small lights: the tip of the blade and the last cut
uniform vec3 uGlow[LAMPS];

const vec3 KEY = vec3(4.4, 4.3, 4.2);

vec3 mirrored(vec3 dir, float lod) { return textureLod(uRoom, dir, lod).rgb; }

vec3 glowsAt(vec3 p) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < LAMPS; i++) {
    vec3 to = (uGlowAt[i] - p) / uSize;
    sum += uGlow[i] / (dot(to, to) + 0.22);
  }
  return sum;
}
