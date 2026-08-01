'use client';

import { FullScreenMain } from '@/components';
import { Canvas } from '@react-three/fiber';
import { Scene } from './Scene';

export function Pluribus() {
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
    </FullScreenMain>
  );
}
