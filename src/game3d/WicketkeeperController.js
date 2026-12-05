import * as THREE from 'three';
import { PlayerRig } from './PlayerRig.js';

export class WicketkeeperController {
  constructor(scene, jerseyColor = '#0284c7', secondaryColor = '#075985') {
    this.rig = new PlayerRig({
      jerseyColor,
      secondaryColor,
      playerNumber: '1',
      role: 'WK',
      skinToneIndex: 1,
    });
    this.homePos = new THREE.Vector3(0, 0, 12.6);
    this.rig.group.position.copy(this.homePos);
    this.rig.group.rotation.y = Math.PI;
    scene.add(this.rig.group);

    this.state = 'IDLE'; // IDLE | READY | TRACKING | COLLECTED | CELEBRATE
  }

  setTeamColors(primary, secondary) {
    this.rig.setColor(primary, secondary, '1');
  }

  reset(isSpinBowler = false) {
    // Keeper stands up to the stumps for spinners, deeper back for pacers
    this.homePos.set(0, 0, isSpinBowler ? 11.4 : 12.8);
    this.rig.group.position.copy(this.homePos);
    this.rig.group.rotation.y = Math.PI;
    this.state = 'READY';
    this.rig.setState('WK_CROUCH_READY');
  }

  onBallCollected(ballPos, isEdgeCatch = false) {
    this.state = 'COLLECTED';
    if (isEdgeCatch) {
      const dx = ballPos.x - this.rig.group.position.x;
      if (Math.abs(dx) > 0.45) {
        this.rig.setState(dx > 0 ? 'WK_DIVE_LEFT' : 'WK_DIVE_RIGHT', { force: true });
      } else if (ballPos.y > 1.25) {
        this.rig.setState('WK_CATCH_HIGH', { force: true });
      } else {
        this.rig.setState('WK_CATCH_LOW', { force: true });
      }
    } else if (ballPos.y < 0.6) {
      this.rig.setState('WK_CATCH_LOW', { force: true });
    } else {
      this.rig.setState('WK_COLLECT', { force: true });
    }
  }

  triggerStumping() {
    this.rig.setState('WK_STUMPING', { force: true });
  }

  celebrate() {
    this.state = 'CELEBRATE';
    this.rig.setState('CELEBRATE_FIST_PUMP', { force: true });
  }

  update(dt, ballPhysics) {
    this.rig.update(dt);
    if (!ballPhysics || !ballPhysics.active) return;

    this.rig.trackBall(ballPhysics.pos);

    if (ballPhysics.phase === 'DELIVERY' || (ballPhysics.phase === 'IN_PLAY' && ballPhysics.pos.z > 8.0)) {
      const targetX = Math.max(-1.4, Math.min(1.4, ballPhysics.pos.x));
      this.rig.group.position.x = THREE.MathUtils.lerp(this.rig.group.position.x, targetX, Math.min(1, dt * 6));
      if (ballPhysics.pos.z > 8.5 && this.state === 'READY') {
        this.rig.setState('WK_STAND_UP');
        this.state = 'TRACKING';
      }
    }
  }

  dispose() {
    this.rig.dispose();
  }
}
