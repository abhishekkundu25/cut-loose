// The last pass: smooths edges, enlarges a picture of less than full size, lets bright things shine beyond themselves, and lays
// the hole over all of it. That is done here because this pass has every pixel of the screen, so one sees to a pixel where the
// rim is, and what goes over it is gone.
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uSource; // its alpha tells the jelly from the sky
uniform sampler2D uBloom;
uniform vec2 uHalf;
uniform vec2 uAt; // where the hole is
uniform int uTint; // which colour it has
uniform vec3 uFar; // the next hole: where it is, and how far it reaches
uniform int uFarTint;
uniform float uCalls; // 0 to 1: how strongly that shines, because one can get there now
uniform vec3 uComes; // how near that has come, 0 to 1, the light of the moment in which it is there, and in how many laps it comes
uniform float uPoint;
uniform float uFlare; // how much brighter than usual the rim is
uniform float uDanger; // 0 to 1: how near the end is
uniform float uWay; // which way all goes around the hole: 1 against the clock, -1 with it
uniform float uFlash; // 0 to 1: light that fills all but the hole
uniform float uGloom; // 0 to 1: how dark it is after the end
uniform vec4 uLap; // how far around the jelly is: at which angle a lap begins, how many radians it has come, how bright that is, and the light of a full one
uniform vec3 uLapColor;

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

// What the hole eats is wound up around the rim before it is gone. Its head runs ahead while the rest still comes down.
void wind(inout vec3 c, float out2, float turn) {
  for (int i = 0; i < MEALS; i++) {
    float age = uMeals[i].y, much = uMeals[i].z, lasts = mix(0.42, 0.85, much), feeds = 0.08 + 0.36 * much;
    if (age > lasts) continue;
    float head = 15.0 * age, reach = head - 4.5 * min(age, feeds) - 15.0 * max(age - feeds, 0.0), hot = age / lasts;
    // How far a place is behind the head, going around once or twice.
    float behind = uWay * (uMeals[i].w - turn) + head;
    behind -= 6.2831853 * floor(behind / 6.2831853);
    for (int k = 0; k < 2; k++, behind += 6.2831853) {
      if (behind > reach) break;
      float wide = (0.022 + 0.052 * sqrt(much)) * smoothstep(0.0, 1.1, behind) * smoothstep(0.0, 0.5, reach - behind) * (1.0 - 0.55 * hot) * smoothstep(1.0, 0.75, hot);
      float d = abs(out2 - 0.85 * wide - 0.028 * float(k)) / max(wide, 0.7 * uPoint), soft = min(0.9 * uPoint / max(wide, 0.7 * uPoint), 1.0);
      float cover = (1.0 - smoothstep(1.0 - soft, 1.0 + soft, d)) * min(wide / (0.7 * uPoint), 1.0), round2 = sqrt(max(1.0 - d * d, 0.0));
      vec3 own = encode(uMealColor[i]);
      c = mix(c, mix(own * (0.62 + 0.5 * round2), vec3(1.0, 0.96, 0.86), (0.25 + 0.65 * hot) * round2), cover);
      c += own * (0.42 * exp(-0.9 * max(d - 1.0, 0.0)) * (1.0 - cover) * smoothstep(0.0, 2.0 * uPoint, wide));
    }
  }
}

// The line of light around a hole, `x` pixels beyond its rim. Something always goes around in it, so that it is never a mere line.
vec3 rimAt(float x, float turn, int tint) {
  float alive = 1.0 + 0.16 * sin(3.0 * turn - 2.1 * uClock) + 0.10 * sin(7.0 * turn - 3.7 * uClock);
  vec3 warm = mix(SOME[tint], MUCH[tint], 0.35);
  return (vec3(1.0, 0.95, 0.84) * exp(-0.55 * x * x) + warm * (0.62 * exp(-0.36 * x) + 0.22 * exp(-0.09 * x))) * alive;
}

