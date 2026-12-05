import * as THREE from 'three';
import { assetManager } from './AssetManager.js';

export class StumpsAndBall {
  constructor(scene, isWhiteBall = false) {
    this.scene = scene;
    this.strikerStumps = this.createStumpSet(10.06);
    this.bowlerStumps = this.createStumpSet(-10.06);
    scene.add(this.strikerStumps.group);
    scene.add(this.bowlerStumps.group);

    this.ballGroup = new THREE.Group();
    const ballGeo = new THREE.SphereGeometry(0.072, 16, 16);
    const ballMat = new THREE.MeshStandardMaterial({
      map: assetManager.getLeatherBallTexture(isWhiteBall),
      roughness: 0.34,
      metalness: 0.08,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);

    // Subtle motion blur / speed trail
    const trailGeo = new THREE.ConeGeometry(0.055, 0.55, 8);
    trailGeo.rotateX(Math.PI / 2);
    const trailMat = new THREE.MeshBasicMaterial({
      color: isWhiteBall ? 0xe2e8f0 : 0xf87171,
      transparent: true,
      opacity: 0.28,
    });
    this.trailMesh = new THREE.Mesh(trailGeo, trailMat);
    this.trailMesh.position.z = -0.28;
    this.trailMesh.visible = false;
    this.ballGroup.add(this.ballMesh, this.trailMesh);

    const shadowGeo = new THREE.CircleGeometry(0.16, 12);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 });
    this.ballShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.02;

    scene.add(this.ballGroup);
    scene.add(this.ballShadow);

    this.pitchMarker = this.createPitchMarker();
    scene.add(this.pitchMarker);
  }

  createStumpSet(zPos) {
    const group = new THREE.Group();
    group.position.set(0, 0, zPos);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.5 });
    const bailMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 });
    const stumpGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.71, 10);
    const bailGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.105, 8);

    const stumps = [-0.11, 0, 0.11].map((x) => {
      const m = new THREE.Mesh(stumpGeo, woodMat);
      m.position.set(x, 0.355, 0);
      group.add(m);
      return m;
    });

    const bails = [-0.055, 0.055].map((x) => {
      const b = new THREE.Mesh(bailGeo, bailMat);
      b.rotation.z = Math.PI / 2;
      b.position.set(x, 0.722, 0);
      group.add(b);
      return b;
    });

    return { group, stumps, bails, broken: false };
  }

  createPitchMarker() {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.28, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.1, 16),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.75 })
    );
    dot.rotation.x = -Math.PI / 2;
    dot.position.y = 0.026;
    group.add(ring, dot);
    group.position.set(0, 0, 4.5);
    return group;
  }

  setMarker(x, z, visible = true, color = 0xfacc15) {
    this.pitchMarker.visible = visible;
    this.pitchMarker.position.set(x, 0, z);
    this.pitchMarker.children[0].material.color.setHex(color);
  }

  knockStumps(end = 'striker', dirZ = 1) {
    const set = end === 'striker' ? this.strikerStumps : this.bowlerStumps;
    if (set.broken) return;
    set.broken = true;
    set.stumps[1].rotation.x = dirZ * 0.95;
    set.stumps[1].position.z = dirZ * 0.28;
    set.stumps[2].rotation.x = dirZ * 0.55;
    set.stumps[2].rotation.z = -0.4;
    set.bails.forEach((b, i) => {
      b.position.y = 1.15;
      b.position.z = dirZ * (0.48 + i * 0.22);
      b.rotation.y = i === 0 ? 1.1 : -0.95;
    });
  }

  resetStumps() {
    [this.strikerStumps, this.bowlerStumps].forEach((set) => {
      set.broken = false;
      set.stumps.forEach((m, i) => {
        m.position.set([-0.11, 0, 0.11][i], 0.355, 0);
        m.rotation.set(0, 0, 0);
      });
      set.bails.forEach((b, i) => {
        b.position.set([-0.055, 0.055][i], 0.722, 0);
        b.rotation.set(0, 0, Math.PI / 2);
      });
    });
  }

  setBallPosition(x, y, z, spinVel = 0, speed = 0) {
    this.ballGroup.position.set(x, Math.max(0.072, y), z);
    this.ballMesh.rotation.x += speed * 0.035;
    this.ballMesh.rotation.y += spinVel * 0.09;
    this.trailMesh.visible = speed > 18;
    this.ballShadow.position.set(x, 0.022, z);
    const scale = Math.max(0.4, 1 - y * 0.08);
    this.ballShadow.scale.setScalar(scale);
    this.ballShadow.material.opacity = Math.max(0.1, 0.38 - y * 0.03);
  }
}
