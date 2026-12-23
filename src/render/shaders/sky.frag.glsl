in vec2 vUv;
out vec4 outColor;
void main() { outColor = developed(skyAt((vUv * 2.0 - 1.0) * uHalf, 1.0)); }
