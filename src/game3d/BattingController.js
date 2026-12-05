import * as THREE from 'three';

export class BattingController {
  constructor() {
    this.creaseX = -0.35; // RHB default
    this.batHand = 'R';
    this.shotMode = 'GROUND'; // 'GROUND' | 'LOFT' | 'CHARGE' | 'DEFEND'
    this.isLofted = false;
    this.swipeActive = false;
    this.swipeStart = null;
    this.pendingShot = null;
  }

  resetForBall(batHand = 'R') {
    this.batHand = batHand;
    this.creaseX = batHand === 'L' ? 0.35 : -0.35;
    this.pendingShot = null;
    this.swipeActive = false;
  }

  stepSideways(dx) {
    const base = this.batHand === 'L' ? 0.35 : -0.35;
    this.creaseX = Math.max(base - 0.55, Math.min(base + 0.55, this.creaseX + dx));
  }

  setShotMode(mode) {
    this.shotMode = mode;
    this.isLofted = mode === 'LOFT' || mode === 'CHARGE';
    return this.shotMode;
  }

  toggleLoft() {
    if (this.shotMode === 'LOFT') {
      this.setShotMode('GROUND');
    } else {
      this.setShotMode('LOFT');
    }
    return this.isLofted;
  }

  getLoftMeterPercent() {
    if (this.shotMode === 'LOFT') return 88;
    if (this.shotMode === 'CHARGE') return 96;
    if (this.shotMode === 'DEFEND') return 18;
    return 45;
  }

  /**
   * Returns 0..1 position along Early -> Perfect -> Late meter as ball approaches z=8.6
   */
  getTimingMeterRatio(ballZ) {
    // Flight from -8.84 to +10.2 -> map z in [4.5 .. 9.8] to [0 .. 1]
    const ratio = (ballZ - 4.5) / (9.8 - 4.5);
    return Math.max(0.05, Math.min(0.95, ratio));
  }

  beginSwipe(clientX, clientY) {
    this.swipeActive = true;
    this.swipeStart = { x: clientX, y: clientY, t: performance.now() };
  }

  endSwipe(clientX, clientY, ballPos) {
    if (!this.swipeActive || !this.swipeStart) return null;
    this.swipeActive = false;

    const dx = clientX - this.swipeStart.x;
    const dy = clientY - this.swipeStart.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 12) return null;

    const elapsed = Math.max(40, performance.now() - this.swipeStart.t);
    const swipeSpeed = dist / elapsed; // px/ms

    const dirX = -dx / dist;
    const dirZ = dy / dist;

    const loft = this.shotMode === 'LOFT' || this.shotMode === 'CHARGE' || (this.shotMode !== 'DEFEND' && swipeSpeed > 1.38);
    return this.buildShot(dirX, dirZ, loft, ballPos, Math.min(1.15, Math.max(0.7, swipeSpeed * 0.78)));
  }

  /**
   * Triggered by Laptop keyboard (WASD/Arrows/Space) or Mobile on-screen D-Pad
   */
  triggerDirectionalShot(dirX, dirZ, ballPos) {
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    const loft = this.shotMode === 'LOFT' || this.shotMode === 'CHARGE';
    return this.buildShot(nx, nz, loft, ballPos, 1.0);
  }

  buildShot(dirX, dirZ, loft, ballPos, power = 1.0) {
    const shotName = this.classifyShot(dirX, dirZ, loft);
    const timing = this.evaluateTiming(ballPos?.z ?? 8.2);
    this.pendingShot = {
      dirX,
      dirZ,
      loft,
      mode: this.shotMode,
      timing,
      shotName,
      power,
    };
    return this.pendingShot;
  }

  evaluateTiming(ballZ) {
    const sweetCenter = this.shotMode === 'CHARGE' ? 7.6 : 8.15;
    const diff = ballZ - sweetCenter;
    if (diff < -3.2) return { label: 'EARLY', quality: 0.28, ratio: 0.14 };
    if (diff < -0.75) return { label: 'EARLY', quality: 0.65, ratio: 0.26 };
    if (diff <= 0.75) return { label: 'PERFECT', quality: 1.0, ratio: 0.5 };
    if (diff <= 1.45) return { label: 'GOOD', quality: 0.8, ratio: 0.68 };
    return { label: 'LATE', quality: 0.36, ratio: 0.88 };
  }

  classifyShot(dirX, dirZ, loft) {
    if (this.shotMode === 'DEFEND') return 'Forward Defense';
    const prefix = this.shotMode === 'CHARGE' ? 'Stepping Out ' : loft ? 'Lofted ' : '';
    if (dirZ < -0.65 && Math.abs(dirX) < 0.45) return `${prefix}Straight Drive`;
    if (dirX > 0.5 && dirZ < 0) return `${prefix}Cover Drive`;
    if (dirX > 0.7 && dirZ >= 0) return `${prefix}Square Cut`;
    if (dirX < -0.5 && dirZ < 0) return `${prefix}On Drive`;
    if (dirX < -0.65 && dirZ >= 0) return `${prefix}Pull Shot`;
    if (dirZ > 0.6) return loft ? 'Ramp Shot' : 'Late Glance';
    return `${prefix}Flick`;
  }

  resolveImpact(ballPos, batterSkill = 80, shot = this.pendingShot) {
    if (!shot) return { hit: false };

    const lateralDist = Math.abs(ballPos.x - (this.creaseX + (this.batHand === 'L' ? -0.35 : 0.35)));
    const heightDiff = ballPos.y - 0.55;

    if (lateralDist > 1.1 || shot.timing.quality < 0.22 || ballPos.y > 1.8) {
      return { hit: false, timingLabel: 'MISS' };
    }

    if (shot.mode === 'DEFEND') {
      const defVec = new THREE.Vector3(shot.dirX * 3.5, 0.8, -4.2);
      return {
        hit: true,
        edge: false,
        hitVector: defVec,
        shotName: 'Solid Defense',
        timingLabel: shot.timing.label,
      };
    }

    const edgeChance = shot.timing.label === 'PERFECT' ? 0.04 : shot.timing.label === 'GOOD' ? 0.16 : 0.4;
    if (Math.random() < edgeChance) {
      const edgeVec = new THREE.Vector3(
        (this.batHand === 'L' ? -1 : 1) * (4 + Math.random() * 5),
        4.5 + Math.random() * 4,
        7 + Math.random() * 6
      );
      return {
        hit: true,
        edge: true,
        hitVector: edgeVec,
        shotName: 'Outside Edge',
        timingLabel: shot.timing.label,
      };
    }

    const skillBonus = 0.88 + (batterSkill / 100) * 0.24;
    const chargeBonus = shot.mode === 'CHARGE' ? 1.09 : 1.0;
    const baseSpeed = (shot.loft ? 34.5 : 26.5) * shot.timing.quality * shot.power * skillBonus * chargeBonus;
    const elevAngle = shot.loft ? 0.58 + (shot.timing.quality - 0.5) * 0.18 : 0.08 + Math.max(0, heightDiff * 0.05);

    const horizSpeed = baseSpeed * Math.cos(elevAngle);
    const vy = baseSpeed * Math.sin(elevAngle);
    const vx = shot.dirX * horizSpeed;
    const vz = shot.dirZ * horizSpeed;

    return {
      hit: true,
      edge: false,
      hitVector: new THREE.Vector3(vx, Math.max(1.2, vy), vz),
      shotName: shot.shotName,
      timingLabel: shot.timing.label,
    };
  }
}
