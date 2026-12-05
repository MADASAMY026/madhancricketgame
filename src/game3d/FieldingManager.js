import * as THREE from 'three';
import { PlayerRig } from './PlayerRig.js';
import { WicketkeeperController } from './WicketkeeperController.js';
import { pickRandomCelebration } from './animation/CelebrationAnimations.js';

export const FIELD_PRESETS = {
  BALANCED: [
    [2.2, 14.5],   // Slip
    [16, 8],       // Point
    [20, -14],     // Cover
    [14, -36],     // Long Off
    [-14, -38],    // Long On
    [-22, -12],    // Mid Wicket
    [-20, 12],     // Square Leg
    [-16, 36],     // Fine Leg
    [28, 30],      // Third Man
  ],
  POWERPLAY: [
    [1.8, 13.8],   // 1st Slip
    [3.2, 14.2],   // 2nd Slip
    [15, 7],       // Point
    [18, -12],     // Extra Cover
    [10, -24],     // Mid Off
    [-10, -24],    // Mid On
    [-18, -8],     // Mid Wicket
    [-18, 12],     // Square Leg
    [-26, 26],     // Deep Fine Leg
  ],
  ATTACK: [
    [1.6, 13.5],   // Slip 1
    [2.8, 14.0],   // Slip 2
    [11, 9],       // Gully
    [16, -6],      // Cover
    [8, -22],      // Mid Off
    [-8, -22],     // Mid On
    [-14, -4],     // Short Mid Wicket
    [-14, 10],     // Short Leg
    [22, 24],      // Short Third
  ],
  DEATH: [
    [2.5, 14.5],   // Keeper-side Slip
    [48, 12],      // Deep Point
    [44, -28],     // Deep Cover
    [22, -56],     // Long Off
    [-22, -56],    // Long On
    [-44, -26],    // Deep Mid Wicket
    [-48, 14],     // Deep Square Leg
    [-34, 46],     // Deep Fine Leg
    [34, 46],      // Deep Third Man
  ],
};

export class FieldingManager {
  constructor(scene, jerseyColor = '#0284c7', secondaryColor = '#075985') {
    this.scene = scene;
    this.fielders = [];
    this.wkController = new WicketkeeperController(scene, jerseyColor, secondaryColor);
    this.keeper = this.wkController.rig; // Backwards-compatible reference

    for (let i = 0; i < 9; i++) {
      const rig = new PlayerRig({
        jerseyColor,
        secondaryColor,
        playerNumber: String(12 + i),
        role: 'FIELD',
        skinToneIndex: i % 5,
      });
      scene.add(rig.group);
      this.fielders.push({
        rig,
        homePos: new THREE.Vector3(0, 0, 0),
        pos: rig.group.position,
        speed: 0,
        returning: false,
      });
    }

    this.activeChaser = null;
    this.throwState = null;
    this.setPreset('BALANCED');
  }

  setTeamColor(primary, secondary = primary) {
    this.wkController.setTeamColors(primary, secondary);
    this.fielders.forEach((f, i) => f.rig.setColor(primary, secondary, String(12 + i)));
  }

  setPreset(presetName = 'BALANCED') {
    const coords = FIELD_PRESETS[presetName] || FIELD_PRESETS.BALANCED;
    coords.forEach(([x, z], idx) => {
      const f = this.fielders[idx];
      if (!f) return;
      f.homePos.set(x, 0, z);
      f.pos.copy(f.homePos);
      f.speed = 0;
      f.returning = false;
      f.rig.group.lookAt(0, 0, 8.84);
      f.rig.setState('FIELD_ALERT');
    });
  }

  resetPositions(isSpinBowler = false) {
    this.activeChaser = null;
    this.throwState = null;
    this.wkController.reset(isSpinBowler);
    this.fielders.forEach((f) => {
      f.pos.copy(f.homePos);
      f.speed = 0;
      f.returning = false;
      f.rig.group.lookAt(0, 0, 8.84);
      f.rig.setState('FIELD_ALERT');
    });
  }

  celebrateTeam() {
    this.wkController.celebrate();
    this.fielders.forEach((f, idx) => {
      if (idx % 2 === 0) f.rig.setState(pickRandomCelebration(), { force: true });
    });
  }

  /**
   * Predicts where the ball will be in ~0.8s so the best fielder intercepts naturally
   */
  predictIntercept(ballPhysics) {
    const lookAhead = 0.85;
    return new THREE.Vector3(
      ballPhysics.pos.x + ballPhysics.vel.x * lookAhead,
      0,
      ballPhysics.pos.z + ballPhysics.vel.z * lookAhead
    );
  }

  assignChaser(ballPhysics) {
    const target = this.predictIntercept(ballPhysics);
    let best = null;
    let bestDist = Infinity;
    this.fielders.forEach((f) => {
      const d = Math.hypot(f.pos.x - target.x, f.pos.z - target.z);
      if (d < bestDist) {
        bestDist = d;
        best = f;
      }
    });
    this.activeChaser = best;
  }

