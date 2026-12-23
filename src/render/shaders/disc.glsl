// The disc of glowing gas around the hole, as the light that goes around the hole shows it. paths.ts has worked out how light
// goes, for each distance from the middle at which it aims and each angle around the hole. So wherever the disc lies, one look
// tells where light has met it: once on its way to the hole, and again below, after half a turn.
//
// Lengths are in units of half of the true radius of the hole, as in paths.ts.
uniform sampler2D uMist;
uniform sampler2D uPaths;
uniform float uRim; // how far the hole reaches, in metres
uniform float uClock;
uniform float uTurn; // how fast the gas goes around the hole: 1 against the clock, -1 the other way, and in between while that changes
uniform vec4 uLean; // sine and cosine of how far the disc leans back, and the direction of the line around which it does
uniform vec4 uMeals[MEALS]; // what the hole has eaten: at which angle of the disc, how many seconds ago, how much of a whole jelly, and at which angle of the picture
uniform vec3 uMealColor[MEALS];

const float SHADOW = 5.196152, WIDEST = 40.0, INNER = 5.7, OUTER = 24.0;

// One over the distance from the hole at which light is after such an angle.
float pathAt(float aim, float turn) {
  float s = aim < SHADOW ? -sqrt(1.0 - aim / SHADOW) : sqrt(min((aim - SHADOW) / (WIDEST - SHADOW), 1.0));
  vec2 size = vec2(textureSize(uPaths, 0));
  return textureLod(uPaths, (0.5 + vec2(0.5 + 0.5 * s, turn / 6.2831853) * (size - 1.0)) / size, 0.0).r;
}

// How fast the gas goes around at such a distance, in radians in a second.
float whirl(float r) { return 2.3 * pow(INNER / r, 1.5); }

// Threads of gas. What is nearer goes around faster, so after a while all would be wound up. So there are two pictures of it that
// take turns, and each begins anew while the other one shows.
float threadsAt(float r, float turn) {
  const float LONG = 5.0;
  float sum = 0.0;
  for (int i = 0; i < 2; i++) {
    float t = uClock / LONG + 0.5 * float(i), round2 = floor(t), part = fract(t);
    float around = turn - uTurn * whirl(r) * (part - 0.5) * LONG;
    vec2 at = vec2(2.0 * around / 6.2831853 + 0.37 * round2, 0.115 * r + 0.61 * round2 + 0.17 * float(i));
    float cloud = 0.62 * textureLod(uMist, at, 0.5).g + 0.52 * textureLod(uMist, vec2(2.0, 3.1) * at + 0.3, 0.5).g;
    sum += (1.0 - abs(2.0 * part - 1.0)) * cloud;
  }
  return sum;
}

// Each hole has a colour of its own, so that one sees that this is another one: gold, ice, violet, crimson, emerald. These are what
// little heat gives, more, and much.
const vec3 LOW[5] = vec3[5](vec3(0.55, 0.07, 0.012), vec3(0.02, 0.06, 0.46), vec3(0.22, 0.02, 0.42), vec3(0.42, 0.010, 0.03), vec3(0.01, 0.20, 0.10));
const vec3 SOME[5] = vec3[5](vec3(1.0, 0.36, 0.075), vec3(0.07, 0.42, 1.0), vec3(0.52, 0.15, 1.0), vec3(1.0, 0.09, 0.13), vec3(0.05, 0.80, 0.36));
const vec3 MUCH[5] = vec3[5](vec3(1.0, 0.70, 0.36), vec3(0.48, 0.80, 1.0), vec3(0.84, 0.58, 1.0), vec3(1.0, 0.52, 0.45), vec3(0.55, 1.0, 0.70));

// The colour of gas that is so hot: from embers to white with a touch of blue.
vec3 heatOf(float t, int tint) {
  vec3 c = mix(mix(LOW[tint], SOME[tint], smoothstep(0.10, 0.45, t)), MUCH[tint], smoothstep(0.40, 0.80, t));
  return mix(c, vec3(0.92, 0.95, 1.0), smoothstep(0.85, 1.6, t));
}

// What the gas shines at a place of it, and how much of what is behind it it hides. `toward` is how fast it comes nearer there.
vec4 gasAt(float r, float turn, float toward, int tint, bool isFed) {
  float edge = smoothstep(INNER, INNER + 1.1, r) * smoothstep(OUTER, 0.42 * OUTER, r);
  if (edge <= 0.0) return vec4(0.0);
  float threads = threadsAt(r, turn), thick = edge * smoothstep(0.22, 0.95, threads);
  // Gas that comes nearer is brighter and bluer, and time goes slower near the hole.
  float shift = sqrt(max(1.0 - 3.0 / r, 0.05)) / (1.0 - toward), power = pow(INNER / r, 1.7);
  float bright = power * pow(shift, 3.2) * (0.25 + 1.5 * thick) * edge;
  vec3 color = heatOf(1.35 * shift * pow(INNER / r, 0.62) * (0.62 + 0.55 * thick), tint);
  // It wears what it ate: a plume where that went in, which the gas winds up and then makes its own.
  for (int i = 0; i < MEALS && isFed; i++) {
    float age = uMeals[i].y;
    if (age < 0.0 || age > 16.0) continue;
    float off = turn - uMeals[i].x - uTurn * whirl(r) * age, wide = 0.55 + 0.16 * age;
    off -= 6.2831853 * floor(off / 6.2831853 + 0.5);
    float plume = mix(1.9 * exp(-off * off / (wide * wide)), 0.75, smoothstep(1.5, 7.0, age)), lies = exp(-pow((r - INNER - 2.6 - 2.2 * exp(-0.5 * age)) / 3.4, 2.0));
    float much = min(plume * lies * uMeals[i].z * exp(-0.16 * age), 0.92);
    color = mix(color, uMealColor[i], much);
    bright *= 1.0 + 1.4 * much;
  }
  return vec4(color * bright, min(0.92, 1.25 * thick * power + 0.35 * edge * power));
}

// The disc at a place in metres from the hole, in one of the colours, and whether it wears what it has eaten. Light over what
// is behind it.
vec4 discAt(vec2 p, int tint, bool isFed) {
  float far = length(p), aim = far / uRim * SHADOW;
  if (aim > WIDEST) return vec4(0.0);
  // Along the line around which the disc leans, and across it.
  vec2 side = vec2(dot(p, uLean.zw), dot(p, vec2(-uLean.w, uLean.z))) / max(far, 1e-4);
  float first = atan(uLean.y, -uLean.x * side.y);
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 2; i++) {
    float angle = first + 3.1415927 * float(i), u = pathAt(aim, angle);
    if (u <= 1.0 / OUTER || u >= 0.45) continue;
    float r = 1.0 / u, s = sin(angle), c = cos(angle), turn = atan(s * side.y * uLean.y - c * uLean.x, s * side.x);
    // Light carries the same turn around the disc all along, which tells how fast the gas comes nearer that has sent it.
    vec4 gas = gasAt(r, turn, -uTurn * pow(r, -1.5) * aim * side.x * uLean.x, tint, isFed);
    sum += (1.0 - sum.a) * gas;
  }
  return sum;
}
