// Works out each particle's velocity every frame. GPUComputationRenderer gives
// us `resolution` and the `texturePosition` / `textureVelocity` samplers for
// free.
//
// Every particle checks every other particle and pushes away from any that are
// within `repulsionRadius`, harder the closer they are. Each one also gets a
// small random nudge each frame so the swarm always keeps moving a little.
//
// Clicking spawns "wave" particles that pull the swarm toward them, like little
// magnets. Their positions come in through `textureWave`.
//
// A spring pulls each particle back to its home position. It's gentle up close
// so the swarm can still drift around, and stronger the farther a wave has
// dragged a particle, so it comes back once the wave passes.
export const velocityShader = `
uniform float delta;
uniform float time;
uniform float repulsionRadius;
uniform float repulsionStrength;
uniform float wanderStrength;
uniform float damping;

// The wave particles. textureWave holds one per texel, with its position in xyz
// and whether it's active in w. waveResolution is the texture's size.
uniform sampler2D textureWave;
uniform vec2 waveResolution;
uniform float attractionRadius;
uniform float attractionStrength;

// How strongly the home spring pulls. textureHome comes in automatically since
// this pass depends on it.
uniform float homeStrength;
// How much the spring stiffens the farther a particle is from home, so ones
// dragged far by a wave come back quickly.
uniform float homeRamp;

// How far a wave can pull a particle from home before the pull fades out. This
// also controls how quickly the wander fades while a particle is away.
uniform float attractionMaxDisplacement;

// Turns a 2D seed into a random-looking number from 0 to 1. Feeding it the
// particle's coordinate plus the time gives each one its own changing noise.
float hash(vec2 seed) {
  return fract(sin(dot(seed, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;

  vec3 position = texture2D(texturePosition, uv).xyz;
  vec3 velocity = texture2D(textureVelocity, uv).xyz;

  vec3 force = vec3(0.0);

  // How close the nearest neighbour is, from 0 (alone) to nearly 1 (almost
  // touching). The render pass uses this to brighten crowded particles. We keep
  // it separate from the force so we can tune the two independently.
  float crowding = 0.0;

  for (float y = 0.0; y < resolution.y; y++) {
    for (float x = 0.0; x < resolution.x; x++) {
      vec2 ref = (vec2(x, y) + 0.5) / resolution.xy;
      vec3 other = texture2D(texturePosition, ref).xyz;

      vec3 offset = position - other;
      float distance = length(offset);

      // Skip ourselves and anyone too far away to matter.
      if (distance > 0.0 && distance < repulsionRadius) {
        // Push away, harder the closer the other particle is.
        float overlap = (repulsionRadius - distance) / repulsionRadius;
        force += (offset / distance) * overlap * repulsionStrength;
        crowding = max(crowding, overlap);
      }
    }
  }

  // How far we are from home right now. We use this both to ease off the wave
  // attraction and to pull back home below.
  vec3 home = texture2D(textureHome, uv).xyz;
  vec3 fromHome = position - home;
  float displacement = length(fromHome);

  // Ease off the wave attraction as a particle gets farther from home, so a wave
  // can pull it out a bit but not carry it across the whole screen. This is 1
  // near home and drops to 0 at the limit.
  float displacementFade =
    1.0 - smoothstep(0.0, attractionMaxDisplacement, displacement);

  // Pull toward the wave particles. Same idea as the repulsion loop, but pulling
  // in instead of pushing away, and over the wave texture. The pull is stronger
  // the closer the wave particle is.
  for (float y = 0.0; y < waveResolution.y; y++) {
    for (float x = 0.0; x < waveResolution.x; x++) {
      vec2 ref = (vec2(x, y) + 0.5) / waveResolution.xy;
      vec4 wave = texture2D(textureWave, ref);

      if (wave.w <= 0.0) {
        continue;
      }

      vec3 offset = wave.xyz - position;
      float distance = length(offset);

      if (distance > 0.0 && distance < attractionRadius) {
        float pull = (attractionRadius - distance) / attractionRadius;
        force += (offset / distance) * pull * attractionStrength * displacementFade;
      }
    }
  }

  // Pull back toward home. The farther out a particle is, the stronger the pull,
  // so ones a wave flung away come home quickly while idle ones are barely
  // touched.
  force += -fromHome * (homeStrength + homeRamp * displacement);

  // A little random push each frame so the swarm always keeps drifting. We fade
  // it out while a particle is away from home so it doesn't get in the way of
  // the trip back.
  float angle = hash(uv + time) * 6.2831853;
  float magnitude = hash(uv - time);
  force += vec3(cos(angle), sin(angle), 0.0) * magnitude * wanderStrength * displacementFade;

  velocity += force * delta;

  // Shed a bit of speed each frame so things don't run away. The wander keeps
  // feeding motion back in.
  velocity *= damping;

  // Tuck the crowding into the spare w channel so the render pass can read it.
  gl_FragColor = vec4(velocity, crowding);
}
`;
