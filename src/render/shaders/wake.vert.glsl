// The way that the jelly has come, as a band as wide as the jelly that gets thinner towards its end.
precision highp float;
in vec4 aPlace; // where, and which way is across
in vec2 aAcross; // metres to the side, and how old
uniform vec2 uHalf;
out vec2 vAt; // from -1 to 1 across, and how old
void main() {
  vAt = vec2(sign(aAcross.x), aAcross.y);
  gl_Position = vec4((aPlace.xy + aPlace.zw * aAcross.x) / uHalf, 0.0, 1.0);
}
