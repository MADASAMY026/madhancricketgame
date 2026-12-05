import * as THREE from 'three';

export const BALL_RADIUS = 0.072;
export const BOUNDARY_RADIUS = 66.0;
export const STRIKER_STUMPS_Z = 10.06;
export const STRIKER_CREASE_Z = 8.84;
export const BOWLER_CREASE_Z = -8.84;

export class BallPhysics {
  constructor() {
    this.pos = new THREE.Vector3(0, 2.0, BOWLER_CREASE_Z);
    this.vel = new THREE.Vector3(0, 0, 0);
    this.swingAccel = 0;
    this.spinTurn = 0;
    this.spinRate = 0;
    this.bounced = false;
    this.pitchPoint = null;
    this.hitByBat = false;
    this.bouncedAfterHit = false;
    this.active = false;
    this.phase = 'IDLE'; // 'DELIVERY' | 'IN_PLAY' | 'DEAD'
    this.deliveryParams = null;
    this.stadium = { pace: 1, turn: 1, bounce: 1 };
    this.hitStriker = false;
  }

  launchDelivery(params, stadium) {
    this.stadium = stadium || { pace: 1, turn: 1, bounce: 1 };
    this.deliveryParams = params;
    this.bounced = false;
    this.pitchPoint = null;
    this.hitByBat = false;
    this.bouncedAfterHit = false;
    this.hitStriker = false;
    this.active = true;
    this.phase = 'DELIVERY';

    const releaseX = params.releaseX ?? -0.45;
    const releaseY = params.releaseY ?? 2.05;
    const releaseZ = BOWLER_CREASE_Z;
    this.pos.set(releaseX, releaseY, releaseZ);

    // Effective speed in m/s scaled slightly for mobile playability
    const speedMs = (params.speedKmh / 3.6) * 0.78 * (this.stadium.pace || 1);
    const dz = params.targetZ - releaseZ;
    const flightTime = Math.max(0.18, dz / speedMs);

    this.swingAccel = params.swing || 0;
    this.spinTurn = (params.spin || 0) * (this.stadium.turn || 1);
    this.spinRate = Math.abs(this.spinTurn) * 2 + 8;

    // Solve initial vx, vy so ball lands at (targetX, BALL_RADIUS, targetZ) under gravity + swing
    const g = 9.81;
    const dx = params.targetX - releaseX - 0.5 * this.swingAccel * flightTime * flightTime;
    const vx = dx / flightTime;
    const vy = (BALL_RADIUS - releaseY + 0.5 * g * flightTime * flightTime) / flightTime;

    this.vel.set(vx, vy, speedMs);
  }

  applyBatHit(hitVector, spin = 0) {
    this.active = true;
    this.hitByBat = true;
    this.bouncedAfterHit = false;
    this.phase = 'IN_PLAY';
    this.swingAccel = 0;
    this.vel.copy(hitVector);
    this.spinRate = spin;
  }

  step(dt, callbacks = {}) {
    if (!this.active || this.phase === 'DEAD') return;

    const g = 9.81;

    if (this.phase === 'DELIVERY') {
      // Air swing before bounce
      if (!this.bounced) {
        this.vel.x += this.swingAccel * dt;
      }
      this.vel.y -= g * dt;
      this.pos.addScaledVector(this.vel, dt);

      // Pitch bounce
      if (this.pos.y <= BALL_RADIUS && this.vel.y < 0) {
        this.pos.y = BALL_RADIUS;
        if (!this.bounced) {
          this.bounced = true;
          this.pitchPoint = this.pos.clone();
          const restitution = 0.54 * (this.stadium.bounce || 1);
          this.vel.y = Math.abs(this.vel.y) * restitution;
          // Apply spin/seam deviation
          this.vel.x += this.spinTurn;
          this.vel.z *= 0.94;
          callbacks.onPitchBounce && callbacks.onPitchBounce(this.pitchPoint);
        } else {
          this.vel.y = Math.abs(this.vel.y) * 0.45;
        }
      }

      // Check Stumps collision at striker end
      if (
        !this.hitStriker &&
        this.pos.z >= STRIKER_STUMPS_Z - 0.14 &&
        this.pos.z <= STRIKER_STUMPS_Z + 0.18 &&
        Math.abs(this.pos.x) <= 0.145 &&
        this.pos.y <= 0.74
      ) {
        this.hitStriker = true;
        this.phase = 'DEAD';
        this.active = false;
        callbacks.onBowled && callbacks.onBowled(this.pos.clone());
        return;
      }

      // Passed striker crease/keeper
      if (this.pos.z >= STRIKER_STUMPS_Z + 1.8) {
        this.phase = 'DEAD';
        this.active = false;
        callbacks.onKeeperCollect && callbacks.onKeeperCollect(this.pos.clone());
      }
    } else if (this.phase === 'IN_PLAY') {
      // Air drag
      this.vel.x *= Math.max(0, 1 - 0.08 * dt);
      this.vel.z *= Math.max(0, 1 - 0.08 * dt);
      this.vel.y -= g * dt;
      this.pos.addScaledVector(this.vel, dt);

      // Ground bounce & turf friction
      if (this.pos.y <= BALL_RADIUS && this.vel.y < 0) {
        this.pos.y = BALL_RADIUS;
        this.bouncedAfterHit = true;
        if (Math.abs(this.vel.y) > 1.6) {
          this.vel.y = Math.abs(this.vel.y) * 0.48;
        } else {
          this.vel.y = 0;
        }
        // Turf slowdown
        const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
        if (horizSpeed > 0.1) {
          const decel = Math.min(horizSpeed, 3.6 * dt);
          const factor = (horizSpeed - decel) / horizSpeed;
          this.vel.x *= factor;
          this.vel.z *= factor;
        }
      } else if (this.pos.y <= BALL_RADIUS + 0.02) {
        // Rolling on grass
        const horizSpeed = Math.hypot(this.vel.x, this.vel.z);
        if (horizSpeed > 0.1) {
          const decel = Math.min(horizSpeed, 3.1 * dt);
          const factor = (horizSpeed - decel) / horizSpeed;
          this.vel.x *= factor;
          this.vel.z *= factor;
        } else {
          this.vel.set(0, 0, 0);
          this.phase = 'DEAD';
          this.active = false;
          callbacks.onBallStopped && callbacks.onBallStopped(this.pos.clone());
          return;
        }
      }

      // Boundary check
      const dist = Math.hypot(this.pos.x, this.pos.z);
      if (dist >= BOUNDARY_RADIUS) {
        this.phase = 'DEAD';
        this.active = false;
        callbacks.onBoundary && callbacks.onBoundary(this.bouncedAfterHit, this.pos.clone());
      }
    }
  }
}