  update(dt, ballPhysics, dropChance = 0.08) {
    this.wkController.update(dt, ballPhysics);
    this.fielders.forEach((f) => {
      f.rig.update(dt);
      if (ballPhysics?.active) f.rig.trackBall(ballPhysics.pos);
    });

    if (this.throwState) {
      this.throwState.progress += dt / this.throwState.duration;
      const t = Math.min(1, this.throwState.progress);
      const x = THREE.MathUtils.lerp(this.throwState.from.x, 0, t);
      const z = THREE.MathUtils.lerp(this.throwState.from.z, this.throwState.toEndZ, t);
      const y = Math.sin(t * Math.PI) * 2.4 + 0.7;
      ballPhysics.pos.set(x, y, z);
      if (t >= 1) {
        const cb = this.throwState.onArrive;
        this.throwState = null;
        cb && cb();
      }
      return null;
    }

    if (!ballPhysics.active || ballPhysics.phase !== 'IN_PLAY') return null;

    if (!this.activeChaser) this.assignChaser(ballPhysics);
    const chaser = this.activeChaser;
    if (!chaser) return null;

    const dx = ballPhysics.pos.x - chaser.pos.x;
    const dz = ballPhysics.pos.z - chaser.pos.z;
    const dist = Math.hypot(dx, dz);

    // Smooth acceleration & deceleration toward ball
    const maxSpeed = 7.9;
    const targetSpeed = dist > 0.35 ? maxSpeed : 0;
    chaser.speed = THREE.MathUtils.lerp(chaser.speed, targetSpeed, Math.min(1, dt * 7.5));

    if (dist > 0.25 && chaser.speed > 0.2) {
      const step = Math.min(dist, chaser.speed * dt);
      chaser.pos.x += (dx / dist) * step;
      chaser.pos.z += (dz / dist) * step;
      chaser.rig.group.lookAt(ballPhysics.pos.x, 0, ballPhysics.pos.z);

      if (chaser.speed > 5.2) chaser.rig.setState('SPRINT');
      else if (chaser.speed > 2.2) chaser.rig.setState('JOG');
      else chaser.rig.setState('WALK');
    }

    // Aerial catch check before bounce
    if (!ballPhysics.bouncedAfterHit && dist < 1.4 && ballPhysics.pos.y >= 0.35 && ballPhysics.pos.y <= 2.45) {
      const catchAnim =
        ballPhysics.pos.y > 1.85
          ? 'CATCH_JUMP'
          : ballPhysics.pos.y > 1.35
          ? 'CATCH_HIGH'
          : dist > 0.9
          ? 'CATCH_ONE_HAND'
          : 'CATCH_TWO_HAND';
      chaser.rig.setState(catchAnim, { force: true });

      if (Math.random() > dropChance) {
        ballPhysics.active = false;
        ballPhysics.phase = 'DEAD';
        this.celebrateTeam();
        return { type: 'CAUGHT', fielder: chaser };
      } else {
        ballPhysics.bouncedAfterHit = true;
        ballPhysics.vel.multiplyScalar(0.35);
        ballPhysics.vel.y = 0.8;
        return { type: 'DROPPED' };
      }
    }

    // Wicketkeeper edge/sky catch
    const keeperDist = Math.hypot(
      ballPhysics.pos.x - this.keeper.group.position.x,
      ballPhysics.pos.z - this.keeper.group.position.z
    );
    if (!ballPhysics.bouncedAfterHit && keeperDist < 1.45 && ballPhysics.pos.y < 2.2 && ballPhysics.pos.z > 10.4) {
      ballPhysics.active = false;
      ballPhysics.phase = 'DEAD';
      this.wkController.onBallCollected(ballPhysics.pos, true);
      this.celebrateTeam();
      return { type: 'CAUGHT' };
    }

    // Ground ball pickup / sliding stop near boundary
    if (ballPhysics.bouncedAfterHit && dist < 1.3 && ballPhysics.pos.y < 1.3) {
      ballPhysics.active = false;
      ballPhysics.phase = 'DEAD';
      const ballSpeed = Math.hypot(ballPhysics.vel.x, ballPhysics.vel.z);
      const pickupAnim = ballSpeed > 14 ? 'SLIDING_STOP' : 'PICKUP_GROUND';
      chaser.rig.setState(pickupAnim, { force: true });
      return { type: 'COLLECTED', pos: chaser.pos.clone(), fielder: chaser };
    }

    return null;
  }

  startThrowToStumps(fromPos, toEndZ, throwSpeed = 24, onArrive) {
    if (this.activeChaser) {
      this.activeChaser.rig.group.lookAt(0, 0, toEndZ);
      this.activeChaser.rig.setState('THROW', { force: true });
    }
    const dist = Math.hypot(fromPos.x, fromPos.z - toEndZ);
    const duration = Math.max(0.28, dist / throwSpeed);
    this.throwState = {
      from: fromPos.clone(),
      toEndZ,
      progress: 0,
      duration,
      onArrive,
    };
  }

  dispose() {
    this.wkController.dispose();
    this.fielders.forEach((f) => f.rig.dispose());
  }
}
