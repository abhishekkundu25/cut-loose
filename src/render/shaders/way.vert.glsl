// The way that a jelly will go: a band along points, wide enough for its dots.
precision highp float;
in vec4 aPlace; // where, and which way is across
in vec2 aAcross; // the side, and how far along, in metres
uniform vec2 uHalf;
uniform float uPoint; // metres in a pixel of the page
out vec2 vAt; // pixels from the line and along it
const float REACH = 3.0;
void main() {
  vAt = vec2(aAcross.x * REACH, aAcross.y / uPoint);
  gl_Position = vec4((aPlace.xy + aPlace.zw * aAcross.x * REACH * uPoint) / uHalf, 0.0, 1.0);
}
