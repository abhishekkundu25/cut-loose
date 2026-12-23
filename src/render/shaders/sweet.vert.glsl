// Something to eat: a small light around the hole. It has nothing of a jelly, so that nobody takes it for the one that is played.
precision highp float;
precision highp int;
in vec4 aSweet; // its place in the picture, how far from its middle a jelly touches it there, and a number of its own from 0 to 1
in vec2 aKind; // how bright it is: 1 as usual, less when the jelly does not get there, and more when it is on its way to it. And what it is: 0 a pearl of sugar, 1 a comet, 2 a white pearl
uniform vec2 uHalf;
uniform float uPoint;
uniform float uTime;
out vec2 vAt; // from its middle, in the distance at which it is touched
flat out vec3 vLight; // how bright it is, how strongly it sparkles, and pixels in that distance
flat out int vWhat;
void main() {
  float aLight = aKind.x, beat = sin(uTime * (1.6 + 1.3 * aSweet.w) + 40.0 * aSweet.w), wanted = max(aLight - 1.0, 0.0);
  const float BEYOND = 1.5;
  vAt = (vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1) * 2.0 - 1.0) * BEYOND;
  vLight = vec3(min(aLight, 1.0) * (0.93 + 0.07 * beat) + 0.35 * wanted, max(pow(max(beat, 0.0), 10.0) * step(0.95, aLight), wanted), aSweet.z / uPoint);
  vWhat = int(aKind.y + 0.5);
  gl_Position = vec4((aSweet.xy + vAt * aSweet.z) / uHalf, 0.0, 1.0);
}
