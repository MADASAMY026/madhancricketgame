import * as THREE from 'three';
import { assetManager } from './AssetManager.js';
import { PlayerAnimationController } from './animation/PlayerAnimationController.js';
import './animation/BattingAnimations.js';
import './animation/BowlingAnimations.js';
import './animation/FieldingAnimations.js';
import './animation/WicketkeeperAnimations.js';
import './animation/RunningAnimations.js';
import './animation/CelebrationAnimations.js';

const SKIN_TONES = [0xd99b6c, 0xc68652, 0x8d5524, 0xf1c27d, 0xb87644];

export class PlayerRig {
  constructor({
    jerseyColor = '#f59e0b',
    secondaryColor = '#b45309',
    playerNumber = '',
    role = 'FIELD',
    batHand = 'R',
    skinToneIndex = 0,
  } = {}) {
    this.group = new THREE.Group();
    this.role = role;
    this.batHand = batHand;
    this.jerseyColor = jerseyColor;
    this.secondaryColor = secondaryColor;
    this.playerNumber = playerNumber;
    this.animState = 'IDLE';

    const skinHex = SKIN_TONES[skinToneIndex % SKIN_TONES.length];
    const isUmpire = role === 'UMPIRE';

    const jerseyTex = assetManager.getJerseyTexture(
      isUmpire ? '#ec4899' : jerseyColor,
      isUmpire ? '#9d174d' : secondaryColor,
      isUmpire ? '' : playerNumber
    );

    this.skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.72, metalness: 0.04 });
    this.jerseyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: jerseyTex,
      roughness: 0.68,
      metalness: 0.05,
    });
    this.trouserMat = new THREE.MeshStandardMaterial({
      color: isUmpire ? 0x0f172a : jerseyColor,
      roughness: 0.78,
      metalness: 0.04,
    });
    this.padMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.05 });
    this.helmetMat = new THREE.MeshStandardMaterial({
      color: isUmpire ? 0xf8fafc : jerseyColor,
      roughness: 0.35,
      metalness: 0.2,
    });
    this.gloveMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 });
    this.shoeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48 });
    this.hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.9 });

    // Ground contact blob shadow
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.44, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.022;
    this.group.add(shadow);

    this.bones = {};
    this.buildSkeletonAndMeshes();

    this.animController = new PlayerAnimationController(
      this.bones.hips,
      this.bones.head,
      this.bones.neck
    );

    const initialClip =
      role === 'BAT' ? 'BAT_IDLE' : role === 'WK' ? 'WK_CROUCH_IDLE' : role === 'BOWL' ? 'BOWL_IDLE' : 'FIELD_IDLE';
    this.animController.play(initialClip, { fade: 0.01 });
  }

  makeBone(name, parent, x = 0, y = 0, z = 0) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    this.bones[name] = b;
    return b;
  }

  buildSkeletonAndMeshes() {
    // 18-bone hierarchical skeleton
    const hips = this.makeBone('hips', this.group, 0, 0.94, 0);
    const spine = this.makeBone('spine', hips, 0, 0.16, 0);
    const chest = this.makeBone('chest', spine, 0, 0.24, 0);
    const neck = this.makeBone('neck', chest, 0, 0.22, 0);
    const head = this.makeBone('head', neck, 0, 0.11, 0);

    const shoulderL = this.makeBone('shoulderL', chest, 0.14, 0.16, 0);
    const upperArmL = this.makeBone('upperArmL', shoulderL, 0.09, -0.02, 0);
    const foreArmL = this.makeBone('foreArmL', upperArmL, 0, -0.27, 0);
    const handL = this.makeBone('handL', foreArmL, 0, -0.24, 0);

    const shoulderR = this.makeBone('shoulderR', chest, -0.14, 0.16, 0);
    const upperArmR = this.makeBone('upperArmR', shoulderR, -0.09, -0.02, 0);
    const foreArmR = this.makeBone('foreArmR', upperArmR, 0, -0.27, 0);
    const handR = this.makeBone('handR', foreArmR, 0, -0.24, 0);

    const thighL = this.makeBone('thighL', hips, 0.105, -0.02, 0);
    const shinL = this.makeBone('shinL', thighL, 0, -0.43, 0);
    const footL = this.makeBone('footL', shinL, 0, -0.43, 0);

    const thighR = this.makeBone('thighR', hips, -0.105, -0.02, 0);
    const shinR = this.makeBone('shinR', thighR, 0, -0.43, 0);
    const footR = this.makeBone('footR', shinR, 0, -0.43, 0);

    // ===== ANATOMICAL BODY MESHES =====
    // Pelvis / Abdomen / Chest (sculpted athletic taper)
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.155, 0.2, 12), this.trouserMat);
    pelvis.scale.set(1.1, 1, 0.78);
    pelvis.position.y = 0.04;
    hips.add(pelvis);

    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.155, 0.24, 12), this.jerseyMat);
    abdomen.scale.set(1.12, 1, 0.76);
    abdomen.position.y = 0.11;
    spine.add(abdomen);

    const torsoChest = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.175, 0.27, 14), this.jerseyMat);
    torsoChest.scale.set(1.18, 1, 0.78);
    torsoChest.position.y = 0.1;
    chest.add(torsoChest);

    // Collar detail
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 14), this.padMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.23;
    chest.add(collar);

    // Neck & Head
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.12, 10), this.skinMat);
    neckMesh.position.y = 0.05;
    neck.add(neckMesh);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), this.skinMat);
    skull.scale.set(0.92, 1.08, 1.02);
    skull.position.y = 0.09;
    head.add(skull);

    // Nose bridge & hair back for natural profile
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.04, 6), this.skinMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.08, 0.125);
    head.add(nose);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.129, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      this.hairMat
    );
    hair.position.set(0, 0.095, -0.01);
    head.add(hair);

    // Headgear (Helmet + Peak + Face Grille for BAT/WK; Cap/Hat for Field/Bowl/Umpire)
    if (this.role === 'BAT' || this.role === 'WK') {
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(0.142, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        this.helmetMat
      );
      shell.position.set(0, 0.105, -0.008);
      head.add(shell);

      const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.145, 0.016, 12, 1, false, -0.8, 1.6), this.helmetMat);
      peak.position.set(0, 0.135, 0.055);
      peak.rotation.x = 0.25;
      head.add(peak);

      const grilleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 });
      const barTop = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.007, 6, 12, Math.PI * 0.85), grilleMat);
      barTop.rotation.set(Math.PI / 2, 0, Math.PI * 0.075);
      barTop.position.set(0, 0.07, 0.035);
      const barBot = barTop.clone();
      barBot.position.y = 0.035;
      head.add(barTop, barBot);
    } else if (this.role === 'UMPIRE') {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.135, 0.09, 12), this.helmetMat);
      crown.position.y = 0.19;
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.014, 16), this.helmetMat);
      brim.position.y = 0.15;
      head.add(crown, brim);
    } else {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.134, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
        this.helmetMat
      );
      cap.position.y = 0.105;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.1), this.helmetMat);
      visor.position.set(0, 0.13, 0.13);
      visor.rotation.x = 0.15;
      head.add(cap, visor);
    }

    // Shoulders & Arms (short jersey sleeves + contoured skin forearms + gloves/hands)
    const buildArm = (shoulder, upper, fore, hand) => {
      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), this.jerseyMat);
      shoulder.add(deltoid);

      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.054, 0.15, 10), this.jerseyMat);
      sleeve.position.y = -0.07;
      upper.add(sleeve);

      const bicep = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.11, 4, 8), this.skinMat);
      bicep.position.y = -0.18;
      upper.add(bicep);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), this.skinMat);
      fore.add(elbow);

      const forearmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.22, 10), this.skinMat);
      forearmMesh.position.y = -0.12;
      fore.add(forearmMesh);

      const handMat = this.role === 'BAT' || this.role === 'WK' ? this.gloveMat : this.skinMat;
      const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.05, 4, 8), handMat);
      palm.scale.set(1.1, 1, 0.72);
      palm.position.y = -0.04;
      hand.add(palm);

      if (this.role === 'BAT' || this.role === 'WK') {
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.04, 0.055, 10), this.jerseyMat);
        cuff.position.y = 0.01;
        hand.add(cuff);
      }
    };

    buildArm(shoulderL, upperArmL, foreArmL, handL);
    buildArm(shoulderR, upperArmR, foreArmR, handR);

    // Legs (sculpted thighs + knees + calves/pads + spiked cricket shoes)
    const buildLeg = (thigh, shin, foot) => {
      const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), this.trouserMat);
      thigh.add(hipBall);

      const thighMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.39, 12), this.trouserMat);
      thighMesh.position.y = -0.21;
      thigh.add(thighMesh);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 8), this.trouserMat);
      shin.add(knee);

      const shinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.046, 0.4, 12), this.trouserMat);
      shinMesh.position.y = -0.21;
      shin.add(shinMesh);

      if (this.role === 'BAT' || this.role === 'WK') {
        // Contoured front cricket pad + 3 knee rolls
        const padShell = new THREE.Mesh(
          new THREE.CylinderGeometry(0.078, 0.06, 0.42, 10, 1, false, -0.95, 1.9),
          this.padMat
        );
        padShell.position.set(0, -0.2, 0.025);
        shin.add(padShell);

        for (let i = 0; i < 3; i++) {
          const roll = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.08, 4, 8), this.padMat);
          roll.rotation.z = Math.PI / 2;
          roll.position.set(0, -0.02 - i * 0.045, 0.072);
          shin.add(roll);
        }
      }

      // Athletic cricket shoe
      const shoeUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.12, 4, 8), this.shoeMat);
      shoeUpper.rotation.x = Math.PI / 2;
      shoeUpper.scale.set(1.0, 1.0, 0.75);
      shoeUpper.position.set(0, -0.03, 0.055);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.022, 0.22), this.jerseyMat);
      sole.position.set(0, -0.06, 0.055);
      foot.add(shoeUpper, sole);
    };

    buildLeg(thighL, shinL, footL);
    buildLeg(thighR, shinR, footR);

    // Detailed Willow Cricket Bat attached to handR socket
    if (this.role === 'BAT') {
      this.batGroup = new THREE.Group();
      const gripMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
      const willowMat = new THREE.MeshStandardMaterial({
        map: assetManager.getWillowBatTexture(),
        roughness: 0.45,
        metalness: 0.04,
      });

      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.27, 10), gripMat);
      handle.position.y = -0.11;

      // Sculpted bat blade (tapered back spine + rounded toe)
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.56, 0.036), willowMat);
      blade.position.y = -0.51;
      const spineRidge = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.52, 6), willowMat);
      spineRidge.position.set(0, -0.5, -0.016);

      this.batGroup.add(handle, blade, spineRidge);
      this.batGroup.position.set(0.02, -0.04, 0.04);
      this.batGroup.rotation.set(0.25, 0, 0.08);
      handR.add(this.batGroup);
    }

    // Ball-in-hand mesh for bowler
    if (this.role === 'BOWL') {
      this.handBall = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 12, 12),
        new THREE.MeshStandardMaterial({ map: assetManager.getLeatherBallTexture(false), roughness: 0.35 })
      );
      this.handBall.position.set(0, -0.05, 0.03);
      handR.add(this.handBall);
    }
  }

  setColor(primaryHex, secondaryHex = primaryHex, playerNumber = this.playerNumber) {
    this.jerseyColor = primaryHex;
    this.secondaryColor = secondaryHex;
    this.playerNumber = playerNumber;
    if (this.role === 'UMPIRE') return;

    this.jerseyMat.map = assetManager.getJerseyTexture(primaryHex, secondaryHex, playerNumber);
    this.jerseyMat.needsUpdate = true;
    this.trouserMat.color.set(primaryHex);
    this.helmetMat.color.set(primaryHex);
  }

  setBallVisible(visible) {
    if (this.handBall) this.handBall.visible = visible;
  }

  /**
   * Maps legacy string states OR explicit animation clip names to AnimationController
   */
  setState(state, opts = {}) {
    const legacyMap = {
      idle: this.role === 'BAT' ? 'BAT_IDLE' : this.role === 'WK' ? 'WK_CROUCH_IDLE' : this.role === 'BOWL' ? 'BOWL_IDLE' : 'FIELD_IDLE',
      batStance: 'BAT_IDLE',
      batSwing: 'BAT_STRAIGHT_DRIVE',
      runUp: 'BOWL_RUNUP',
      sprint: this.role === 'BAT' ? 'RUN_SPRINT' : 'SPRINT',
      bowlRelease: 'BOWL_RELEASE_FAST',
      dive: this.role === 'WK' ? 'WK_DIVE_LEFT' : 'DIVE_FORWARD',
      celebrate: 'CELEBRATE_FIST_PUMP',
    };
    const clipName = legacyMap[state] || state;
    this.animState = clipName;
    this.animController.play(clipName, opts);
  }

  setTimeScale(scale) {
    this.animController.setTimeScale(scale);
  }

  trackBall(ballWorldPos) {
    this.animController.trackTarget(ballWorldPos, this.group.position, this.group.rotation.y);
  }

  update(dt) {
    this.animController.update(dt);
  }

  dispose() {
    this.animController.dispose();
  }
}
