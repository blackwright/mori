export const waveFragmentShader = `
// Whether this particle is active. We only use it to skip empty slots, since
// wave particles keep the same color the whole time.
varying float vAlpha;

void main() {
  // Skip empty slots so they never draw.
  if (vAlpha <= 0.0) {
    discard;
  }

  // Same soft round dot as the main swarm.
  float distanceFromCenter = length(gl_PointCoord - vec2(0.5));

  if (distanceFromCenter > 0.5) {
    discard;
  }

  float edge = 1.0 - smoothstep(0.35, 0.5, distanceFromCenter);

  // Wave particles are a steady near-white, which sets them apart from the gray
  // swarm. Only the soft edge fades the opacity; the color stays put.
  gl_FragColor = vec4(vec3(0.95), edge);
}
`;
