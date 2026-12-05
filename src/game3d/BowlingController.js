export const PACE_DELIVERIES = [
  { id: 'FAST', name: 'Fast Straight', speedMin: 134, speedMax: 148, swing: 0, spin: 0, zBias: 4.5 },
  { id: 'INSWING', name: 'Inswinger', speedMin: 130, speedMax: 142, swing: -3.2, spin: -0.6, zBias: 5.5 },
  { id: 'OUTSWING', name: 'Outswinger', speedMin: 130, speedMax: 142, swing: 3.2, spin: 0.7, zBias: 5.5 },
  { id: 'YORKER', name: 'Yorker', speedMin: 136, speedMax: 149, swing: -1.2, spin: 0, zBias: 8.3 },
  { id: 'BOUNCER', name: 'Bouncer', speedMin: 135, speedMax: 148, swing: 0.5, spin: 0, zBias: -0.5 },
  { id: 'SLOWER', name: 'Slower Ball', speedMin: 105, speedMax: 118, swing: 1.0, spin: 0.8, zBias: 5.0 },
];

export const SPIN_DELIVERIES = [
  { id: 'OFFSPIN', name: 'Off-Spin', speedMin: 82, speedMax: 94, swing: 0.3, spin: -3.4, zBias: 5.6 },
  { id: 'LEGSPIN', name: 'Leg-Spin', speedMin: 80, speedMax: 92, swing: -0.3, spin: 3.6, zBias: 5.8 },
  { id: 'GOOGLY', name: 'Googly', speedMin: 83, speedMax: 95, swing: 0.2, spin: -3.2, zBias: 5.8 },
  { id: 'ARMBALL', name: 'Arm Ball', speedMin: 88, speedMax: 98, swing: -1.4, spin: 0.2, zBias: 6.2 },
];

export class BowlingController {
  constructor() {
    this.targetX = 0.22; // slightly outside off for RHB
    this.targetZ = 5.2;  // good length
    this.selectedDelivery = PACE_DELIVERIES[0];
    this.meterVal = 0.5;
    this.meterDir = 1;
    this.meterRunning = false;
  }

  getDeliveriesForBowler(bowlType = 'FAST') {
    if (bowlType === 'OFF' || bowlType === 'LEG') return SPIN_DELIVERIES;
    return PACE_DELIVERIES;
  }

  setDelivery(delivery) {
    this.selectedDelivery = delivery;
    if (delivery.zBias !== undefined) {
      this.targetZ = delivery.zBias;
    }
  }

  moveTarget(dx, dz) {
    this.targetX = Math.max(-1.25, Math.min(1.25, this.targetX + dx));
    this.targetZ = Math.max(-1.5, Math.min(8.9, this.targetZ + dz));
  }

  setTarget(x, z) {
    this.targetX = Math.max(-1.25, Math.min(1.25, x));
    this.targetZ = Math.max(-1.5, Math.min(8.9, z));
  }

  startMeter() {
    this.meterVal = 0.1;
    this.meterDir = 1;
    this.meterRunning = true;
  }

  updateMeter(dt) {
    if (!this.meterRunning) return;
    this.meterVal += this.meterDir * dt * 1.65;
    if (this.meterVal >= 1) {
      this.meterVal = 1;
      this.meterDir = -1;
    } else if (this.meterVal <= 0) {
      this.meterVal = 0;
      this.meterDir = 1;
    }
  }

  lockDelivery(bowlerSkill = 80) {
    this.meterRunning = false;
    const acc = this.meterVal;
    const isNoBall = acc > 0.94;
    const isSweetSpot = acc >= 0.72 && acc <= 0.94;

    const d = this.selectedDelivery;
    const speedRange = d.speedMax - d.speedMin;
    const speedKmh = d.speedMin + speedRange * (0.4 + 0.6 * acc) * (0.9 + (bowlerSkill / 100) * 0.15);

    // Slight dispersion if timing misses the sweet spot
    const errScale = isSweetSpot ? 0.04 : 0.28 * (1 - acc);
    const jitterX = (Math.random() - 0.5) * errScale * 2;
    const jitterZ = (Math.random() - 0.5) * errScale * 3;

    return {
      deliveryId: d.id,
      deliveryName: d.name,
      targetX: this.targetX + jitterX,
      targetZ: Math.max(-1.5, Math.min(9.1, this.targetZ + jitterZ)),
      speedKmh: Math.round(speedKmh),
      swing: d.swing,
      spin: d.spin,
      releaseX: -0.45,
      releaseY: 2.05,
      isNoBall,
      accuracy: acc,
    };
  }
}
