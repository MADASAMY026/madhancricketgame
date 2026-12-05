import * as THREE from 'three';
import { STRIKER_CREASE_Z } from './BallPhysics.js';

const BOWLER_CREASE_Z = -8.84;

export class RunningController {
  constructor() {
    this.runsCompleted = 0;
    this.isRunning = false;
    this.cancelRequested = false;
    this.strikerZ = STRIKER_CREASE_Z;
    this.nonStrikerZ = BOWLER_CREASE_Z;
    this.strikerDir = -1;
    this.maxSprintSpeed = 7.0;
    this.currentSpeed = 0;
  }

  reset() {
    this.runsCompleted = 0;
    this.isRunning = false;
    this.cancelRequested = false;
    this.strikerZ = STRIKER_CREASE_Z;
    this.nonStrikerZ = BOWLER_CREASE_Z;
    this.strikerDir = -1;
    this.currentSpeed = 0;
  }

  callRun() {
    if (!this.isRunning) {
      this.isRunning = true;
      this.cancelRequested = false;
      this.currentSpeed = 2.6;
    }
  }

  cancelRun() {
    if (this.isRunning) {
      this.cancelRequested = true;
    }
  }

  update(dt, strikerRig, nonStrikerRig) {
    if (!this.isRunning) {
      strikerRig.group.position.z = this.strikerZ;
      nonStrikerRig.group.position.z = this.nonStrikerZ;
      return;
    }

    // Smooth running acceleration
    this.currentSpeed = THREE.MathUtils.lerp(this.currentSpeed, this.maxSprintSpeed, Math.min(1, dt * 6));
    const dir = this.cancelRequested ? -this.strikerDir : this.strikerDir;

    this.strikerZ += dir * this.currentSpeed * dt;
    this.nonStrikerZ -= dir * this.currentSpeed * dt;

    // Face running direction cleanly
    strikerRig.group.rotation.y = dir < 0 ? Math.PI : 0;
    nonStrikerRig.group.rotation.y = dir < 0 ? 0 : Math.PI;

    const distToTarget =
      dir < 0 ? Math.abs(this.strikerZ - BOWLER_CREASE_Z) : Math.abs(STRIKER_CREASE_Z - this.strikerZ);
    if (distToTarget < 1.35) {
      strikerRig.setState('RUN_SLIDE_CREASE');
      nonStrikerRig.setState('RUN_SLIDE_CREASE');
    } else if (this.currentSpeed < 4.0) {
      strikerRig.setState('RUN_START');
      nonStrikerRig.setState('RUN_START');
    } else {
      strikerRig.setState('RUN_SPRINT');
      nonStrikerRig.setState('RUN_SPRINT');
    }

    strikerRig.group.position.z = this.strikerZ;
    nonStrikerRig.group.position.z = this.nonStrikerZ;

    if (!this.cancelRequested) {
      const reachedEnd =
        (this.strikerDir === -1 && this.strikerZ <= BOWLER_CREASE_Z) ||
        (this.strikerDir === 1 && this.strikerZ >= STRIKER_CREASE_Z);
      if (reachedEnd) {
        this.strikerZ = this.strikerDir === -1 ? BOWLER_CREASE_Z : STRIKER_CREASE_Z;
        this.nonStrikerZ = this.strikerDir === -1 ? STRIKER_CREASE_Z : BOWLER_CREASE_Z;
        this.runsCompleted += 1;
        this.strikerDir *= -1;
        this.isRunning = false;
        this.currentSpeed = 0;
        strikerRig.setState('RUN_SAFE_ENTRY', { force: true });
        nonStrikerRig.setState('RUN_SAFE_ENTRY', { force: true });
      }
    } else {
      const returned =
        (this.strikerDir === -1 && this.strikerZ >= STRIKER_CREASE_Z) ||
        (this.strikerDir === 1 && this.strikerZ <= BOWLER_CREASE_Z);
      if (returned) {
        this.strikerZ = this.strikerDir === -1 ? STRIKER_CREASE_Z : BOWLER_CREASE_Z;
        this.nonStrikerZ = this.strikerDir === -1 ? BOWLER_CREASE_Z : STRIKER_CREASE_Z;
        this.isRunning = false;
        this.cancelRequested = false;
        this.currentSpeed = 0;
        strikerRig.setState('RUN_STOP', { force: true });
        nonStrikerRig.setState('RUN_STOP', { force: true });
      }
    }
  }

  checkRunOut(targetEndZ) {
    if (!this.isRunning) return { isRunOut: false };
    const isStrikerEnd = targetEndZ > 0;
    const creaseZ = isStrikerEnd ? STRIKER_CREASE_Z : BOWLER_CREASE_Z;

    const strikerDistToEnd = Math.abs(this.strikerZ - targetEndZ);
    const nonStrikerDistToEnd = Math.abs(this.nonStrikerZ - targetEndZ);
    const strikerCloser = strikerDistToEnd <= nonStrikerDistToEnd;
    const zCheck = strikerCloser ? this.strikerZ : this.nonStrikerZ;

    const isSafe = isStrikerEnd ? zCheck >= creaseZ - 0.15 : zCheck <= creaseZ + 0.15;
    return {
      isRunOut: !isSafe,
      who: strikerCloser ? 'STRIKER' : 'NON_STRIKER',
    };
  }
}
