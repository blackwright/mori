'use client';

import { useDetailsSearchParams } from '@/app/hooks';
import { Drawer, FullScreenMain } from '@/components';
import { Canvas } from '@react-three/fiber';
import { AnimatePresence } from 'motion/react';
import { Scene } from './Scene';

export function Pluribus() {
  const [areDetailsOpen] = useDetailsSearchParams();

  return (
    <FullScreenMain className="cursor-pointer bg-black">
      <Canvas
        camera={{
          position: [0, 0, 100],
          fov: 60,
          far: 1000,
        }}
        gl={{ antialias: false }}
      >
        <color attach="background" args={['#000000']} />
        <Scene />
      </Canvas>

      <AnimatePresence>
        {areDetailsOpen && (
          <Drawer>
            <p>
              An exercise in GPU particle physics, inspired by the opening scene
              to the show <em>Pluribus</em> (
              <a
                href="https://www.youtube.com/watch?v=HhodPPPXfxg"
                target="_blank"
              >
                YouTube
              </a>
              ).
            </p>
            <p>
              A swarm of particles drifts around and pushes apart when crowded,
              brightening the closer they pack together. Click anywhere to send
              out a wave that pulls the swarm along with it.
            </p>
            <p>
              The simulation runs on the GPU. Each particle's position and
              velocity live in float textures, and a set of compute shaders
              update them every frame. One applies the forces (repulsion, the
              wave's pull, and a spring back to rest), one moves the particles,
              and one tracks where each particle rests. The waves are simulated
              on the CPU and fed into the GPU as an additional texture that acts
              on the swarm.
            </p>
          </Drawer>
        )}
      </AnimatePresence>
    </FullScreenMain>
  );
}
