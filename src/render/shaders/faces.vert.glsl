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
uniform vec4 uBodies[BODIES]; // for each body how far behind the plane of the blade it flies, how much light is left in it, and how many metres it shivers
void main() {
  vec4 body = uBodies[int(code + 0.5) >> 5];
  vNormal = normal;
  vRest = rest;
  vCode = code;
  vLife = body.y;
  float wave = sin(dot(rest, vec3(17.0, 11.0, 7.0)) + 61.0 * uClock) + sin(dot(rest, vec3(-9.0, 15.0, 13.0)) - 47.0 * uClock);
  vec4 view = viewMatrix * vec4(position + normal * wave * body.z - vec3(0.0, 0.0, body.x), 1.0);
  vZ = -view.z - uFocusZ;
  gl_Position = projectionMatrix * view;
}
