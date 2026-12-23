precision highp float;
in vec3 position;
in vec3 normal;
in vec3 rest;
in float code;
in float life;
out vec3 vNormal;
out vec3 vRest;
out float vZ;
flat out float vCode;
flat out float vLife;
uniform mat4 viewMatrix;
uniform mat4 projectionMatrix;
uniform float uFocusZ;
void main() {
  vNormal = normal;
  vRest = rest;
  vCode = code;
  vLife = life;
  vec4 view = viewMatrix * vec4(position, 1.0);
  vZ = -view.z - uFocusZ;
  gl_Position = projectionMatrix * view;
}
