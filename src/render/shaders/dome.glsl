// How large something looks at a place of the world, as in dome.ts.
float domeAt(vec2 p) {
  const float FLAT = 2.3, SPARE = 0.42;
  float r = length(p);
  if (r <= FLAT) return 1.0;
  vec2 way = abs(p / r / (uHalf - SPARE));
  float room = max(0.1, pow(dot(way * way, way * way), -0.25) - FLAT);
  return (FLAT + room * (1.0 - exp((FLAT - r) / room))) / r;
}
