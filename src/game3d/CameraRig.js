import * as THREE from 'three';

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'BROADCAST';
    this.targetPos = new THREE.Vector3(0.35, 4.2, -18.8);
    this.targetLook = new THREE.Vector3(0, 0.85, 8.8);
    this.currentLook = new THREE.Vector3(0, 0.85, 8.8);
    this.camera.position.copy(this.targetPos);
    this.camera.lookAt(this.currentLook);

    // Replay ring buffer (stores last ~2.5s of ball/player snapshots)
    this.replayBuffer = [];
    this.maxBufferFrames = 140;
    this.replaying = false;
    this.replayIdx = 0;
  }

  setBroadcastBowlerEnd() {
    this.mode = 'BROADCAST';
    this.targetPos.set(0.35, 4.2, -18.8);
    this.targetLook.set(0, 0.85, 8.8);
  }

  setBowlerEndTight() {
    this.mode = 'BOWLER_END';
    this.targetPos.set(-0.5, 2.4, -14.0);
    this.targetLook.set(0, 0.9, 9.2);
  }

  setBattingCloseView() {
    this.mode = 'BATTING_CLOSE';
    this.targetPos.set(0.45, 2.55, 13.8);
    this.targetLook.set(0, 0.9, -4.0);
  }

  setBowlRunupFollow(bowlerPos) {
    this.mode = 'BOWL_RUNUP';
    this.targetPos.set(bowlerPos.x + 1.8, 2.8, bowlerPos.z - 5.0);
    this.targetLook.set(0, 1.0, 8.5);
  }

  setBowlingMarkerView() {
    this.mode = 'BOWL_AIM';
    this.targetPos.set(0, 5.8, -19.5);
    this.targetLook.set(0, 0.3, 6.5);
  }

  followBall(ballPos) {
    this.mode = 'BALL_FOLLOW';
    const dist = Math.hypot(ballPos.x, ballPos.z);
    if (dist > 54) {
      this.mode = 'BOUNDARY_CAM';
    }
    const camDist = Math.max(11, Math.min(26, dist * 0.42 + 11));
    const angle = Math.atan2(ballPos.x, ballPos.z);
    this.targetPos.set(
      ballPos.x - Math.sin(angle) * camDist * 0.55,
      Math.max(4.2, ballPos.y + 5.2),
      ballPos.z - Math.cos(angle) * camDist * 0.55
    );
    this.targetLook.set(ballPos.x, Math.max(0.5, ballPos.y * 0.6), ballPos.z);
  }

  setCatchView(fielderPos) {
    this.mode = 'CATCH_CAM';
    this.targetPos.set(fielderPos.x * 0.78, 2.4, fielderPos.z * 0.78);
    this.targetLook.set(fielderPos.x, 1.2, fielderPos.z);
  }

  setWicketCelebration(endZ = 10.06) {
    this.mode = 'WICKET_CAM';
    this.targetPos.set(3.4, 2.1, endZ + 3.8);
    this.targetLook.set(0, 0.7, endZ);
  }

  setCelebrationOrbit(focusPos, t = 0) {
    this.mode = 'CELEBRATION_CAM';
    const a = t * 0.8;
    this.targetPos.set(focusPos.x + Math.sin(a) * 5.2, 2.3, focusPos.z + Math.cos(a) * 5.2);
    this.targetLook.set(focusPos.x, 1.1, focusPos.z);
  }

  setReplayAngle(ballPos) {
    this.mode = 'REPLAY_CAM';
    this.targetPos.set(4.5, 2.2, 12.2);
    this.targetLook.set(ballPos.x, Math.max(0.4, ballPos.y), ballPos.z);
  }

  clearReplayBuffer() {
    this.replayBuffer.length = 0;
    this.replaying = false;
    this.replayIdx = 0;
  }

  recordReplayFrame(ballPos, strikerPos, bowlerPos) {
    if (this.replaying) return;
    this.replayBuffer.push({
      bx: ballPos.x,
      by: ballPos.y,
      bz: ballPos.z,
      sx: strikerPos.x,
      sz: strikerPos.z,
      bwz: bowlerPos.z,
    });
    if (this.replayBuffer.length > this.maxBufferFrames) {
      this.replayBuffer.shift();
    }
  }

  startSlowMoReplay() {
    if (this.replayBuffer.length < 18) return false;
    this.replaying = true;
    this.replayIdx = 0;
    return true;
  }

  stepReplay(dt) {
    if (!this.replaying) return null;
    this.replayIdx += dt * 22; // ~0.36x slow-motion playback
    const idx = Math.floor(this.replayIdx);
    if (idx >= this.replayBuffer.length) {
      this.replaying = false;
      return null;
    }
    const frame = this.replayBuffer[idx];
    this.setReplayAngle({ x: frame.bx, y: frame.by, z: frame.bz });
    return frame;
  }

  update(dt) {
    const lerpSpeed = this.mode === 'BALL_FOLLOW' || this.mode === 'REPLAY_CAM' ? 6.0 : 4.2;
    const t = 1 - Math.exp(-lerpSpeed * dt);

    // Clamp target position inside stadium bowl and above ground to avoid clipping
    this.targetPos.y = Math.max(1.0, this.targetPos.y);
    const r = Math.hypot(this.targetPos.x, this.targetPos.z);
    if (r > 70) {
      const s = 70 / r;
      this.targetPos.x *= s;
      this.targetPos.z *= s;
    }

    this.camera.position.lerp(this.targetPos, t);
    this.currentLook.lerp(this.targetLook, t);
    this.camera.lookAt(this.currentLook);
  }
}
