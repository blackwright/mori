import {
  clampNumberRange,
  type Clamp,
  type ClampRanges,
} from '@/utils/numbers';
import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { Mesh, Vector3, type BoxGeometry, type ShaderMaterial } from 'three';
import { shader } from './shaders';

const INCLINATION = 0.47;
const AZIMUTH = 0.25;
const PEAK_Y_POSITION = 0.8;
const BOTTOM_Y_POSITION = 0;

const MAX_EXPOSURE = 0.5;
const MIN_EXPOSURE = 0.08;

// Downward pull, in `progress` units per second squared. Tuned so that, left
// alone from the peak, the light falls to the bottom in ~1 second
// (distance = 0.5 * GRAVITY * t^2, so 1 = 0.5 * 2 * 1^2).
const GRAVITY = 2;
// Upward velocity a single press/click adds instantly. One click is enough to
// pop the light into view. Repeated clicks stack (capped by CLICK_VELOCITY_CAP)
// so tapping keeps it up much like holding does.
const CLICK_IMPULSE = 0.5;
const CLICK_VELOCITY_CAP = 1.5;
// Upward thrust while the pointer is held. It starts above gravity so the light
// lifts the instant the pointer goes down (no dip), then builds toward max - the
// "power" of a sustained hold. On release it cuts to zero at once, so gravity
// takes over immediately and the light starts falling without delay.
const HOLD_THRUST_MIN = 1.5;
const HOLD_THRUST_MAX = 5;
// Seconds for hold thrust to build from min to max while held.
const HOLD_RAMP_DURATION = 1;
// Eases thrust to zero as the light nears the peak so it settles in near the top
// rather than slamming against it.
const PEAK_APPROACH = 10;

const THETA = Math.PI * (INCLINATION - 0.5);
const PHI = 2 * Math.PI * (AZIMUTH - 0.5);
const LIGHT_POSITION = new Vector3(
  Math.cos(PHI),
  PEAK_Y_POSITION,
  Math.sin(PHI) * Math.cos(THETA),
);

const progressRange: Clamp = [0, 1];

const progressToPositionYClamp: ClampRanges = {
  input: progressRange,
  output: [BOTTOM_Y_POSITION, PEAK_Y_POSITION],
};

const progressToExposureClamp: ClampRanges = {
  input: progressRange,
  output: [MIN_EXPOSURE, MAX_EXPOSURE],
};

export function Scene() {
  const meshRef = useRef<Mesh<BoxGeometry, ShaderMaterial> | null>(null);

  const isPointerDownRef = useRef(false);
  // Seconds the pointer has been held, used to build hold thrust toward max.
  const holdTimeRef = useRef(0);
  // Start at the peak (fully risen) and let gravity pull it down.
  const progressRef = useRef(1);
  const velocityRef = useRef(0);

  useLayoutEffect(() => {
    LIGHT_POSITION.y = PEAK_Y_POSITION;
    meshRef.current?.material.uniforms.lightPosition.value.copy(LIGHT_POSITION);

    meshRef.current?.scale.setScalar(450_000);
  }, []);

  useEffect(() => {
    const handlePointerDown = () => {
      isPointerDownRef.current = true;
      holdTimeRef.current = 0;
      // Instant upward kick so a single tap pops the light into view; repeated
      // taps stack up to a cap so tapping keeps it rising like a hold.
      velocityRef.current = Math.min(
        CLICK_VELOCITY_CAP,
        Math.max(velocityRef.current, 0) + CLICK_IMPULSE,
      );
    };
    const handlePointerUp = () => {
      isPointerDownRef.current = false;
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, []);

  useFrame((state, delta) => {
    // Clamp delta so a stall (e.g. a backgrounded tab) can't fling the light.
    const dt = Math.min(delta, 0.05);

    let thrust = 0;

    if (isPointerDownRef.current) {
      holdTimeRef.current += dt;

      const ramp = Math.min(1, holdTimeRef.current / HOLD_RAMP_DURATION);

      thrust = HOLD_THRUST_MIN + (HOLD_THRUST_MAX - HOLD_THRUST_MIN) * ramp;
      // Ease thrust to zero near the peak so the light settles in smoothly.
      thrust *= 1 - Math.exp(-PEAK_APPROACH * (1 - progressRef.current));
    }

    // Inertia is represented by velocity, so any change of direction is eased in.
    velocityRef.current += (thrust - GRAVITY) * dt;

    let progress = progressRef.current + velocityRef.current * dt;

    // Avoid accumulating velocity past either end.
    if (progress <= progressRange[0]) {
      progress = progressRange[0];
      velocityRef.current = Math.max(0, velocityRef.current);
    } else if (progress >= progressRange[1]) {
      progress = progressRange[1];
      velocityRef.current = Math.min(0, velocityRef.current);
    }

    progressRef.current = progress;

    LIGHT_POSITION.y = clampNumberRange(progress, progressToPositionYClamp);

    state.gl.toneMappingExposure = clampNumberRange(
      progress,
      progressToExposureClamp,
    );

    meshRef.current?.material.uniforms.lightPosition.value.copy(LIGHT_POSITION);
  });

  return (
    <mesh ref={meshRef}>
      <boxGeometry attach="geometry" args={[1, 1, 1]} />
      <shaderMaterial attach="material" args={[shader]} toneMapped />
    </mesh>
  );
}
