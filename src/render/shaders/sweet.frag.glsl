in vec2 vAt;
flat in vec3 vLight;
flat in int vWhat;
out vec4 outColor;
uniform sampler2D uPicture; // its alpha tells where there is jelly
uniform vec2 uScreen; // in pixels
void main() {
  // Gold, but a comet is of ice, and a white pearl shimmers.
  vec3 GOLD = vWhat == 1 ? vec3(0.36, 0.78, 1.0) : vWhat == 2 ? mix(vec3(1.0, 0.80, 0.90), vec3(0.76, 0.96, 0.94), 0.5 + 0.5 * sin(5.0 * vAt.x + 3.0 * vAt.y)) : vec3(1.0, 0.73, 0.24);
  vec3 PALE = vWhat == 0 ? vec3(1.0, 0.97, 0.86) : vec3(0.97, 1.0, 1.0), AMBER = vWhat == 1 ? vec3(0.06, 0.34, 0.78) : vWhat == 2 ? vec3(0.62, 0.56, 0.80) : vec3(0.80, 0.42, 0.06);
  float d = length(vAt), pixel = 1.0 / max(vLight.z, 1.0), size = max(vWhat == 2 ? 0.46 : 0.34, 4.2 * pixel), x = d / size;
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
