precision highp float;
precision highp int;
in vec3 position;
in vec3 normal;
in vec3 rest;
in float code;
out vec3 vNormal;
out vec3 vRest;
out float vZ;
flat out float vCode;
flat out float vLife;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform float uFocusZ;
uniform float uClock;
uniform float uRim;
uniform float uTurn;
uniform vec4 uBodies[BODIES]; // for each body how far behind the plane of the blade it flies, how much light is left in it, how many metres it shivers, and from 0 to 1 how the hole tears at it
uniform vec3 uMiddles[BODIES]; // where its middle is, and how much of its size it has
uniform vec2 uMoves[BODIES]; // how far from there it is shown, in metres
uniform vec4 uWounds[2]; // the last cut in the two parts that it has made: at rest, how far a place is from it
uniform vec4 uBacks[2]; // where to each of the two springs back from it, and how many metres
uniform vec2 uParts; // which bodies they are

// What the hole has hold of is drawn out into a strand that leans the way all goes around. The nearer, the more.
void tear(inout vec3 p, inout vec3 n, vec2 middle, float much) {
  const float LONG = 0.42;
  float r = length(p.xy), near = much * exp(-max(r - uRim, 0.0) / LONG), a = atan(p.y, p.x), m = atan(middle.y, middle.x), off = a - m;
  off -= 6.2831853 * floor(off / 6.2831853 + 0.5);
  vec2 out2 = p.xy / r, side = vec2(-out2.y, out2.x);
  float thin = 1.0 - 0.72 * near;
  // It gets longer that way and thinner in both others, so its face turns.
  vec3 t = normalize(vec3(dot(n.xy, out2) / (1.0 + 1.3 * near), dot(n.xy, side) / thin, n.z / thin));
  a = m + off * thin + uTurn * 0.8 * near * near;
  out2 = vec2(cos(a), sin(a));
  n = vec3(t.x * out2 + t.y * vec2(-out2.y, out2.x), t.z);
  p = vec3((r - 1.3 * LONG * near) * out2, p.z * thin);
}

void main() {
  int slot = int(code + 0.5) >> 6;
  vec4 body = uBodies[slot];
  vec3 p = position;
  vNormal = normal;
  vRest = rest;
  vCode = code;
  vLife = body.y;
  // A fresh wound springs back, at its edge more than in its middle.
  for (int i = 0; i < 2; i++) {
    if (slot != int(uParts[i])) continue;
    float deep = max(dot(uWounds[i], vec4(rest, 1.0)), 0.0);
    p += uBacks[i].xyz * uBacks[i].w * exp(-3.2 * deep * deep);
  }
  vec3 middle = vec3(uMiddles[slot].xy, 0.0);
  p = middle + (p - middle) * uMiddles[slot].z;
  if (body.w > 0.0) tear(p, vNormal, middle.xy, body.w);
  // It trembles as a whole, and its skin a little by itself.
  float wave = sin(dot(rest, vec3(7.0, 5.0, 3.0)) + 61.0 * uClock) + sin(dot(rest, vec3(-4.0, 6.0, 5.0)) - 47.0 * uClock);
  p += body.z * vec3(sin(83.0 * uClock), sin(97.0 * uClock + 1.0), 0.0) + 0.35 * body.z * wave * normal;
  vec4 view = viewMatrix * vec4(p + vec3(uMoves[slot], -body.x), 1.0);
  vZ = -view.z - uFocusZ;
  gl_Position = projectionMatrix * view;
}
