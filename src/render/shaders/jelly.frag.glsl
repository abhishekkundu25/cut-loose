// Shades the jelly over the sky. A ray goes in through the front face, is bent, finds the back face in a few steps and goes
// out into the sky and the lights around. Lengths in it are counted in `uSize`, so that a jelly looks the same however many
// metres wide it is.
in vec2 vUv;
out vec4 outColor;
uniform vec3 uFire; // the light of the disc

uniform sampler2D uFront;
uniform sampler2D uFrontRest;
uniform sampler2D uBack;
uniform sampler2D uBackRest;
uniform mat4 uViewProjection;
uniform vec3 uEye;
uniform vec3 uRayX;
uniform vec3 uRayY;
uniform float uFocusZ;
uniform vec4 uWounds[2]; // the last cut in the two parts that it has made: at rest, how far a place is from it
uniform vec2 uParts; // which bodies they are
uniform vec4 uSnap; // the light in the wound, which has the colour of the jelly, and how far it has run from there

const float NOTHING = 50.0;

vec2 project(vec3 p) {
  vec4 clip = uViewProjection * vec4(p, 1.0);
  return clip.xy / clip.w;
}

struct Hit {
  vec3 point;
  vec3 normal;
  vec3 rest;
  float way;
};

// Goes along a ray to the back face by comparing depths where it seems to end, which then says better where that is.
Hit traceInside(vec3 origin, vec3 dir, float straight, float reach) {
  vec4 a = uViewProjection * vec4(origin, 1.0), b = uViewProjection * vec4(dir, 0.0);
  float low = 0.0, high = reach, t = min(straight, reach);
  vec3 normal = dir;
  vec2 uv = vec2(0.0);
  for (int i = 0; i < 5; i++) {
    vec4 at = a + b * t;
    uv = at.xy / at.w * 0.5 + 0.5;
    vec4 found = textureLod(uBack, uv, 0.0);
    if (found.w < -NOTHING) {
      high = t;
      t = 0.5 * (low + high);
      continue;
    }
    normal = unpacked(found.xy);
    float gap = found.w + uFocusZ - at.w;
    if (abs(gap) < 0.002) break;
    if (gap > 0.0) low = t; else high = t;
    float next = t + gap / max(b.w, 0.3);
    t = next > low && next < high ? next : 0.5 * (low + high);
  }
  if (dot(normal, dir) < 0.02) normal = normalize(normal + (0.02 - dot(normal, dir)) * dir);
  return Hit(origin + dir * t, normal, textureLod(uBackRest, uv, 0.0).xyz, max(t, 1e-3));
}

// What is seen through the jelly: the sky there, and the lights around.
vec3 behindIt(vec3 at, vec3 dir, float blur) { return skyAt(project(at + dir * 0.8 * uSize) * uHalf, 0.5) + mirrored(dir, blur * 1.4 + 1.0); }

