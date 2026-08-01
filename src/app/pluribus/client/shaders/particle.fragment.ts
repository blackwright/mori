export const particleFragmentShader = `
uniform vec3 color;

// How close this particle is to its nearest neighbour, from 0 (alone) to 1
// (right on top of another). Comes from the velocity pass.
varying float vCrowding;

// The crowding level where a particle turns fully white. Particles rarely get
// this close, so this is about as crowded as they ever look.
const float TOUCHING = 0.6;

void main() {
  // Draw each point as a soft round dot instead of a square. gl_PointCoord goes
  // from 0 to 1 across the point, so the distance from its center gives us a
  // circle to fade out at the edges.
  float distanceFromCenter = length(gl_PointCoord - vec2(0.5));

  if (distanceFromCenter > 0.5) {
    discard;
  }

  float alpha = 1.0 - smoothstep(0.35, 0.5, distanceFromCenter);

  // Brighten a particle toward white as it gets closer to its neighbours. The
  // high power keeps most particles dark and only lights up the ones that are
  // genuinely close, then the glow and white blend carry those to white.
  float t = clamp(vCrowding / TOUCHING, 0.0, 1.0);
  float sharp = pow(t, 4.0);
  vec3 glow = color * mix(0.5, 3.0, sharp);
  vec3 tint = mix(glow, vec3(1.0), sharp);
  gl_FragColor = vec4(tint, alpha);
}
`;
