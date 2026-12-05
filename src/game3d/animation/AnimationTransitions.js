import * as THREE from 'three';

export const ANIM_STATES = {
  IDLE: 'IDLE',
  READY: 'READY',
  WALK: 'WALK',
  RUN: 'RUN',
  SPRINT: 'SPRINT',
  BAT: 'BAT',
  BOWL: 'BOWL',
  CATCH: 'CATCH',
  DIVE: 'DIVE',
  THROW: 'THROW',
  CELEBRATE: 'CELEBRATE',
  FALL: 'FALL',
  RECOVER: 'RECOVER',
};

export const STATE_PRIORITY = {
  IDLE: 1,
  READY: 2,
  WALK: 3,
  RUN: 4,
  SPRINT: 5,
  RECOVER: 6,
  BAT: 8,
  BOWL: 8,
  THROW: 8,
  CATCH: 9,
  DIVE: 10,
  FALL: 10,
  CELEBRATE: 7,
};

const LOOP_ONCE_PREFIXES = [
  'BAT_DEFEND',
  'BAT_STRAIGHT',
  'BAT_COVER',
  'BAT_OFF',
  'BAT_ON',
  'BAT_PULL',
  'BAT_HOOK',
  'BAT_CUT',
  'BAT_SQUARE',
  'BAT_SWEEP',
  'BAT_REVERSE',
  'BAT_LOFTED',
  'BAT_HELICOPTER',
  'BAT_LATE',
  'BAT_MISS',
  'BAT_EDGE',
  'BAT_FOLLOW',
  'BOWL_JUMP',
  'BOWL_LAND',
  'BOWL_RELEASE',
  'BOWL_FOLLOW',
  'BOWL_RECOVER',
  'DIVE_',
  'SLIDING_',
  'PICKUP_',
  'CATCH_',
  'THROW',
  'WK_DIVE',
  'WK_CATCH',
  'WK_COLLECT',
  'WK_STUMPING',
  'WK_STAND_UP',
  'RUN_TURN',
  'RUN_SLIDE',
  'RUN_OUT',
  'RUN_SAFE',
  'BATTER_',
  'UMPIRE_',
];

export function isLoopOnceClip(clipName) {
  return LOOP_ONCE_PREFIXES.some((p) => clipName.startsWith(p));
}

export function getStateCategory(clipName) {
  if (!clipName) return ANIM_STATES.IDLE;
  if (clipName.startsWith('BAT_IDLE') || clipName === 'FIELD_IDLE' || clipName === 'BOWL_IDLE' || clipName === 'WK_CROUCH_IDLE') {
    return ANIM_STATES.IDLE;
  }
  if (clipName.startsWith('BAT_READY') || clipName === 'FIELD_ALERT' || clipName === 'WK_CROUCH_READY' || clipName === 'BOWL_PREP') {
    return ANIM_STATES.READY;
  }
  if (clipName.startsWith('BAT_')) return ANIM_STATES.BAT;
  if (clipName === 'BOWL_RUNUP' || clipName === 'BOWL_ACCEL' || clipName === 'RUN_START' || clipName === 'RUN_SPRINT' || clipName === 'SPRINT') {
    return ANIM_STATES.SPRINT;
  }
  if (clipName === 'JOG' || clipName === 'SIDE_SHUFFLE' || clipName === 'WK_MOVE_FORWARD') return ANIM_STATES.RUN;
  if (clipName === 'WALK') return ANIM_STATES.WALK;
  if (clipName.startsWith('BOWL_')) return ANIM_STATES.BOWL;
  if (clipName.includes('DIVE') || clipName.startsWith('SLIDING_')) return ANIM_STATES.DIVE;
  if (clipName.includes('CATCH') || clipName.startsWith('PICKUP_') || clipName === 'WK_COLLECT' || clipName === 'WK_STUMPING') {
    return ANIM_STATES.CATCH;
  }
  if (clipName === 'THROW') return ANIM_STATES.THROW;
  if (clipName.startsWith('CELEBRATE_') || clipName.startsWith('UMPIRE_') || clipName.startsWith('BATTER_')) {
    return ANIM_STATES.CELEBRATE;
  }
  if (clipName === 'RUN_OUT_REACT') return ANIM_STATES.FALL;
  if (clipName.includes('RECOVER') || clipName === 'WK_STAND_UP' || clipName === 'RUN_SAFE_ENTRY') return ANIM_STATES.RECOVER;
  return ANIM_STATES.IDLE;
}

export function getBlendDuration(fromClip, toClip) {
  const toCat = getStateCategory(toClip);
  if (toCat === ANIM_STATES.BAT || toCat === ANIM_STATES.DIVE || toCat === ANIM_STATES.CATCH) return 0.09;
  if (toCat === ANIM_STATES.BOWL || toCat === ANIM_STATES.THROW) return 0.14;
  if (fromClip && fromClip.startsWith('BAT_') && toClip.startsWith('BAT_')) return 0.12;
  return 0.2;
}

export function getLoopMode(clipName) {
  return isLoopOnceClip(clipName) ? THREE.LoopOnce : THREE.LoopRepeat;
}
