import { animationManager } from './AnimationManager.js';

// Right-handed batting stance base pose (chest open toward off-side, left shoulder toward bowler, head turned toward bowler)
const STANCE = {
  hips: { r: [0.08, -1.28, 0], p: [0, 0.91, 0] },
  spine: { r: [0.16, 0.08, 0.04] },
  chest: { r: [0.12, 0.12, 0.04] },
  neck: { r: [-0.08, 0.5, 0] },
  head: { r: [-0.05, 0.56, 0] },
  upperArmL: { r: [-0.42, 0.28, 0.25] },
  foreArmL: { r: [-0.85, 0, -0.15] },
  handL: { r: [0.1, 0, -0.2] },
  upperArmR: { r: [-0.52, -0.18, -0.22] },
  foreArmR: { r: [-0.78, 0, 0.15] },
  handR: { r: [-0.15, 0.1, 0.18] },
  thighL: { r: [-0.24, 0, 0.12] },
  shinL: { r: [0.34, 0, 0] },
  footL: { r: [-0.1, 0, 0] },
  thighR: { r: [-0.18, 0, -0.12] },
  shinR: { r: [0.28, 0, 0] },
  footR: { r: [-0.1, 0, 0] },
};

function makePoseTrack(poseA, poseB, poseC = null) {
  const bones = {};
  const keys = new Set([...Object.keys(poseA), ...Object.keys(poseB), ...(poseC ? Object.keys(poseC) : [])]);
  keys.forEach((b) => {
    const kfs = [];
    const a = poseA[b] || STANCE[b];
    const m = poseB[b] || a;
    const c = poseC ? poseC[b] || a : a;
    if (a) kfs.push({ t: 0, ...(a.r ? { r: a.r } : {}), ...(a.p ? { p: a.p } : {}) });
    if (m) kfs.push({ t: poseC ? 0.45 : 0.5, ...(m.r ? { r: m.r } : {}), ...(m.p ? { p: m.p } : {}) });
    if (c) kfs.push({ t: 1.0, ...(c.r ? { r: c.r } : {}), ...(c.p ? { p: c.p } : {}) });
    bones[b] = kfs;
  });
  return bones;
}

