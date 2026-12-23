in vec2 vAt; // from where it was a moment ago to where it is, and across
flat in float vLight;
out vec4 outColor;
void main() { outColor = vec4(vec3(0.80, 0.90, 1.0) * vLight * vAt.x * sqrt(vAt.x) * exp(-3.5 * vAt.y * vAt.y), 0.0); }
