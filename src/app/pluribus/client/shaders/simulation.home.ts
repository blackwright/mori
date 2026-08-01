// Keeps each particle's home position up to date. Home is the spot the velocity
// shader pulls a particle back toward. Instead of pinning it to where the
// particle started, we let home slowly drift toward where the particle actually
// hangs out, so it tracks where the swarm settles over time.
//
// We only let home follow the particle while it's close to home. Once a wave
// drags a particle far away, home stops following and stays where it is, so the
// particle still has a fixed spot to come back to. texturePosition, textureHome,
// and resolution all come from GPUComputationRenderer.
export const homeShader = `
uniform float delta;
uniform float homeTracking;
uniform float homeTrackRadius;

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;

  vec3 position = texture2D(texturePosition, uv).xyz;
  vec3 home = texture2D(textureHome, uv).xyz;

  // Follow the particle at full strength while it's near home, and stop
  // following once it's been pulled away.
  float distance = length(position - home);
  float gate = 1.0 - smoothstep(0.0, homeTrackRadius, distance);

  // Drift home toward where the particle is. A small homeTracking means it moves
  // slowly and only follows where the particle spends most of its time.
  home += (position - home) * homeTracking * gate * delta;

  gl_FragColor = vec4(home, 1.0);
}
`;
