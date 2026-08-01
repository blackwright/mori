export const particleVertexShader = `
uniform sampler2D texturePosition;
uniform sampler2D textureVelocity;
uniform float size;
// The speed a particle needs to reach full size. Slower than this and it shrinks
// toward half size.
uniform float sizeSpeedScale;

// Where this particle lives in the simulation textures. We look up its position
// from there rather than using the built-in position attribute.
attribute vec2 reference;

// Passed to the fragment shader so it can brighten crowded particles.
varying float vCrowding;

void main() {
  vec3 particlePosition = texture2D(texturePosition, reference).xyz;

  // The velocity texture keeps the velocity in xyz and the crowding in w. We use
  // the speed to size the particle and hand the crowding off for brightening.
  vec4 velocity = texture2D(textureVelocity, reference);
  vCrowding = velocity.w;
  float speed = length(velocity.xyz);

  vec4 mvPosition = modelViewMatrix * vec4(particlePosition, 1.0);

  // Faster particles are bigger, so motion has some weight to it. A still
  // particle is half size and it grows to full size at sizeSpeedScale.
  float speedSize = 0.5 + 0.5 * (speed / sizeSpeedScale);

  // Nearer particles are bigger too, which gives the swarm some depth.
  gl_PointSize = size * speedSize * (300.0 / -mvPosition.z);

  gl_Position = projectionMatrix * mvPosition;
}
`;
