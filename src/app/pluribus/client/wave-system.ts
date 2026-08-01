import { DataTexture, FloatType, RGBAFormat } from 'three';

// Click-spawned waves run entirely on the CPU. A wave is a ring that grows
// outward and keeps adding particles as it grows, so it stays just as dense far
// from the click as it was near it. Each frame we write the particle positions
// into a small RGBA float texture (xyz = position, w = active). Two things read
// that texture: the wave render pass draws the particles, and the swarm's
// velocity pass treats the active ones as things to be pulled toward.
//
// We keep adding particles because each one moves outward at the same speed as
// the ring, so it rides along the ring for its whole life. If we used a fixed
// set of particles they'd spread out and thin as the ring grew. Instead we keep
// the number on the ring proportional to its circumference, adding more as it
// expands and dropping them once they leave the screen.

// The wave texture is this wide and tall. Its area is the most wave particles
// that can be alive at once across all waves. Once it's full, the oldest slots
// get reused.
export const WAVE_TEXTURE_WIDTH = 48;
const WAVE_CAPACITY = WAVE_TEXTURE_WIDTH * WAVE_TEXTURE_WIDTH;

// How fast the ring grows, in world units per second.
const WAVE_SPEED = 20;

// The spacing we aim for between particles along the ring, in world units.
// This is the density knob: smaller means a tighter, denser wave.
const WAVE_SPACING = 4;

// How thick the ring is. Particles are spread across this depth so the wave
// looks like a thick band rather than a thin line.
const WAVE_BAND = 2;

// The golden angle, in radians. Placing each new particle this much further
// around the ring spreads them out evenly with no gaps or spokes.
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

// How much random jitter to add on top of the outward motion each frame, so the
// particles look restless as they travel.
const WAVE_JITTER = 12;

// How far past the edge of the screen a particle travels before we remove it,
// so its dot is fully gone before it disappears.
const CULL_MARGIN = 5;

type WaveParticle = {
  x: number;
  y: number;
  // Which way this particle heads, out from the wave's center.
  dirX: number;
  dirY: number;
  active: boolean;
};

type WaveFront = {
  originX: number;
  originY: number;
  // How big the ring is right now. Grows at WAVE_SPEED.
  radius: number;
  // How many particles this wave has added so far. We also use this as the
  // golden-angle step so each particle points a different way.
  emitted: number;
  active: boolean;
};

export function createWaveSystem() {
  // The texture data: 4 floats (RGBA) per slot.
  const data = new Float32Array(WAVE_CAPACITY * 4);
  const texture = new DataTexture(
    data,
    WAVE_TEXTURE_WIDTH,
    WAVE_TEXTURE_WIDTH,
    RGBAFormat,
    FloatType,
  );
  texture.needsUpdate = true;

  // One shared pool of particles that all waves draw from and reuse.
  const particles: WaveParticle[] = Array.from(
    { length: WAVE_CAPACITY },
    () => ({ x: 0, y: 0, dirX: 0, dirY: 0, active: false }),
  );

  // The waves that are currently growing. We drop them once they pass the edge.
  let fronts: WaveFront[] = [];

  // The next slot to use. We walk through them in order and loop back around, so
  // once the pool is full the oldest particles get reused.
  let cursor = 0;

  // Start a new wave at (x, y) in world space. update() adds its particles over
  // time as the ring grows.
  function spawn(x: number, y: number) {
    fronts.push({
      originX: x,
      originY: y,
      radius: 0,
      emitted: 0,
      active: true,
    });
  }

  // Add one particle to the given wave's ring, pointed in its next golden-angle
  // direction and set somewhere within the ring's thickness.
  function emitParticle(front: WaveFront) {
    const angle = front.emitted * GOLDEN_ANGLE;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    // Place it at a random depth in the ring so the ring has some thickness.
    const r = front.radius + (Math.random() - 0.5) * WAVE_BAND;

    const particle = particles[cursor];
    particle.x = front.originX + dirX * r;
    particle.y = front.originY + dirY * r;
    particle.dirX = dirX;
    particle.dirY = dirY;
    particle.active = true;

    front.emitted += 1;
    cursor = (cursor + 1) % WAVE_CAPACITY;
  }

  // Step the simulation forward and rewrite the texture. halfWidth and
  // halfHeight are half the visible area in world units. Read `texture` after
  // calling.
  function update(dt: number, halfWidth: number, halfHeight: number) {
    // Once a ring gets this big it has fully left the screen, so we stop adding
    // to it and drop it.
    const maxReach =
      Math.hypot(halfWidth, halfHeight) + WAVE_BAND + CULL_MARGIN;

    // Grow each ring and add particles until it has enough for its current size,
    // so the spacing between them stays the same as it expands.
    for (const front of fronts) {
      front.radius += WAVE_SPEED * dt;
      if (front.radius > maxReach) {
        front.active = false;
        continue;
      }

      const target = Math.ceil((2 * Math.PI * front.radius) / WAVE_SPACING);
      while (front.emitted < target) {
        emitParticle(front);
      }
    }

    // Drop the rings that have left the screen. The particles they already added
    // keep moving and get removed one by one below.
    fronts = fronts.filter((front) => front.active);

    const cullX = halfWidth + CULL_MARGIN;
    const cullY = halfHeight + CULL_MARGIN;

    for (let i = 0; i < WAVE_CAPACITY; i++) {
      const particle = particles[i];
      const base = i * 4;

      if (!particle.active) {
        data[base + 3] = 0;
        continue;
      }

      // Move outward at a steady pace, plus a little random jitter each frame.
      particle.x +=
        particle.dirX * WAVE_SPEED * dt +
        (Math.random() - 0.5) * WAVE_JITTER * dt;
      particle.y +=
        particle.dirY * WAVE_SPEED * dt +
        (Math.random() - 0.5) * WAVE_JITTER * dt;

      // Remove it once it's fully off either edge.
      if (Math.abs(particle.x) > cullX || Math.abs(particle.y) > cullY) {
        particle.active = false;
        data[base + 3] = 0;
        continue;
      }

      data[base] = particle.x;
      data[base + 1] = particle.y;
      data[base + 2] = 0;
      // Mark it active: 1 while on-screen, 0 once removed.
      data[base + 3] = 1;
    }

    texture.needsUpdate = true;
  }

  // The texel-center coordinate for each slot, used by the render geometry's
  // reference attribute. Same setup as the swarm.
  const reference = new Float32Array(WAVE_CAPACITY * 2);
  for (let i = 0; i < WAVE_CAPACITY; i++) {
    reference[i * 2] = ((i % WAVE_TEXTURE_WIDTH) + 0.5) / WAVE_TEXTURE_WIDTH;
    reference[i * 2 + 1] =
      (Math.floor(i / WAVE_TEXTURE_WIDTH) + 0.5) / WAVE_TEXTURE_WIDTH;
  }

  return { texture, reference, spawn, update, capacity: WAVE_CAPACITY };
}
