import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useMemo } from 'react';
import { Vector2 } from 'three';
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js';
import {
  homeShader,
  particleShader,
  positionShader,
  velocityShader,
  waveShader,
} from './shaders';
import { WAVE_TEXTURE_WIDTH, createWaveSystem } from './wave-system';

// The simulation lives in square float textures, TEXTURE_WIDTH on each side,
// with one texel per particle. We work the particle count out from that. This is
// the one knob for how big the swarm is, and the GPU simulation can handle a lot
// of particles.
const TEXTURE_WIDTH = 48;
const PARTICLE_COUNT = TEXTURE_WIDTH * TEXTURE_WIDTH;

// The radius of the disc the particles start scattered across, in world units.
// Repulsion spreads them out from there.
const SPREAD = 96;

// How close two particles get before they push each other apart, in world units.
const REPULSION_RADIUS = 6;
// How hard they push. Higher spreads the swarm out faster.
const REPULSION_STRENGTH = 200;
// How strong the constant random drift is that keeps the swarm moving even after
// repulsion would let it settle.
const WANDER_STRENGTH = 50;
// How much speed each particle keeps from frame to frame. Below 1 it sheds
// energy so things stay under control, and the wander keeps feeding it back in.
const DAMPING = 0.9;

// How close a swarm particle has to be to a wave particle to feel its pull, in
// world units.
const ATTRACTION_RADIUS = 20;
// How hard wave particles pull the swarm in. Higher makes the swarm lunge after
// a wave.
const ATTRACTION_STRENGTH = 150;
// How far a particle can get pulled from home before the wave's pull fades out,
// in world units. This keeps a wave from carrying a particle across the screen.
const ATTRACTION_MAX_DISPLACEMENT = 5;

// How hard the spring pulls each particle back to its home spot. Low enough that
// the wander and repulsion still shape the swarm, high enough that a particle a
// wave dragged out comes back once the wave passes.
const HOME_STRENGTH = 3;
// How much stiffer the spring gets per unit of distance from home. This brings
// far-flung particles back quickly without stiffening the swarm near home.
const HOME_RAMP = 2;

// How fast home follows a particle's actual position, per second. Small, so home
// tracks the swarm's slow drift and ignores quick trips out from a wave.
const HOME_TRACKING = 0.5;
// How far a particle can get from home before home stops following it, so a wave
// dragging a particle out doesn't drag its home along too. In world units.
const HOME_TRACK_RADIUS = 3;

// Cap the time step so a tab that's been sitting in the background doesn't fling
// particles everywhere when it comes back.
const MAX_DELTA = 1 / 30;

