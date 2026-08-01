export const waveVertexShader = `
uniform sampler2D textureWave;
uniform float size;

// Where this wave particle lives in the wave texture. Like the main swarm, we
// look up its position from the texture instead of the built-in attribute.
attribute vec2 reference;

// Whether this particle is active, from the wave texture's w channel. The
// fragment shader uses it to skip empty slots.
varying float vAlpha;

void main() {
  vec4 wave = texture2D(textureWave, reference);
  vAlpha = wave.w;

  vec4 mvPosition = modelViewMatrix * vec4(wave.xyz, 1.0);

  // Size by distance the same way the main swarm does, so wave particles look
  // like they belong in the same space.
  gl_PointSize = size * (300.0 / -mvPosition.z);

  gl_Position = projectionMatrix * mvPosition;
}
`;
