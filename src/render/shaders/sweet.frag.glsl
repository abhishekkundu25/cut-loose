in vec2 vAt;
flat in vec3 vLight;
out vec4 outColor;
uniform sampler2D uPicture; // its alpha tells where there is jelly
uniform vec2 uScreen; // in pixels
void main() {
  const vec3 GOLD = vec3(1.0, 0.73, 0.24), PALE = vec3(1.0, 0.97, 0.86), AMBER = vec3(0.80, 0.42, 0.06);
  float d = length(vAt), pixel = 1.0 / max(vLight.z, 1.0), size = max(0.34, 4.2 * pixel), x = d / size;
  // As far as it can be touched there is a breath of light, and around it a dark hair, or it would be lost on the disc.
  vec4 sum = vec4(GOLD * 0.85 * exp(-2.8 * d) * smoothstep(1.45, 0.5, d), 0.0);
  sum = mix(sum, vec4(0.05, 0.02, 0.0, 1.0), 0.62 * exp(-pow((d - size - pixel) / (1.3 * pixel + 0.02), 2.0)));
  // A pearl of sugar with a light in it, and round also when it is out of reach.
  vec2 on = vAt / size;
  float lit = smoothstep(1.0, 0.0, length(on - vec2(-0.22, 0.26))), low = smoothstep(0.15, 1.05, length(on - vec2(-0.30, 0.36)) * 0.72);
  sum = mix(sum, vec4(mix(mix(GOLD, AMBER, low), PALE, lit * (0.45 + 0.55 * smoothstep(0.55, 1.0, vLight.x))), 1.0), 1.0 - smoothstep(size - pixel, size + pixel, d));
  // Now and then it sparkles.
  vec2 a = abs(vAt) / (size * vec2(1.0));
  float thin = 0.10 + 1.2 * pixel / size;
  sum.rgb += PALE * vLight.y * (exp(-a.x * 0.85 - pow(a.y / thin, 2.0)) + exp(-a.y * 0.85 - pow(a.x / thin, 2.0)));
  // It is behind a jelly that flies before it.
  float isFree = 1.0 - smoothstep(0.3, 0.6, texelFetch(uPicture, ivec2(gl_FragCoord.xy * vec2(textureSize(uPicture, 0)) / uScreen), 0).a);
  outColor = sum * vLight.x * isFree;
}
