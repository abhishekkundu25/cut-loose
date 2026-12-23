// Something to eat: a small light around the hole. It has nothing of a jelly, so that nobody takes it for the one that is played.
precision highp float;
precision highp int;
in vec4 aSweet; // where it is, how far from its middle a jelly touches it, and a number of its own from 0 to 1
uniform vec2 uHalf;
uniform float uPoint;
uniform float uTime;
uniform float uReach; // so far out the jelly gets
out vec2 vAt; // from its middle, in the distance at which it is touched
flat out vec3 vLight; // how bright it is, how strongly it sparkles, and pixels in that distance
void main() {
  float scale = domeAt(aSweet.xy), wide = aSweet.z * scale, beat = sin(uTime * (1.6 + 1.3 * aSweet.w) + 40.0 * aSweet.w);
  const float BEYOND = 1.5;
  vAt = (vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1) * 2.0 - 1.0) * BEYOND;
  vLight = vec3(mix(0.66, 1.0, smoothstep(uReach + 0.7, uReach + 0.2, length(aSweet.xy))) * (0.93 + 0.07 * beat), pow(max(beat, 0.0), 10.0) * smoothstep(uReach + 0.7, uReach + 0.2, length(aSweet.xy)), wide / uPoint);
  gl_Position = vec4((aSweet.xy * scale + vAt * wide) / uHalf, 0.0, 1.0);
}