void main() {
  ivec2 texel = ivec2(gl_FragCoord.xy);
  vec4 front = texelFetch(uFront, texel, 0);
  if (front.w > NOTHING) discard;
  vec3 normal = unpacked(front.xy);
  // How much the surface turns from here to the next pixels.
  float turn = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 next = texelFetch(uFront, texel + ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0), 0);
    if (next.w < NOTHING) turn = max(turn, 2.0 * distance(unpacked(next.xy), normal));
  }
  vec4 rest = texelFetch(uFrontRest, texel, 0);
  int code = int(rest.w + 0.5), kind = code & 3, medium = (code >> 2) & 15;
  vec3 ray = vec3(0.0, 0.0, -1.0) + uRayX * (vUv.x * 2.0 - 1.0) + uRayY * (vUv.y * 2.0 - 1.0);
  float stretch = length(ray), eyeDistance = stretch * (front.w + uFocusZ), straight = max(texelFetch(uBack, texel, 0).w - front.w, 0.0) * stretch;
  vec3 view = ray / stretch, point = uEye + view * eyeDistance;
  if (dot(normal, view) > -0.06) normal = normalize(normal - (dot(normal, view) + 0.06) * view);

  // At its edge a pixel sees many directions at once, and only some of them mirror all light. Or the edge would be a hair that flickers.
  float shine = fresnel(max(-dot(normal, view), 0.4 * turn), IOR);
  vec3 reflection = min(mirrored(reflect(view, normal), max(kind == 1 ? 0.0 : 0.6, log2(max(turn, 1e-5) * 420.0))), vec3(16.0));
  // A flat face would show the window as a white sheet, so there it only adds a sheen.
  if (kind == 1) reflection *= min(1.0, 0.16 / (shine * luminance(reflection) + 1e-3));

  vec3 inward = refract(view, normal, 1.0 / IOR);
  Hit hit = traceInside(point, inward, straight, min(straight * 1.8 + 0.5 * uSize, 3.6 * uSize));
  float len = hit.way / uSize, pixel = 2.0 * length(uRayY) * eyeDistance / float(textureSize(uFront, 0).y) * distance(rest.xyz, hit.rest) / hit.way;
  float fine = clamp(log2(pixel * float(textureSize(uSlices, 0).x) / (float(COLUMNS) * WIDE)) - 0.3, 0.0, 4.0);
  Dye dyes[3];
  vec3 absorb = vec3(0.0), scatter = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float before = i == 0 ? 0.0 : ENDS[i - 1];
    dyes[i] = dyeAt(medium, mix(rest.xyz, hit.rest, 0.5 * (before + ENDS[i])), fine);
    absorb += (ENDS[i] - before) * dyes[i].absorb;
    scatter += (ENDS[i] - before) * dyes[i].scatter;
  }
  // The rim of the hole is a lamp as well, and the nearer one is the more it fills the jelly.
  vec2 off = point.xy - uAt;
  float away = length(off);
  vec3 toHole = vec3(-off, 0.0) / max(away, 1e-3);
  float near = uRim / max(away, uRim), turned = 0.5 + 0.5 * dot(normal, toHole);
  vec3 fire = uFire * (2.6 * near * near * turned * turned + 0.35 * near * turned);
  vec3 body = scattered(point, inward, normal, len, dyes, uGrain[medium].y, fire);
  // Thin jelly still reads as coloured, so the first bit of the way counts for more.
  vec3 through = exp(-(absorb + 0.6 * scatter) * (len + 0.45 * (1.0 - exp(-22.0 * len))));

  float blur = uGrain[medium].x * (0.6 + 1.6 * len), inner = fresnel(max(dot(inward, hit.normal), 0.0), 1.0 / IOR);
  vec3 beyond = vec3(0.0);
  if (inner < 0.995) beyond = (1.0 - inner) * min(behindIt(hit.point, refract(inward, -hit.normal, IOR), blur), vec3(2.2));
  // The light that is mirrored on the far side has gone about as far again before it leaves.
  if (inner > 0.02) beyond += inner * (min(mirrored(reflect(inward, hit.normal), blur + 1.5), vec3(3.0)) * exp(-(absorb + 0.6 * scatter) * 0.7 * len) + 0.7 * body);
  vec3 light = beyond * through + body;

  vec4 bubble = bubbleOn(rest.xyz, hit.rest, pixel, uGrain[medium].zw);
  if (bubble.w > 0.5) light = mix(light, bubble.x * vec3(1.0, 0.72, 0.30) * exp(-0.2 * absorb * bubble.z * len), bubble.y);
  else light = mix(light, bubble.x * (0.35 + 1.2 * exp(-absorb)) * exp(-0.8 * absorb * bubble.z * len) + 0.5 * light, bubble.y);

  light = light * (1.0 - shine) + reflection * shine;
  // The one that is played has a bright rim, and nothing else that flies here.
  light += 1.15 * pow(1.0 - max(-dot(normal, view), 0.0), 3.0) * step(1.0, front.z) * vec3(1.0, 0.97, 0.92);
  // What was given up has no light of its own any more, only that of the rim.
  light = mix(luminance(light) * vec3(0.42, 0.25, 0.21) + 0.16 * fire, light, min(front.z, 1.0));
  // And one that is drawn out glows, in its middle more than at its edge.
  light *= 1.0 + 0.4 * max(front.z - 1.0, 0.0) * (1.0 - shine);
  // The last cut shines out of the wound, and a wave of its light runs through the jelly.
  for (int i = 0; i < 2; i++) {
    if (code >> 6 != int(uParts[i])) continue;
    float deep = max(dot(uWounds[i], vec4(rest.xyz, 1.0)), 0.0), wave = (deep - uSnap.w) / 0.16;
    light += uSnap.rgb * (0.9 * exp(-6.0 * deep) + 0.35 * exp(-2.0 * deep) + 0.7 * exp(-wave * wave)) + 0.9 * dot(uSnap.rgb, uSnap.rgb) * exp(-24.0 * deep);
  }
  // Close to the hole it gets red and hot, so that one sees by its tip how near the end is.
  float cool = smoothstep(0.0, 1.0, away / uRim - 1.0), hot = pow(near, 4.5);
  light = light * mix(vec3(1.0, 0.34, 0.10), vec3(1.0), cool) + uFire * hot * (0.15 + 1.7 * turned * turned) * min(front.z, 1.0);
  outColor = developed(max(light, 0.0));
  // Its outline is to be smoothed, and not every bubble in it.
  outColor.a = 0.6 + 0.15 * outColor.a;
}