export function Scene() {
  const { gl, viewport } = useThree();

  // Build the GPU side once: the compute renderer and its three variables
  // (velocity, position, and home), the per-particle lookup into the position
  // texture, and the CPU wave system whose texture feeds both the attraction
  // force and the wave render pass.
  const {
    compute,
    positionVariable,
    velocityVariable,
    homeVariable,
    reference,
    waves,
  } = useMemo(() => {
    const waves = createWaveSystem();

    const compute = new GPUComputationRenderer(
      TEXTURE_WIDTH,
      TEXTURE_WIDTH,
      gl,
    );

    // Scatter the particles across a disc to start. Velocity starts at zero, and
    // home starts as a copy of this layout. The velocity shader springs each
    // particle back toward its home spot.
    const positionTexture = compute.createTexture();
    const velocityTexture = compute.createTexture();
    const homeTexture = compute.createTexture();

    const positions = positionTexture.image.data as Float32Array;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // Spread evenly across a disc of radius SPREAD. Taking the square root of
      // the random radius keeps the density even instead of bunching particles
      // toward the center.
      const radius = SPREAD * Math.sqrt(Math.random());
      const angle = Math.random() * Math.PI * 2;

      // xyz hold the position, w is unused. Keep z at 0 so every particle sits at
      // the same depth.
      positions[i * 4] = Math.cos(angle) * radius;
      positions[i * 4 + 1] = Math.sin(angle) * radius;
      positions[i * 4 + 2] = 0;
      positions[i * 4 + 3] = 1;
    }

    // Home starts as this layout and then follows each particle's actual
    // position over time (see the home compute pass), so it tracks where the
    // swarm settles rather than staying stuck on the starting layout.
    (homeTexture.image.data as Float32Array).set(positions);

    const velocityVariable = compute.addVariable(
      'textureVelocity',
      velocityShader,
      velocityTexture,
    );
    const positionVariable = compute.addVariable(
      'texturePosition',
      positionShader,
      positionTexture,
    );
    const homeVariable = compute.addVariable(
      'textureHome',
      homeShader,
      homeTexture,
    );

    // Velocity reads all three since it springs toward home, position reads
    // velocity to move by it, and home reads position to follow it. Wire each
    // pass to what it actually reads.
    compute.setVariableDependencies(velocityVariable, [
      velocityVariable,
      positionVariable,
      homeVariable,
    ]);
    compute.setVariableDependencies(positionVariable, [
      velocityVariable,
      positionVariable,
    ]);
    compute.setVariableDependencies(homeVariable, [
      positionVariable,
      homeVariable,
    ]);

    velocityVariable.material.uniforms.delta = { value: 0 };
    velocityVariable.material.uniforms.time = { value: 0 };
    velocityVariable.material.uniforms.repulsionRadius = {
      value: REPULSION_RADIUS,
    };
    velocityVariable.material.uniforms.repulsionStrength = {
      value: REPULSION_STRENGTH,
    };
    velocityVariable.material.uniforms.wanderStrength = {
      value: WANDER_STRENGTH,
    };
    velocityVariable.material.uniforms.damping = { value: DAMPING };

    // The wave attractors: the wave texture plus its size and force settings.
    velocityVariable.material.uniforms.textureWave = { value: waves.texture };
    velocityVariable.material.uniforms.waveResolution = {
      value: new Vector2(WAVE_TEXTURE_WIDTH, WAVE_TEXTURE_WIDTH),
    };
    velocityVariable.material.uniforms.attractionRadius = {
      value: ATTRACTION_RADIUS,
    };
    velocityVariable.material.uniforms.attractionStrength = {
      value: ATTRACTION_STRENGTH,
    };
    velocityVariable.material.uniforms.attractionMaxDisplacement = {
      value: ATTRACTION_MAX_DISPLACEMENT,
    };

    // The home spring: its base stiffness and how much it ramps with distance.
    // The textureHome sampler comes in automatically from the dependency above.
    velocityVariable.material.uniforms.homeStrength = {
      value: HOME_STRENGTH,
    };
    velocityVariable.material.uniforms.homeRamp = {
      value: HOME_RAMP,
    };

    positionVariable.material.uniforms.delta = { value: 0 };

    // The home pass: how fast it follows position and how far a particle can get
    // before it stops following.
    homeVariable.material.uniforms.delta = { value: 0 };
    homeVariable.material.uniforms.homeTracking = { value: HOME_TRACKING };
    homeVariable.material.uniforms.homeTrackRadius = {
      value: HOME_TRACK_RADIUS,
    };

    const error = compute.init();
    if (error !== null) {
      console.error(error);
    }

    // Point each particle at the center of its texel in the compute textures, so
    // the render vertex shader can look up where it is.
    const reference = new Float32Array(PARTICLE_COUNT * 2);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      reference[i * 2] = ((i % TEXTURE_WIDTH) + 0.5) / TEXTURE_WIDTH;
      reference[i * 2 + 1] =
        (Math.floor(i / TEXTURE_WIDTH) + 0.5) / TEXTURE_WIDTH;
    }

    return {
      compute,
      positionVariable,
      velocityVariable,
      homeVariable,
      reference,
      waves,
    };
  }, [gl]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, MAX_DELTA);

    // Step the waves first so the velocity pass reads this frame's wave
    // positions as its attractors. Pass in half the viewport size so waves stick
    // around until they've spread off-screen.
    waves.update(dt, viewport.width / 2, viewport.height / 2);

    velocityVariable.material.uniforms.delta.value = dt;
    // Changes every frame so each particle's wander gets fresh noise.
    velocityVariable.material.uniforms.time.value = state.clock.elapsedTime;
    positionVariable.material.uniforms.delta.value = dt;
    homeVariable.material.uniforms.delta.value = dt;

    compute.compute();

    // Hand the new positions and velocities to the render material. Velocity's w
    // channel carries the crowding the fragment shader uses for brightening.
    particleShader.uniforms.texturePosition.value =
      compute.getCurrentRenderTarget(positionVariable).texture;
    particleShader.uniforms.textureVelocity.value =
      compute.getCurrentRenderTarget(velocityVariable).texture;

    // The wave render pass reads the same texture the wave system just wrote.
    waveShader.uniforms.textureWave.value = waves.texture;
  });

  // Turn a click into a world position on the z=0 plane the swarm lives on and
  // start a wave there. The event already carries the point where the click hit
  // the plane, since that plane is the mesh being clicked.
  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    waves.spawn(event.point.x, event.point.y);
  };

  return (
    <>
      {/* An invisible plane at z=0 so clicks anywhere in view map to a world
          position on the swarm's plane. Made big enough to cover the whole
          view. */}
      <mesh onPointerDown={handleClick} visible={false}>
        <planeGeometry args={[1000, 1000]} />
        <meshBasicMaterial />
      </mesh>

      <points>
        <bufferGeometry>
          {/* three needs a position attribute, but we don't use it for
              placement. The vertex shader looks up the position via reference
              instead. */}
          <bufferAttribute
            attach="attributes-position"
            args={[new Float32Array(PARTICLE_COUNT * 3), 3]}
          />
          <bufferAttribute
            attach="attributes-reference"
            args={[reference, 2]}
          />
        </bufferGeometry>
        <shaderMaterial
          args={[particleShader]}
          transparent
          depthWrite={false}
        />
      </points>

      {/* Wave particles: the near-white burst a click sets off, driven by the
          wave system's texture. */}
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[new Float32Array(waves.capacity * 3), 3]}
          />
          <bufferAttribute
            attach="attributes-reference"
            args={[waves.reference, 2]}
          />
        </bufferGeometry>
        <shaderMaterial args={[waveShader]} transparent depthWrite={false} />
      </points>
    </>
  );
}
