// The face of the jelly that a line of sight meets first, or the one by which it leaves that jelly again.
in vec3 vNormal;
in vec3 vRest;
in float vZ;
flat in float vCode;
flat in float vLife;
layout(location = 0) out vec4 outFace; // the normal in two numbers, how much life is in it, and how far it is behind the plane of the blade
layout(location = 1) out vec4 outRest; // the place at rest and the code
uniform sampler2D uFirst;
void main() {
#ifdef BACK
  if (vZ < texelFetch(uFirst, ivec2(gl_FragCoord.xy), 0).w + 0.0005) discard;
#endif
  outFace = vec4(packed(normalize(vNormal)), vLife, vZ);
  outRest = vec4(vRest, vCode);
}
