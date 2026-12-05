import { animationManager } from './AnimationManager.js';

const BOWL_BASE = {
  hips: { r: [0.05, 0, 0], p: [0, 0.93, 0] },
  spine: { r: [0.08, 0, 0] },
  chest: { r: [0.05, 0, 0] },
  neck: { r: [-0.04, 0, 0] },
  head: { r: [-0.04, 0, 0] },
  upperArmL: { r: [-0.25, 0, 0.14] },
  foreArmL: { r: [-0.45, 0, 0] },
  upperArmR: { r: [-0.35, 0, -0.14] },
  foreArmR: { r: [-0.85, 0, 0] },
  thighL: { r: [-0.06, 0, 0.04] },
  shinL: { r: [0.1, 0, 0] },
  thighR: { r: [-0.06, 0, -0.04] },
  shinR: { r: [0.1, 0, 0] },
};

function makeLoopRun(strideAmp = 0.72, lean = 0.18, dur = 0.46) {
  return {
    duration: dur,
    bones: {
      hips: [
        { t: 0, r: [lean * 0.4, 0.08, 0], p: [0, 0.92, 0] },
        { t: 0.25, r: [lean * 0.4, 0, 0], p: [0, 0.96, 0] },
        { t: 0.5, r: [lean * 0.4, -0.08, 0], p: [0, 0.92, 0] },
        { t: 0.75, r: [lean * 0.4, 0, 0], p: [0, 0.96, 0] },
        { t: 1.0, r: [lean * 0.4, 0.08, 0], p: [0, 0.92, 0] },
      ],
      spine: [{ t: 0, r: [lean, 0, 0] }, { t: 1, r: [lean, 0, 0] }],
      thighL: [
        { t: 0, r: [-strideAmp, 0, 0.04] },
        { t: 0.5, r: [strideAmp * 0.75, 0, 0.04] },
        { t: 1.0, r: [-strideAmp, 0, 0.04] },
      ],
      shinL: [
        { t: 0, r: [0.45, 0, 0] },
        { t: 0.25, r: [0.22, 0, 0] },
        { t: 0.5, r: [0.95, 0, 0] },
        { t: 1.0, r: [0.45, 0, 0] },
      ],
      thighR: [
        { t: 0, r: [strideAmp * 0.75, 0, -0.04] },
        { t: 0.5, r: [-strideAmp, 0, -0.04] },
        { t: 1.0, r: [strideAmp * 0.75, 0, -0.04] },
      ],
      shinR: [
        { t: 0, r: [0.95, 0, 0] },
        { t: 0.5, r: [0.45, 0, 0] },
        { t: 0.75, r: [0.22, 0, 0] },
        { t: 1.0, r: [0.95, 0, 0] },
      ],
      upperArmL: [
        { t: 0, r: [strideAmp * 0.7, 0, 0.14] },
        { t: 0.5, r: [-strideAmp * 0.85, 0, 0.14] },
        { t: 1.0, r: [strideAmp * 0.7, 0, 0.14] },
      ],
      foreArmL: [{ t: 0, r: [-1.1, 0, 0] }, { t: 1, r: [-1.1, 0, 0] }],
      upperArmR: [
        { t: 0, r: [-strideAmp * 0.85, 0, -0.14] },
        { t: 0.5, r: [strideAmp * 0.7, 0, -0.14] },
        { t: 1.0, r: [-strideAmp * 0.85, 0, -0.14] },
      ],
      foreArmR: [{ t: 0, r: [-1.1, 0, 0] }, { t: 1, r: [-1.1, 0, 0] }],
    },
  };
}

function makeDeliveryRelease(armTiltZ = -0.12, armPeak = -2.95, dur = 0.52) {
  return {
    duration: dur,
    bones: {
      hips: [
        { t: 0, r: [0.1, -0.75, 0], p: [0, 0.98, 0] },
        { t: 0.45, r: [0.22, -0.15, 0.08], p: [0, 0.88, 0] },
        { t: 1.0, r: [0.3, 0.45, 0], p: [0, 0.9, 0] },
      ],
      spine: [
        { t: 0, r: [0.1, -0.25, 0.1] },
        { t: 0.45, r: [0.26, 0.15, 0.12] },
        { t: 1.0, r: [0.32, 0.35, 0.05] },
      ],
      upperArmR: [
        { t: 0, r: [0.95, 0, armTiltZ] },
        { t: 0.25, r: [2.4, 0, armTiltZ * 1.4] },
        { t: 0.5, r: [armPeak, 0, armTiltZ] },
        { t: 0.8, r: [-1.2, 0.25, 0.2] },
        { t: 1.0, r: [0.4, 0.3, 0.25] },
      ],
      foreArmR: [
        { t: 0, r: [-0.25, 0, 0] },
        { t: 0.5, r: [-0.08, 0, 0] },
        { t: 1.0, r: [-0.55, 0, 0] },
      ],
      upperArmL: [
        { t: 0, r: [-1.8, 0, 0.25] },
        { t: 0.5, r: [-0.4, 0.2, 0.35] },
        { t: 1.0, r: [0.55, 0, 0.3] },
      ],
      foreArmL: [
        { t: 0, r: [-0.3, 0, 0] },
        { t: 0.6, r: [-1.1, 0, 0] },
        { t: 1.0, r: [-0.75, 0, 0] },
      ],
      thighL: [
        { t: 0, r: [-0.65, 0, 0.1] },
        { t: 0.45, r: [-0.72, 0, 0.08] },
        { t: 1.0, r: [0.45, 0, 0.06] },
      ],
      shinL: [
        { t: 0, r: [0.45, 0, 0] },
        { t: 0.45, r: [0.35, 0, 0] },
        { t: 1.0, r: [0.55, 0, 0] },
      ],
      thighR: [
        { t: 0, r: [0.35, 0, -0.08] },
        { t: 0.45, r: [0.45, 0, -0.08] },
        { t: 1.0, r: [-0.55, 0, -0.08] },
      ],
    },
  };
}

