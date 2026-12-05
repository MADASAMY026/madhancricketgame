import { animationManager } from './AnimationManager.js';

const WK_CROUCH = {
  hips: { r: [0.38, 0, 0], p: [0, 0.66, 0] },
  spine: { r: [0.35, 0, 0] },
  chest: { r: [0.25, 0, 0] },
  neck: { r: [-0.35, 0, 0] },
  head: { r: [-0.28, 0, 0] },
  thighL: { r: [-0.98, 0, 0.22] },
  shinL: { r: [1.55, 0, 0] },
  footL: { r: [-0.3, 0, 0] },
  thighR: { r: [-0.98, 0, -0.22] },
  shinR: { r: [1.55, 0, 0] },
  footR: { r: [-0.3, 0, 0] },
  upperArmL: { r: [-0.95, 0.25, 0.18] },
  foreArmL: { r: [-0.75, 0, 0] },
  upperArmR: { r: [-0.95, -0.25, -0.18] },
  foreArmR: { r: [-0.75, 0, 0] },
};

function makeWKPose(midPose, dur = 0.5) {
  const bones = {};
  Object.keys(WK_CROUCH).forEach((b) => {
    const a = WK_CROUCH[b];
    const m = midPose[b] || a;
    bones[b] = [
      { t: 0, ...(a.r ? { r: a.r } : {}), ...(a.p ? { p: a.p } : {}) },
      { t: 0.45, ...(m.r ? { r: m.r } : {}), ...(m.p ? { p: m.p } : {}) },
      { t: 1.0, ...(a.r ? { r: a.r } : {}), ...(a.p ? { p: a.p } : {}) },
    ];
  });
  return { duration: dur, bones };
}

const WK_DEFINITIONS = {
  WK_CROUCH_IDLE: {
    duration: 1.4,
    bones: makeWKPose({ hips: { r: [0.39, 0, 0], p: [0, 0.67, 0] } }, 1.4).bones,
  },
  WK_CROUCH_READY: {
    duration: 0.6,
    bones: makeWKPose({ hips: { r: [0.42, 0, 0], p: [0, 0.64, 0] } }, 0.6).bones,
  },
  WK_DIVE_LEFT: makeWKPose({
    hips: { r: [0.35, 0.2, 1.15], p: [0.55, 0.48, 0] },
    upperArmL: { r: [-2.2, 0, 0.35] },
    upperArmR: { r: [-2.1, 0, -0.1] },
  }, 0.58),
  WK_DIVE_RIGHT: makeWKPose({
    hips: { r: [0.35, -0.2, -1.15], p: [-0.55, 0.48, 0] },
    upperArmR: { r: [-2.2, 0, -0.35] },
    upperArmL: { r: [-2.1, 0, 0.1] },
  }, 0.58),
  WK_MOVE_FORWARD: makeWKPose({
    hips: { r: [0.22, 0, 0], p: [0, 0.78, 0.25] },
    thighL: { r: [-0.65, 0, 0.14] },
    shinL: { r: [0.9, 0, 0] },
  }, 0.45),
  WK_CATCH_HIGH: makeWKPose({
    hips: { r: [0.05, 0, 0], p: [0, 0.96, 0] },
    thighL: { r: [-0.15, 0, 0.1] },
    shinL: { r: [0.2, 0, 0] },
    thighR: { r: [-0.15, 0, -0.1] },
    shinR: { r: [0.2, 0, 0] },
    upperArmL: { r: [-2.35, 0.25, 0.15] },
    upperArmR: { r: [-2.35, -0.25, -0.15] },
  }, 0.48),
  WK_CATCH_LOW: makeWKPose({
    hips: { r: [0.55, 0, 0], p: [0, 0.56, 0.1] },
    upperArmL: { r: [-1.45, 0.28, 0.12] },
    upperArmR: { r: [-1.45, -0.28, -0.12] },
    foreArmL: { r: [-0.4, 0, 0] },
    foreArmR: { r: [-0.4, 0, 0] },
  }, 0.46),
  WK_COLLECT: makeWKPose({
    hips: { r: [0.18, 0, 0], p: [0, 0.84, 0] },
    thighL: { r: [-0.25, 0, 0.1] },
    shinL: { r: [0.35, 0, 0] },
    thighR: { r: [-0.25, 0, -0.1] },
    shinR: { r: [0.35, 0, 0] },
    upperArmL: { r: [-1.2, 0.35, 0.1] },
    upperArmR: { r: [-1.2, -0.35, -0.1] },
  }, 0.44),
  WK_STUMPING: makeWKPose({
    hips: { r: [0.32, 0, 0], p: [0, 0.82, 0.28] },
    spine: { r: [0.42, 0, 0] },
    upperArmR: { r: [-1.75, 0, -0.1] },
    foreArmR: { r: [-0.2, 0, 0] },
  }, 0.42),
  WK_STAND_UP: {
    duration: 0.45,
    bones: {
      hips: [{ t: 0, r: [0.38, 0, 0], p: [0, 0.66, 0] }, { t: 1, r: [0.04, 0, 0], p: [0, 0.94, 0] }],
      thighL: [{ t: 0, r: [-0.98, 0, 0.22] }, { t: 1, r: [-0.06, 0, 0.05] }],
      shinL: [{ t: 0, r: [1.55, 0, 0] }, { t: 1, r: [0.1, 0, 0] }],
      thighR: [{ t: 0, r: [-0.98, 0, -0.22] }, { t: 1, r: [-0.06, 0, -0.05] }],
      shinR: [{ t: 0, r: [1.55, 0, 0] }, { t: 1, r: [0.1, 0, 0] }],
    },
  },
};

animationManager.registerClips(WK_DEFINITIONS);
