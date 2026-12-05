import * as THREE from 'three';
import { PACE_DELIVERIES, SPIN_DELIVERIES } from './BowlingController.js';

export class CricketAI {
  static chooseFieldPreset(difficulty, inningsState, totalOvers) {
    const curOver = Math.floor((inningsState?.balls || 0) / 6);
    if (curOver < Math.max(1, Math.floor(totalOvers * 0.3))) return 'POWERPLAY';
    if (curOver >= totalOvers - 2) return difficulty === 'easy' ? 'BALANCED' : 'DEATH';
    if (difficulty === 'hard' && (inningsState?.wickets || 0) >= 4) return 'ATTACK';
    return 'BALANCED';
  }

  static chooseDelivery(difficulty = 'medium', bowlType = 'FAST', inningsState, totalOvers, isFreeHit = false) {
    const isSpin = bowlType === 'OFF' || bowlType === 'LEG';
    const pool = isSpin ? SPIN_DELIVERIES : PACE_DELIVERIES;
    const curOver = Math.floor((inningsState?.balls || 0) / 6);
    const isDeath = curOver >= totalOvers - 2;

    let delivery = pool[0];
    if (difficulty === 'easy') {
      delivery = pool[Math.floor(Math.random() * Math.min(2, pool.length))];
    } else if (difficulty === 'medium') {
      delivery = pool[Math.floor(Math.random() * pool.length)];
    } else {
      // Hard AI mixes yorkers, slower balls, and swing/googly smartly
      if (!isSpin && (isDeath || isFreeHit)) {
        const deathPool = pool.filter((d) => d.id === 'YORKER' || d.id === 'SLOWER' || d.id === 'OUTSWING');
        delivery = deathPool[Math.floor(Math.random() * deathPool.length)] || pool[0];
      } else {
        delivery = pool[Math.floor(Math.random() * pool.length)];
      }
    }

    const spread = difficulty === 'easy' ? 0.34 : difficulty === 'medium' ? 0.18 : 0.08;
    const targetX = (Math.random() < 0.7 ? 0.16 : -0.1) + (Math.random() - 0.5) * spread;
    const targetZ = (delivery.zBias ?? 5.2) + (Math.random() - 0.5) * spread * 3;
    const speedFactor = difficulty === 'easy' ? 0.88 : difficulty === 'medium' ? 0.96 : 1.03;
    const speedKmh = Math.round((delivery.speedMin + Math.random() * (delivery.speedMax - delivery.speedMin)) * speedFactor);

    const noBallChance = difficulty === 'easy' ? 0.07 : difficulty === 'medium' ? 0.04 : 0.015;
    return {
      deliveryId: delivery.id,
      deliveryName: delivery.name,
      targetX: Math.max(-1.1, Math.min(1.1, targetX)),
      targetZ: Math.max(-1.2, Math.min(8.9, targetZ)),
      speedKmh,
      swing: delivery.swing,
      spin: delivery.spin,
      releaseX: -0.45,
      releaseY: 2.05,
      isNoBall: Math.random() < noBallChance,
      fieldPreset: this.chooseFieldPreset(difficulty, inningsState, totalOvers),
    };
  }

  static chooseShot(difficulty = 'medium', ballPos, batHand = 'R', inningsState, inn1Runs = 0, totalOvers = 5, isFreeHit = false) {
    // Wait until ball enters hitting window
    if (ballPos.z < 7.4 || ballPos.z > 8.95) return null;

    // Leave obvious wide balls on medium/hard
    const leaveChance = difficulty === 'easy' ? 0.1 : difficulty === 'medium' ? 0.65 : 0.92;
    if (Math.abs(ballPos.x) > 0.92 && Math.random() < leaveChance) {
      return 'LEAVE';
    }

    // Calculate aggression based on chase pressure & difficulty
    let aggression = difficulty === 'easy' ? 0.28 : difficulty === 'medium' ? 0.45 : 0.62;
    if (isFreeHit) aggression += 0.3;
    if (inningsState && inn1Runs > 0) {
      const need = inn1Runs + 1 - inningsState.runs;
      const bl = Math.max(1, totalOvers * 6 - inningsState.balls);
      const rrr = (need / bl) * 6;
      if (rrr > 10) aggression += 0.25;
    }

    const loft = Math.random() < Math.min(0.88, aggression);
    const dirChoices =
      batHand === 'R'
        ? [
            { dirX: 0.72, dirZ: -0.68, name: 'Cover Drive' },
            { dirX: 0.12, dirZ: -0.98, name: 'Straight Drive' },
            { dirX: -0.68, dirZ: -0.72, name: 'On Drive' },
            { dirX: -0.88, dirZ: 0.25, name: 'Pull Shot' },
            { dirX: 0.88, dirZ: 0.2, name: 'Square Cut' },
          ]
        : [
            { dirX: -0.72, dirZ: -0.68, name: 'Cover Drive' },
            { dirX: -0.12, dirZ: -0.98, name: 'Straight Drive' },
            { dirX: 0.68, dirZ: -0.72, name: 'On Drive' },
            { dirX: 0.88, dirZ: 0.25, name: 'Pull Shot' },
            { dirX: -0.88, dirZ: 0.2, name: 'Square Cut' },
          ];

    const pick = dirChoices[Math.floor(Math.random() * dirChoices.length)];
    const timingRoll = Math.random();
    let timing = { label: 'GOOD', quality: 0.76 };
    if (difficulty === 'easy') {
      if (timingRoll < 0.25) timing = { label: 'MISS', quality: 0.15 };
      else if (timingRoll < 0.6) timing = { label: 'EARLY', quality: 0.55 };
      else if (timingRoll < 0.9) timing = { label: 'GOOD', quality: 0.78 };
      else timing = { label: 'PERFECT', quality: 0.96 };
    } else if (difficulty === 'medium') {
      if (timingRoll < 0.12) timing = { label: 'MISS', quality: 0.18 };
      else if (timingRoll < 0.35) timing = { label: 'EARLY', quality: 0.6 };
      else if (timingRoll < 0.75) timing = { label: 'GOOD', quality: 0.82 };
      else timing = { label: 'PERFECT', quality: 1.0 };
    } else {
      if (timingRoll < 0.06) timing = { label: 'MISS', quality: 0.2 };
      else if (timingRoll < 0.2) timing = { label: 'GOOD', quality: 0.8 };
      else timing = { label: 'PERFECT', quality: 1.0 };
    }

    return {
      dirX: pick.dirX,
      dirZ: pick.dirZ,
      loft,
      timing,
      shotName: `${loft ? 'Lofted ' : ''}${pick.name}`,
      power: difficulty === 'easy' ? 0.82 : difficulty === 'medium' ? 0.95 : 1.08,
    };
  }

  static getDropChance(difficulty = 'medium') {
    if (difficulty === 'easy') return 0.35;
    if (difficulty === 'medium') return 0.14;
    return 0.04;
  }

  static shouldAIRun(ballPos, chaserPos, runsCompleted) {
    if (!chaserPos) return false;
    const dist = Math.hypot(ballPos.x - chaserPos.x, ballPos.z - chaserPos.z);
    if (runsCompleted === 0 && dist > 6.5) return true;
    if (runsCompleted === 1 && dist > 15) return true;
    return false;
  }
}