const BOWL_DEFINITIONS = {
  BOWL_IDLE: {
    duration: 1.4,
    bones: {
      hips: [{ t: 0, r: BOWL_BASE.hips.r, p: [0, 0.93, 0] }, { t: 0.5, r: BOWL_BASE.hips.r, p: [0, 0.94, 0] }, { t: 1, r: BOWL_BASE.hips.r, p: [0, 0.93, 0] }],
      upperArmR: [{ t: 0, r: [-0.35, 0, -0.14] }, { t: 1, r: [-0.35, 0, -0.14] }],
      foreArmR: [{ t: 0, r: [-0.85, 0, 0] }, { t: 1, r: [-0.85, 0, 0] }],
    },
  },
  BOWL_PREP: {
    duration: 0.5,
    bones: {
      hips: [{ t: 0, r: [0.06, 0, 0], p: [0, 0.93, 0] }, { t: 1, r: [0.14, 0, 0], p: [0, 0.91, 0] }],
      upperArmR: [{ t: 0, r: [-0.35, 0, -0.14] }, { t: 1, r: [-0.75, 0, -0.18] }],
      foreArmR: [{ t: 0, r: [-0.85, 0, 0] }, { t: 1, r: [-1.1, 0, 0] }],
    },
  },
  BOWL_RUNUP: makeLoopRun(0.55, 0.14, 0.52),
  BOWL_ACCEL: makeLoopRun(0.82, 0.24, 0.38),
  BOWL_JUMP: {
    duration: 0.28,
    bones: {
      hips: [{ t: 0, r: [0.12, -0.35, 0], p: [0, 0.93, 0] }, { t: 0.5, r: [0.05, -0.82, 0], p: [0, 1.16, 0] }, { t: 1, r: [0.1, -0.78, 0], p: [0, 0.96, 0] }],
      upperArmL: [{ t: 0, r: [-0.6, 0, 0.2] }, { t: 1, r: [-1.75, 0, 0.25] }],
      upperArmR: [{ t: 0, r: [0.3, 0, -0.2] }, { t: 1, r: [0.95, 0, -0.22] }],
      thighL: [{ t: 0, r: [-0.4, 0, 0] }, { t: 1, r: [-0.65, 0, 0.08] }],
    },
  },
  BOWL_LAND: makeDeliveryRelease(-0.14, -2.95, 0.35),
  BOWL_RELEASE_FAST: makeDeliveryRelease(-0.12, -3.05, 0.48),
  BOWL_RELEASE_SWING: makeDeliveryRelease(-0.28, -2.9, 0.5),
  BOWL_RELEASE_YORKER: makeDeliveryRelease(-0.08, -3.15, 0.48),
  BOWL_RELEASE_BOUNCER: makeDeliveryRelease(-0.18, -2.85, 0.5),
  BOWL_RELEASE_SLOWER: makeDeliveryRelease(-0.16, -2.75, 0.58),
  BOWL_RELEASE_OFFSPIN: makeDeliveryRelease(-0.42, -2.55, 0.54),
  BOWL_RELEASE_LEGSPIN: makeDeliveryRelease(-0.55, -2.45, 0.54),
  BOWL_RELEASE_GOOGLY: makeDeliveryRelease(-0.48, -2.5, 0.54),
  BOWL_RELEASE_ARMBALL: makeDeliveryRelease(-0.26, -2.65, 0.5),
  BOWL_FOLLOW_THROUGH: {
    duration: 0.5,
    bones: {
      hips: [{ t: 0, r: [0.28, 0.42, 0], p: [0, 0.9, 0] }, { t: 1, r: [0.12, 0, 0], p: [0, 0.93, 0] }],
      upperArmR: [{ t: 0, r: [0.4, 0.3, 0.25] }, { t: 1, r: [-0.2, 0, -0.14] }],
      thighR: [{ t: 0, r: [-0.55, 0, -0.08] }, { t: 1, r: [-0.08, 0, -0.05] }],
    },
  },
  BOWL_RECOVER: {
    duration: 0.4,
    bones: {
      hips: [{ t: 0, r: [0.12, 0, 0], p: [0, 0.93, 0] }, { t: 1, r: [0.05, 0, 0], p: [0, 0.93, 0] }],
    },
  },
};

animationManager.registerClips(BOWL_DEFINITIONS);

export function mapDeliveryToClip(deliveryId = 'FAST') {
  const id = String(deliveryId).toUpperCase();
  if (id.includes('INSWING') || id.includes('OUTSWING')) return 'BOWL_RELEASE_SWING';
  if (id === 'YORKER') return 'BOWL_RELEASE_YORKER';
  if (id === 'BOUNCER') return 'BOWL_RELEASE_BOUNCER';
  if (id === 'SLOWER') return 'BOWL_RELEASE_SLOWER';
  if (id === 'OFFSPIN') return 'BOWL_RELEASE_OFFSPIN';
  if (id === 'LEGSPIN') return 'BOWL_RELEASE_LEGSPIN';
  if (id === 'GOOGLY') return 'BOWL_RELEASE_GOOGLY';
  if (id === 'ARMBALL') return 'BOWL_RELEASE_ARMBALL';
  return 'BOWL_RELEASE_FAST';
}
