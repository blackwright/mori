import { Color, type Texture } from 'three';
import { particleFragmentShader } from './particle.fragment';
import { particleVertexShader } from './particle.vertex';
import { waveFragmentShader } from './wave.fragment';
import { waveVertexShader } from './wave.vertex';

const PARTICLE_RADIUS = 3;

// The speed at which a particle reaches full size, in world units per second.
// Slower particles are smaller, down to half size when still.
const SIZE_SPEED_SCALE = 20;

export const particleShader = {
  uniforms: {
    // Gray particles on a black background.
    color: { value: new Color('#888888') },
    size: { value: PARTICLE_RADIUS * 2 },
    // The speed that maps to full size. Slower particles draw smaller.
    sizeSpeedScale: { value: SIZE_SPEED_SCALE },
    // Particle positions, updated each frame by the GPU compute pass.
    texturePosition: { value: null as Texture | null },
    // Particle velocities. The w channel holds how crowded each particle is,
    // which the vertex shader reads to brighten ones packed close together.
    textureVelocity: { value: null as Texture | null },
  },
  vertexShader: particleVertexShader,
  fragmentShader: particleFragmentShader,
};

export const waveShader = {
  uniforms: {
    size: { value: PARTICLE_RADIUS * 2 },
    // Wave particle positions (xyz) and whether each is active (w), rewritten
    // each frame by the CPU wave simulation.
    textureWave: { value: null as Texture | null },
  },
  vertexShader: waveVertexShader,
  fragmentShader: waveFragmentShader,
};

export { homeShader } from './simulation.home';
export { positionShader } from './simulation.position';
export { velocityShader } from './simulation.velocity';
