in vec2 vUv;
out vec4 outColor;
// Nothing in it is an edge to be smoothed, or every star would get a cross.
void main() { outColor = vec4(developed(skyAt((vUv * 2.0 - 1.0) * uHalf, 1.0)).rgb, 0.0); }