const SHOT_DEFINITIONS = {
  BAT_IDLE: {
    duration: 1.6,
    bones: makePoseTrack(STANCE, {
      ...STANCE,
      hips: { r: [0.09, -1.28, 0], p: [0, 0.90, 0] },
      upperArmL: { r: [-0.46, 0.28, 0.26] },
      upperArmR: { r: [-0.56, -0.18, -0.22] },
    }),
  },

  BAT_READY: {
    duration: 0.6,
    bones: makePoseTrack(STANCE, {
      ...STANCE,
      hips: { r: [0.14, -1.22, 0], p: [0, 0.87, 0] },
      upperArmL: { r: [-0.62, 0.22, 0.28] },
      upperArmR: { r: [-0.74, -0.18, -0.24] },
      thighL: { r: [-0.34, 0, 0.14] },
      shinL: { r: [0.52, 0, 0] },
      thighR: { r: [-0.26, 0, -0.14] },
      shinR: { r: [0.42, 0, 0] },
    }),
  },

  BAT_DEFEND_FRONT: {
    duration: 0.52,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.22, -1.1, 0], p: [0, 0.84, 0.14] },
        spine: { r: [0.28, 0.15, 0] },
        chest: { r: [0.22, 0.12, 0] },
        upperArmL: { r: [-1.05, 0.15, 0.15] },
        foreArmL: { r: [-0.55, 0, 0] },
        upperArmR: { r: [-0.92, -0.1, -0.15] },
        foreArmR: { r: [-0.65, 0, 0] },
        thighL: { r: [-0.68, 0, 0.08] },
        shinL: { r: [0.85, 0, 0] },
        thighR: { r: [0.24, 0, -0.08] },
        shinR: { r: [0.15, 0, 0] },
      },
      STANCE
    ),
  },

  BAT_DEFEND_BACK: {
    duration: 0.52,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.06, -1.32, 0], p: [0, 0.9, -0.16] },
        spine: { r: [0.14, 0.05, 0] },
        upperArmL: { r: [-0.85, 0.2, 0.18] },
        foreArmL: { r: [-0.85, 0, 0] },
        upperArmR: { r: [-0.78, -0.15, -0.15] },
        thighL: { r: [-0.1, 0, 0.1] },
        thighR: { r: [-0.42, 0, -0.12] },
        shinR: { r: [0.62, 0, 0] },
      },
      STANCE
    ),
  },

  BAT_STRAIGHT_DRIVE: {
    duration: 0.56,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.18, -0.92, 0], p: [0, 0.85, 0.18] },
        spine: { r: [0.24, 0.22, 0] },
        chest: { r: [0.18, 0.28, 0.06] },
        upperArmL: { r: [-1.55, 0.15, 0.2] },
        foreArmL: { r: [-0.28, 0, 0] },
        upperArmR: { r: [-1.42, -0.12, -0.18] },
        foreArmR: { r: [-0.35, 0, 0] },
        handR: { r: [0.35, 0, 0.1] },
        thighL: { r: [-0.72, 0, 0.08] },
        shinL: { r: [0.88, 0, 0] },
        thighR: { r: [0.28, 0, -0.06] },
      },
      STANCE
    ),
  },

  BAT_COVER_DRIVE: {
    duration: 0.58,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.2, -0.78, -0.08], p: [0.12, 0.83, 0.16] },
        spine: { r: [0.26, 0.35, -0.08] },
        chest: { r: [0.22, 0.42, -0.1] },
        upperArmL: { r: [-1.52, 0.48, 0.35] },
        foreArmL: { r: [-0.25, 0, 0] },
        upperArmR: { r: [-1.38, 0.32, -0.25] },
        foreArmR: { r: [-0.3, 0, 0] },
        handR: { r: [0.32, 0.25, 0.15] },
        thighL: { r: [-0.75, 0.22, 0.14] },
        shinL: { r: [0.92, 0, 0] },
        thighR: { r: [0.3, 0, -0.1] },
      },
      STANCE
    ),
  },

  BAT_OFF_DRIVE: {
    duration: 0.56,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.18, -0.84, -0.04], p: [0.08, 0.84, 0.18] },
        spine: { r: [0.25, 0.3, -0.05] },
        chest: { r: [0.2, 0.34, -0.06] },
        upperArmL: { r: [-1.58, 0.32, 0.28] },
        upperArmR: { r: [-1.45, 0.16, -0.22] },
        foreArmL: { r: [-0.22, 0, 0] },
        foreArmR: { r: [-0.28, 0, 0] },
        thighL: { r: [-0.72, 0.12, 0.1] },
        shinL: { r: [0.88, 0, 0] },
        thighR: { r: [0.28, 0, -0.08] },
      },
      STANCE
    ),
  },

  BAT_ON_DRIVE: {
    duration: 0.56,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.18, -1.08, 0.05], p: [-0.08, 0.85, 0.18] },
        spine: { r: [0.22, -0.22, 0.08] },
        chest: { r: [0.16, -0.3, 0.08] },
        upperArmL: { r: [-1.45, -0.22, 0.18] },
        upperArmR: { r: [-1.55, -0.38, -0.15] },
        foreArmL: { r: [-0.35, 0, 0] },
        foreArmR: { r: [-0.3, 0, 0] },
        handR: { r: [0.25, -0.35, 0] },
        thighL: { r: [-0.66, -0.15, 0.08] },
        shinL: { r: [0.82, 0, 0] },
        thighR: { r: [0.24, 0, -0.08] },
      },
      STANCE
    ),
  },

  BAT_PULL: {
    duration: 0.52,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [-0.04, -0.52, 0.12], p: [0, 0.92, -0.12] },
        spine: { r: [0.05, -0.62, 0.16] },
        chest: { r: [0.04, -0.75, 0.18] },
        upperArmL: { r: [-1.35, -0.65, 0.95] },
        foreArmL: { r: [-0.65, 0, 0] },
        upperArmR: { r: [-1.45, -0.75, 0.35] },
        foreArmR: { r: [-0.55, 0, 0] },
        thighL: { r: [-0.35, -0.25, 0.2] },
        shinL: { r: [0.42, 0, 0] },
        thighR: { r: [-0.32, 0, -0.18] },
        shinR: { r: [0.5, 0, 0] },
      },
      STANCE
    ),
  },

  BAT_HOOK: {
    duration: 0.54,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [-0.14, -0.44, 0.16], p: [0, 0.91, -0.15] },
        spine: { r: [-0.12, -0.72, 0.2] },
        chest: { r: [-0.12, -0.82, 0.22] },
        upperArmL: { r: [-1.68, -0.72, 1.05] },
        upperArmR: { r: [-1.75, -0.82, 0.4] },
        foreArmL: { r: [-0.55, 0, 0] },
        foreArmR: { r: [-0.5, 0, 0] },
        thighL: { r: [-0.45, -0.2, 0.2] },
        thighR: { r: [-0.38, 0, -0.15] },
        shinR: { r: [0.58, 0, 0] },
      },
      STANCE
    ),
  },

  BAT_CUT: {
    duration: 0.5,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.08, -1.48, -0.1], p: [0.08, 0.89, -0.12] },
        spine: { r: [0.16, 0.45, -0.12] },
        chest: { r: [0.14, 0.55, -0.14] },
        upperArmL: { r: [-0.95, 0.65, 0.85] },
        foreArmL: { r: [-0.45, 0, 0] },
        upperArmR: { r: [-1.05, 0.55, -0.65] },
        foreArmR: { r: [-0.4, 0, 0] },
        thighR: { r: [-0.4, 0, -0.15] },
        shinR: { r: [0.56, 0, 0] },
      },
      STANCE
    ),
  },

  BAT_SQUARE_CUT: {
    duration: 0.5,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.1, -1.56, -0.14], p: [0.1, 0.87, -0.14] },
        spine: { r: [0.18, 0.52, -0.16] },
        chest: { r: [0.16, 0.64, -0.18] },
        upperArmL: { r: [-1.05, 0.78, 0.95] },
        upperArmR: { r: [-1.12, 0.68, -0.78] },
        foreArmL: { r: [-0.35, 0, 0] },
        foreArmR: { r: [-0.35, 0, 0] },
        thighR: { r: [-0.46, 0, -0.18] },
        shinR: { r: [0.64, 0, 0] },
      },
      STANCE
    ),
  },

  BAT_SWEEP: {
    duration: 0.58,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.28, -0.82, 0.14], p: [0, 0.62, 0.22] },
        spine: { r: [0.3, -0.35, 0.15] },
        chest: { r: [0.22, -0.55, 0.18] },
        upperArmL: { r: [-1.18, -0.62, 0.7] },
        upperArmR: { r: [-1.25, -0.72, 0.25] },
        foreArmL: { r: [-0.55, 0, 0] },
        foreArmR: { r: [-0.5, 0, 0] },
        thighL: { r: [-0.95, 0, 0.1] },
        shinL: { r: [1.35, 0, 0] },
        thighR: { r: [0.55, 0, -0.1] },
        shinR: { r: [1.55, 0, 0] },
      },
      STANCE
    ),
  },

  BAT_REVERSE_SWEEP: {
    duration: 0.58,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.28, -1.65, -0.14], p: [0.06, 0.62, 0.2] },
        spine: { r: [0.3, 0.45, -0.15] },
        chest: { r: [0.22, 0.62, -0.18] },
        upperArmL: { r: [-1.15, 0.65, 0.45] },
        upperArmR: { r: [-1.22, 0.7, -0.55] },
        foreArmL: { r: [-0.55, 0, 0] },
        foreArmR: { r: [-0.5, 0, 0] },
        thighL: { r: [-0.95, 0, 0.1] },
        shinL: { r: [1.35, 0, 0] },
        thighR: { r: [0.55, 0, -0.1] },
        shinR: { r: [1.55, 0, 0] },
      },
      STANCE
    ),
  },

  BAT_LOFTED_DRIVE: {
    duration: 0.62,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.1, -0.82, 0], p: [0, 0.9, 0.2] },
        spine: { r: [-0.08, 0.26, 0] },
        chest: { r: [-0.14, 0.34, 0.08] },
        upperArmL: { r: [-2.25, 0.22, 0.3] },
        foreArmL: { r: [-0.22, 0, 0] },
        upperArmR: { r: [-2.18, -0.18, -0.25] },
        foreArmR: { r: [-0.28, 0, 0] },
        handR: { r: [0.42, 0, 0.1] },
        thighL: { r: [-0.62, 0, 0.08] },
        shinL: { r: [0.76, 0, 0] },
        thighR: { r: [0.26, 0, -0.06] },
      },
      STANCE
    ),
  },

  BAT_HELICOPTER: {
    duration: 0.64,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.14, -0.55, 0.1], p: [0, 0.88, 0.12] },
        spine: { r: [-0.06, -0.75, 0.18] },
        chest: { r: [-0.12, -0.95, 0.22] },
        upperArmL: { r: [-2.05, -0.85, 0.72] },
        upperArmR: { r: [-2.15, -0.95, 0.35] },
        foreArmL: { r: [-0.42, 0, 0] },
        foreArmR: { r: [-0.38, 0, 0] },
        handR: { r: [0.6, -0.65, 0.35] },
        thighL: { r: [-0.48, -0.15, 0.15] },
        shinL: { r: [0.6, 0, 0] },
        thighR: { r: [-0.28, 0, -0.14] },
      },
      STANCE
    ),
  },

  BAT_LATE: {
    duration: 0.48,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.14, -1.25, 0], p: [0, 0.88, 0.02] },
        spine: { r: [0.2, 0.12, 0] },
        upperArmL: { r: [-0.95, 0.2, 0.22] },
        upperArmR: { r: [-0.92, -0.15, -0.2] },
        foreArmL: { r: [-0.68, 0, 0] },
        foreArmR: { r: [-0.65, 0, 0] },
      },
      STANCE
    ),
  },

  BAT_MISS: {
    duration: 0.54,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.24, -1.02, -0.08], p: [0.06, 0.84, 0.16] },
        spine: { r: [0.34, 0.28, -0.06] },
        chest: { r: [0.28, 0.36, -0.08] },
        upperArmL: { r: [-1.42, 0.4, 0.32] },
        upperArmR: { r: [-1.36, 0.2, -0.28] },
        thighL: { r: [-0.68, 0, 0.1] },
        shinL: { r: [0.85, 0, 0] },
      },
      STANCE
    ),
  },

  BAT_EDGE: {
    duration: 0.46,
    bones: makePoseTrack(
      STANCE,
      {
        hips: { r: [0.16, -1.2, -0.06], p: [0.04, 0.87, 0.08] },
        spine: { r: [0.24, 0.25, -0.1] },
        upperArmL: { r: [-1.1, 0.38, 0.42] },
        upperArmR: { r: [-1.05, 0.25, -0.35] },
        handR: { r: [0.25, 0.45, 0.2] },
      },
      STANCE
    ),
  },

  BAT_FOLLOW_THROUGH: {
    duration: 0.55,
    bones: makePoseTrack(
      {
        ...STANCE,
        hips: { r: [0.1, -0.78, 0], p: [0, 0.89, 0.14] },
        chest: { r: [-0.1, 0.35, 0.08] },
        upperArmL: { r: [-2.2, 0.25, 0.3] },
        upperArmR: { r: [-2.1, -0.15, -0.25] },
      },
      STANCE
    ),
  },
};

