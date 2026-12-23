// The way that a jelly will go, as wide as the jelly, so one sees what it will touch.
precision highp float;
in vec4 aPlace; // where, and which way is across
in vec2 aAcross; // metres to the side, and how far along
uniform vec2 uHalf;
uniform float uPoint; // metres in a pixel of the page
out vec3 vAt; // pixels from the line, along it, and from the line to the side of the way
const float MORE = 2.0;
void main() {
  float side = sign(aAcross.x), wide = abs(aAcross.x) / uPoint;
  vAt = vec3(side * (wide + MORE), aAcross.y / uPoint, wide);
  gl_Position = vec4((aPlace.xy + aPlace.zw * vAt.x * uPoint) / uHalf, 0.0, 1.0);
}
