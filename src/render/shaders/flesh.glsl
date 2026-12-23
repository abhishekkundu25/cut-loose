// What jelly does to light, for the one that is played and for the letters of the title.
uniform sampler2D uSlices; // what is inside of each jelly, see slices.frag.glsl
uniform vec3 uAbsorb[4 * MEDIA]; // what each of the four dyes of a jelly takes from light, and what it throws back
uniform vec3 uScatter[4 * MEDIA];
uniform vec4 uGrain[MEDIA]; // how blurred one sees through it, how much of the light goes on ahead, and the parts of the cells with a bubble and with a flake of gold

const float IOR = 1.36, STRENGTH = 1.5;
// How large the cells are that hold a bubble or a flake. They turn and stretch with the jelly.
const float CELL = 0.36;

struct Dye {
  vec3 absorb;
  vec3 scatter;
};

// What light meets at a place of a jelly at rest. `fine` is which mip level has pixels as large as those of the picture.
Dye dyeAt(int medium, vec3 rest, float fine) {
  vec2 at = clamp(rest.xy - vec2(0.0, 1.0), -0.47 * WIDE, 0.47 * WIDE) / WIDE + 0.5 + vec2(medium % COLUMNS, medium / COLUMNS);
  vec4 much = textureLod(uSlices, at / float(COLUMNS), fine);
  int i = 4 * medium;
  return Dye(
    STRENGTH * (much.x * uAbsorb[i] + much.y * uAbsorb[i + 1] + much.z * uAbsorb[i + 2] + much.w * uAbsorb[i + 3]),
    much.x * uScatter[i] + much.y * uScatter[i + 1] + much.z * uScatter[i + 2] + much.w * uScatter[i + 3]);
}

float fresnel(float cosI, float eta) {
  float g = eta * eta - 1.0 + cosI * cosI;
  if (g <= 0.0) return 1.0;
  g = sqrt(g);
  float a = (g - cosI) / (g + cosI), b = (cosI * (g + cosI) - 1.0) / (cosI * (g - cosI) + 1.0);
  return 0.5 * a * a * (1.0 + b * b);
}

float phaseHg(float c, float g) {
  float d = 1.0 + g * g - 2.0 * g * c;
  return (1.0 - g * g) / (4.0 * PI * d * sqrt(d));
}

// The light that comes back out of the jelly along a ray: from the large light behind it, from the sky, from the small lights,
// and from the rim of the hole, which shines on the side that is turned to it.
// `dyes` is what it goes through in each of three steps, which end at `ENDS`.
const float ENDS[3] = float[3](0.188, 0.526, 1.0);
vec3 scattered(vec3 point, vec3 dir, vec3 normal, float len, Dye dyes[3], float ahead, vec3 fire) {
  float facing = dot(normal, uToKey), milk = smoothstep(1.0, 4.5, max(dyes[0].scatter.r, max(dyes[0].scatter.g, dyes[0].scatter.b)));
  float key = mix(phaseHg(dot(dir, uToKey), ahead), 1.0 / (4.0 * PI), 0.35) * mix(0.16, 1.0, smoothstep(-0.9, 0.8, facing)) * (1.0 + 0.5 * milk);
  float deep = min(len, 1.3) * mix(0.95, 0.12, smoothstep(-0.8, 0.75, facing));
  vec3 sky = mix(vec3(0.060, 0.040, 0.15), vec3(0.17, 0.21, 0.33), smoothstep(-0.9, 0.8, normal.y));
  // Milk is only as white as its shade is not grey. So that is rose, and milk catches more light than it lets in.
  sky = mix(sky, mix(vec3(0.62, 0.38, 0.44), vec3(0.98, 0.93, 0.88), smoothstep(-0.8, 0.6, normal.y)), milk) + fire + glowsAt(point + 0.4 * len * uSize * dir);
  vec3 sum = vec3(0.0), gone = vec3(0.0);
  float before = 0.0;
  for (int i = 0; i < 3; i++) {
    float next = len * ENDS[i], t = 0.5 * (before + next);
    vec3 total = dyes[i].absorb + dyes[i].scatter, softened = dyes[i].absorb + 0.16 * dyes[i].scatter;
    vec3 light = KEY * key * exp(-softened * deep * (1.0 - 0.65 * t / len)) + sky * exp(-softened * min(t, len - t));
    sum += dyes[i].scatter * light * exp(-gone - total * (t - before)) * (next - before);
    gone += total * (next - before);
    before = next;
  }
  const vec3 MILK = vec3(0.95, 0.90, 0.86);
  return mix(sum, MILK * (1.0 - exp(-sum / MILK)), milk);
}

// The first bubble or flake on a line between two places at rest: how bright it is, how much it covers, how far along, and whether it is a flake.
vec4 bubbleOn(vec3 from, vec3 to, float pixel, vec2 parts) {
  vec3 a = from / CELL, d = to / CELL - a;
  float len = length(d);
  if (len < 1e-3 || parts.x + parts.y <= 0.0) return vec4(0.0);
  d /= len;
  vec3 cell = floor(a), stepDir = sign(d), inv = 1.0 / max(abs(d), 1e-4), side = (stepDir * (cell - a) + stepDir * 0.5 + 0.5) * inv;
  for (int i = 0; i < 12; i++) {
    float any = hash13(cell * 1.7 + 11.0);
    if (any > 1.0 - parts.y) {
      // A flat piece that lies somehow, and flashes when it is turned the right way.
      vec3 h = hash33(cell + 71.0), middle = cell + 0.25 + 0.5 * hash33(cell + 13.0), way = normalize(h - 0.5);
      float along = dot(middle - a, way) / (abs(dot(d, way)) < 0.12 ? 0.12 : dot(d, way)), size = mix(0.05, 0.13, h.y);
      float r = length(a + d * along - middle) / size, soft = clamp(pixel / (CELL * size), 0.05, 1.0);
      if (along > 0.0 && along < len && r < 1.0 + soft) {
        float turn = sin(6.2831853 * h.z + (1.0 + 1.6 * h.x) * uClock + 5.0 * dot(from, way));
        return vec4(0.75 + 6.0 * pow(max(turn, 0.0), 12.0), 1.0 - smoothstep(1.0 - soft, 1.0 + soft, r), along / len, 1.0);
      }
    } else if (any < parts.x) {
      vec3 h = hash33(cell + 71.0), middle = cell + 0.2 + 0.6 * hash33(cell + 13.0);
      float size = mix(0.06, 0.19, h.x * h.x), along = dot(middle - a, d);
      vec3 closest = a + d * along - middle;
      float r = length(closest) / size, soft = clamp(pixel / (CELL * size), 0.05, 1.0);
      if (along > size && along < len - size && r < 1.0 + soft) {
        float rim = smoothstep(0.45, 0.95, r), low = smoothstep(0.35, 0.95, -normalize(closest / size - d * sqrt(max(1.0 - r * r, 0.0))).y);
        return vec4(0.10 + 0.45 * rim + 1.6 * low * rim, (1.0 - smoothstep(1.0 - soft, 1.0 + soft, r)) * mix(0.25, 0.85, rim), along / len, 0.0);
      }
    }
    vec3 mask = step(side.xyz, min(side.yzx, side.zxy));
    if (dot(mask, side) > len) break;
    side += mask * inv;
    cell += mask * stepDir;
  }
  return vec4(0.0);
}