animationManager.registerClips(SHOT_DEFINITIONS);

export function mapShotNameToClip(shotName = '', timingLabel = 'GOOD', isEdge = false) {
  if (isEdge) return 'BAT_EDGE';
  if (timingLabel === 'MISS') return 'BAT_MISS';
  if (timingLabel === 'LATE') return 'BAT_LATE';
  const s = shotName.toLowerCase();
  if (s.includes('defense') || s.includes('defend')) return s.includes('back') ? 'BAT_DEFEND_BACK' : 'BAT_DEFEND_FRONT';
  if (s.includes('reverse')) return 'BAT_REVERSE_SWEEP';
  if (s.includes('sweep')) return 'BAT_SWEEP';
  if (s.includes('helicopter')) return 'BAT_HELICOPTER';
  if (s.includes('hook')) return 'BAT_HOOK';
  if (s.includes('pull')) return 'BAT_PULL';
  if (s.includes('square')) return 'BAT_SQUARE_CUT';
  if (s.includes('cut') || s.includes('glance')) return 'BAT_CUT';
  if (s.includes('lofted')) return 'BAT_LOFTED_DRIVE';
  if (s.includes('cover')) return 'BAT_COVER_DRIVE';
  if (s.includes('off')) return 'BAT_OFF_DRIVE';
  if (s.includes('on drive') || s.includes('flick')) return 'BAT_ON_DRIVE';
  return 'BAT_STRAIGHT_DRIVE';
}
