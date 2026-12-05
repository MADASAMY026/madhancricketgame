import * as THREE from 'three';
import { animationManager } from './AnimationManager.js';
import {
  ANIM_STATES,
  STATE_PRIORITY,
  getBlendDuration,
  getLoopMode,
  getStateCategory,
  isLoopOnceClip,
} from './AnimationTransitions.js';

export class PlayerAnimationController {
  constructor(rootBone, headBone = null, neckBone = null) {
    this.rootBone = rootBone;
    this.headBone = headBone;
    this.neckBone = neckBone;
    this.mixer = new THREE.AnimationMixer(rootBone);
    this.actions = new Map();
    this.currentClip = null;
    this.currentAction = null;
    this.currentCategory = ANIM_STATES.IDLE;
    this.lockedUntilDone = false;
    this.timeScale = 1.0;
    this._onFinishedCallback = null;

    this.mixer.addEventListener('finished', (e) => {
      if (e.action === this.currentAction) {
        this.lockedUntilDone = false;
        const cb = this._onFinishedCallback;
        this._onFinishedCallback = null;
        if (cb) cb(this.currentClip);
      }
    });
  }

  getAction(clipName) {
    if (this.actions.has(clipName)) return this.actions.get(clipName);
    const clip = animationManager.getClip(clipName);
    if (!clip) return null;
    const action = this.mixer.clipAction(clip);
    const loopMode = getLoopMode(clipName);
    action.setLoop(loopMode, loopMode === THREE.LoopOnce ? 1 : Infinity);
    action.clampWhenFinished = loopMode === THREE.LoopOnce;
    this.actions.set(clipName, action);
    return action;
  }

  play(clipName, { force = false, fade = null, speed = 1.0, onFinished = null } = {}) {
    if (!clipName) return false;
    const nextCat = getStateCategory(clipName);

    // Priority / interruption check
    if (!force && this.lockedUntilDone) {
      const curPri = STATE_PRIORITY[this.currentCategory] || 1;
      const nextPri = STATE_PRIORITY[nextCat] || 1;
      if (nextPri < curPri) return false;
    }

    if (this.currentClip === clipName && !force && !isLoopOnceClip(clipName)) {
      return true;
    }

    const nextAction = this.getAction(clipName);
    if (!nextAction) return false;

    const fadeDur = fade !== null ? fade : getBlendDuration(this.currentClip, clipName);
    nextAction.enabled = true;
    nextAction.setEffectiveTimeScale(speed * this.timeScale);
    nextAction.setEffectiveWeight(1);
    nextAction.reset();

    if (this.currentAction && this.currentAction !== nextAction) {
      nextAction.play();
      this.currentAction.crossFadeTo(nextAction, fadeDur, true);
    } else {
      nextAction.fadeIn(fadeDur);
      nextAction.play();
    }

    this.currentClip = clipName;
    this.currentAction = nextAction;
    this.currentCategory = nextCat;
    this.lockedUntilDone = isLoopOnceClip(clipName);
    this._onFinishedCallback = onFinished;
    return true;
  }

  setTimeScale(scale = 1.0) {
    this.timeScale = scale;
    this.mixer.timeScale = scale;
  }

  /**
   * Subtle head tracking toward incoming ball without fighting skeletal clip
   */
  trackTarget(worldTargetPos, playerWorldPos, playerYaw = 0, weight = 0.45) {
    if (!this.headBone || !worldTargetPos || !playerWorldPos) return;
    const dx = worldTargetPos.x - playerWorldPos.x;
    const dz = worldTargetPos.z - playerWorldPos.z;
    const dy = worldTargetPos.y - (playerWorldPos.y + 1.55);
    const localAngle = Math.atan2(dx, dz) - playerYaw;
    const clampedYaw = Math.max(-0.55, Math.min(0.55, Math.sin(localAngle)));
    const dist = Math.max(1, Math.hypot(dx, dz));
    const pitch = Math.max(-0.35, Math.min(0.35, -Math.atan2(dy, dist)));

    this.headBone.rotation.y = THREE.MathUtils.lerp(this.headBone.rotation.y, clampedYaw * weight, 0.25);
    this.headBone.rotation.x = THREE.MathUtils.lerp(this.headBone.rotation.x, pitch * weight, 0.25);
  }

  update(dt) {
    this.mixer.update(dt);
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.rootBone);
    this.actions.clear();
  }
}
