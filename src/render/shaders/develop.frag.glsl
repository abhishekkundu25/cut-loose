// The last pass: smooths edges, enlarges a picture of less than full size, lets bright things shine beyond themselves, and lays
// the hole over all of it. That is done here because this pass has every pixel of the screen, so one sees to a pixel where the
// rim is, and what goes over it is gone.
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSource; // its alpha tells the jelly from the sky
uniform sampler2D uBloom;
uniform vec2 uHalf;
uniform float uPoint;
uniform float uRim;
uniform float uFlare; // how much brighter than usual the rim is
uniform float uGloom; // 0 to 1: the end of a run
uniform float uClock;

float lumaAt(vec2 uv) { return textureLod(uSource, uv, 0.0).a; }

vec3 smoothEdge(vec2 uv, vec2 t) {
  vec4 m = textureLod(uSource, uv, 0.0);
  float nw = lumaAt(uv + vec2(-0.5, 0.5) * t), ne = lumaAt(uv + 0.5 * t), sw = lumaAt(uv - 0.5 * t), se = lumaAt(uv + vec2(0.5, -0.5) * t);
  float low = min(m.a, min(min(nw, ne), min(sw, se))), high = max(m.a, max(max(nw, ne), max(sw, se)));
  if (high - low < max(0.02, high * 0.06)) return m.rgb;
  vec2 along = vec2(-(nw + ne - sw - se), nw + sw - ne - se);
  float least = 1.0 / (min(abs(along.x), abs(along.y)) + max((nw + ne + sw + se) * 0.03, 0.008));
  along = clamp(along * least, -6.0, 6.0) * t;
  vec3 a = 0.5 * (textureLod(uSource, uv - along / 6.0, 0.0).rgb + textureLod(uSource, uv + along / 6.0, 0.0).rgb);
  vec4 b1 = textureLod(uSource, uv - along * 0.5, 0.0), b2 = textureLod(uSource, uv + along * 0.5, 0.0);
  vec3 b = 0.5 * a + 0.25 * (b1.rgb + b2.rgb);
  float l = luminance(b);
  return l < low || l > high ? a : b;
}

void main() {
  vec3 c = smoothEdge(vUv, 1.0 / vec2(textureSize(uSource, 0)));
  // Near enough to adding light.
  c = sqrt(c * c + texture(uBloom, vUv).rgb * 0.16);
  c *= 1.0 - 0.55 * uGloom;
  vec2 p = (vUv * 2.0 - 1.0) * uHalf;
  float r = length(p), out2 = r - uRim, pixel = 2.0 * uHalf.y * dFdy(vUv.y), x = max(out2, 0.0) / uPoint;
  // Something always goes around in the rim, so that it is never a mere line.
  float turn = atan(p.y, p.x), alive = 1.0 + 0.16 * sin(3.0 * turn - 2.1 * uClock) + 0.10 * sin(7.0 * turn - 3.7 * uClock);
  vec3 rim = vec3(1.0, 0.95, 0.84) * exp(-0.55 * x * x) + vec3(1.0, 0.56, 0.18) * 0.62 * exp(-0.36 * x) + vec3(0.9, 0.26, 0.06) * 0.22 * exp(-0.09 * x);
  c += rim * alive * uFlare;
  outColor = vec4(c * smoothstep(-0.5, 0.5, out2 / pixel) + grain(gl_FragCoord.xy), 1.0);
}