// The next hole, far away and so small, but the same in all that it does.
void farHole(inout vec3 c, vec2 p, float cover) {
  vec2 q = p - uFar.xy;
  float r = length(q), rim = uFar.z;
  if (rim <= 0.0 || r > max(8.0 * rim, 1.9) || cover <= 0.0) return;
  float out2 = (r - rim) / uPoint, edge = smoothstep(-0.7, 0.7, out2), x = max(out2, 0.0);
  vec4 disc = r < 7.6 * rim ? discAt(q * uRim / rim, uFarTint, false) : vec4(0.0);
  // Its light is thinner so far away, but for the moment in which it calls.
  vec3 seen = c * edge * (1.0 - disc.a) + developed(disc.rgb * (0.9 + 1.2 * uCalls)).rgb + edge * rimAt(1.6 * x, atan(q.y, q.x), uFarTint) * 0.8;
  float turn = atan(q.y, q.x) + 0.12 * uClock, rays = 0.55 + 0.45 * cos(6.0 * turn) * cos(3.0 * turn + 1.0);
  seen += edge * uCalls * vec3(1.0, 0.80, 0.42) * (0.75 * exp(-x * uPoint / (1.6 * rim)) + 0.55 * rays * exp(-x * uPoint / (3.6 * rim)));
  // One mark around it for each lap until it is near enough. Those that are done shine, and at the end they are one ring.
  const vec3 GOLD = vec3(1.0, 0.82, 0.44);
  float dial = 3.0 * rim + 0.24, place = fract(atan(q.x, q.y) / 6.2831853) * uComes.z, which = floor(place), at = (which + 0.5) / uComes.z * 6.2831853, done = clamp(uComes.x * uComes.z - which, 0.0, 1.0);
  float d = length(q - dial * vec2(sin(at), cos(at))) / uPoint, size = mix(0.65, 1.0, done) * clamp(0.036 / uPoint, 2.3, 5.0), off = (r - dial) / uPoint, isHere = step(1.0, uComes.x);
  seen += (1.0 - isHere) * mix(vec3(0.44, 0.52, 0.72), GOLD, done) * (exp(-pow(d / size, 4.0)) + 0.35 * done * exp(-0.17 * d * d / size));
  float wide = (r - dial * (1.0 + 1.5 * (1.0 - uComes.y))) / uPoint;
  seen += GOLD * (isHere * (0.34 + 0.5 * uCalls) * exp(-0.5 * off * off) + uComes.y * uComes.y * (exp(-0.10 * wide * wide) + 0.35 * exp(-0.006 * wide * wide)));
  c = mix(c, seen, cover);
}

// How much of a lap is done, as a thin ring in the hole, where it is in nobody's way.
vec3 lapAt(float r, float turn) {
  float off = (r - 0.86 * uRim) / uPoint, came = uWay * (turn - uLap.x), line = exp(-0.45 * off * off);
  came -= 6.2831853 * floor(came / 6.2831853);
  // Pixels along the ring to where it ends.
  float left = (uLap.y - came) * r / uPoint, done = smoothstep(-0.7, 0.7, left);
  vec3 lit = uLapColor * (line * (0.16 + 0.84 * done) + 0.55 * exp(-0.10 * off * off - 0.02 * left * left)) * uLap.z;
  return lit + uLap.w * uLapColor * (line + 0.5 * exp(-0.012 * off * off));
}

void main() {
  vec2 p0 = (vUv * 2.0 - 1.0) * uHalf, p = p0 - uAt;
  vec3 c = smoothEdge(vUv, 1.0 / vec2(textureSize(uSource, 0))), bloom = texture(uBloom, vUv).rgb * 0.16;
  float r = length(p), out2 = r - uRim, pixel = 2.0 * uHalf.y * dFdy(vUv.y), x = max(out2, 0.0) / uPoint, edge = smoothstep(-0.5, 0.5, out2 / pixel), isJelly = smoothstep(0.3, 0.6, lumaAt(vUv)) * edge;
  // Before the black there is only the near side of the disc.
  if (out2 < pixel) {
    vec4 disc = discAt(p, uTint, true);
    c = mix(developed(disc.rgb * uFlare).rgb, c, edge);
    bloom *= mix(disc.a, 1.0, edge);
  }
  // Near enough to adding light.
  c = sqrt(c * c + bloom);
  // At the last moment all closes in, but for the jelly.
  c = mix(c, vec3(1.0, 0.36, 0.22) * luminance(c) * (1.1 - 0.75 * smoothstep(0.35, 1.25, length(vUv * 2.0 - 1.0))), 0.85 * uDanger * (1.0 - isJelly));
  c *= 1.0 - 0.55 * uGloom;
  // One sees it also when all else has lost its colour.
  farHole(c, p0, edge * (1.0 - smoothstep(0.3, 0.6, lumaAt(vUv))));
  float turn = atan(p.y, p.x);
  c += edge * rimAt(x, turn, uTint) * uFlare;
  if (out2 < 0.0) c += (1.0 - edge) * lapAt(r, turn);
  if (out2 > -pixel && out2 < 0.5) wind(c, out2, turn);
  // The flash comes from the rim, and all that shines shines more.
  c += uFlash * edge * (0.8 * c + vec3(1.0, 0.93, 0.80) * 1.5 * exp(-1.1 * max(out2, 0.0) / uRim));
  outColor = vec4(c + grain(gl_FragCoord.xy), 1.0);
}
