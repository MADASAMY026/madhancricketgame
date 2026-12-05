import { STRIKER_CREASE_Z, STRIKER_STUMPS_Z } from './BallPhysics.js';

export class RulesEngine {
  static checkWide(ballPos, batHand = 'R', deliveryParams = {}) {
    // Wide guidelines at x = ±0.89m; stricter on leg side
    const offLimit = 0.89;
    const legLimit = 0.52;
    const x = ballPos.x;
    const isOffSide = batHand === 'R' ? x > 0 : x < 0;
    const limit = isOffSide ? offLimit : legLimit;

    if (Math.abs(x) > limit) return true;
    // High bouncer over head (y > 2.05 at crease)
    if (ballPos.y > 2.05) return true;
    // Explicit wide from delivery
    if (deliveryParams?.isWide) return true;
    return false;
  }

  static checkWaistNoBall(ballPos, bounced) {
    // Full toss above waist height (1.12m) at popping crease
    return !bounced && ballPos.z >= STRIKER_CREASE_Z - 0.3 && ballPos.y > 1.12;
  }

  /**
   * Evaluates LBW when a ball misses the bat and hits the batter's pads near the crease.
   */
  static checkLBW(ballPhysics, batHand = 'R', shotAttempted = false) {
    const pos = ballPhysics.pos;
    const vel = ballPhysics.vel;
    const pitch = ballPhysics.pitchPoint;

    // Must hit pads in front of stumps
    if (pos.z < STRIKER_CREASE_Z - 0.8 || pos.z > STRIKER_STUMPS_Z) return false;
    if (pos.y > 0.82 || Math.abs(pos.x) > 0.24) return false;

    // Pitching outside leg is NOT LBW
    if (pitch) {
      const pitchedOutsideLeg = batHand === 'R' ? pitch.x < -0.14 : pitch.x > 0.14;
      if (pitchedOutsideLeg) return false;
    }

    // Impact in line with stumps (|x| <= 0.13) unless no shot offered outside off
    const inLine = Math.abs(pos.x) <= 0.135;
    const outsideOffNoShot = !shotAttempted && (batHand === 'R' ? pos.x > 0.135 : pos.x < -0.135);
    if (!inLine && !outsideOffNoShot) return false;

    // Project trajectory from impact to stumps (z = 10.06)
    const dz = STRIKER_STUMPS_Z - pos.z;
    const t = dz / Math.max(4, vel.z);
    const projX = pos.x + vel.x * t;
    const projY = pos.y + vel.y * t - 0.5 * 9.81 * t * t;

    return Math.abs(projX) <= 0.13 && projY >= 0.02 && projY <= 0.72;
  }
}
