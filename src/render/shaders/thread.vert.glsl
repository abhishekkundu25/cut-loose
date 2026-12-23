// The thread into which the last of a jelly is drawn, see picture/thread.ts.
precision highp float;
in vec4 aPlace; // where, and which way is across
in vec2 aAcross; // metres to the side, and 1 where it lies on the rim
uniform vec2 uHalf;
uniform float uPoint;
out vec3 vAt; // from the middle in widths, whether it lies on the rim, and how wide in pixels
const float BEYOND = 2.6;
void main() {
  float wide = max(abs(aAcross.x), 1.1 * uPoint);
  vAt = vec3(sign(aAcross.x) * BEYOND, aAcross.y, wide / uPoint);
  gl_Position = vec4((aPlace.xy + aPlace.zw * sign(aAcross.x) * wide * BEYOND) / uHalf, 0.0, 1.0);
}
