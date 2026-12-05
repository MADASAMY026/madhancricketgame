import * as THREE from 'three';

function createOutfieldTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const cx = 256;
  const cy = 256;

  ctx.fillStyle = '#1f6e32';
  ctx.fillRect(0, 0, 512, 512);

  for (let r = 250; r > 12; r -= 20) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = Math.floor(r / 20) % 2 === 0 ? '#247d3a' : '#1b632d';
    ctx.fill();
  }

  // Subtle mowed radial strips
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 10;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 256, cy + Math.sin(a) * 256);
    ctx.stroke();
  }

  // 30-yard circle
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(cx, cy, 98, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPitchTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#c8a97e';
  ctx.fillRect(0, 0, 256, 1024);

  // Subtle rolled clay texture & cracks
  ctx.fillStyle = 'rgba(130, 98, 62, 0.25)';
  ctx.fillRect(34, 85, 188, 150);
  ctx.fillRect(34, 790, 188, 150);

  ctx.strokeStyle = 'rgba(90, 62, 36, 0.24)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 24; i++) {
    const x = 40 + ((i * 37) % 176);
    const y = 120 + ((i * 79) % 780);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 2 === 0 ? 1 : -1) * 14), y + 26);
    ctx.stroke();
  }

  // Creases
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;

  const drawCreaseSet = (stumpY, dir) => {
    ctx.beginPath();
    ctx.moveTo(20, stumpY);
    ctx.lineTo(236, stumpY);
    ctx.stroke();

    const popY = stumpY + dir * 55;
    ctx.beginPath();
    ctx.moveTo(8, popY);
    ctx.lineTo(248, popY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(28, stumpY - dir * 50);
    ctx.lineTo(28, popY);
    ctx.moveTo(228, stumpY - dir * 50);
    ctx.lineTo(228, popY);
    ctx.stroke();

    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(56, stumpY);
    ctx.lineTo(56, popY);
    ctx.moveTo(200, stumpY);
    ctx.lineTo(200, popY);
    ctx.stroke();
    ctx.lineWidth = 4;
  };

  drawCreaseSet(56, 1);
  drawCreaseSet(968, -1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class StadiumScene {
  constructor(scene, stadium, teamAColor = '#f59e0b', teamBColor = '#0284c7', quality = 'medium') {
    this.scene = scene;
    this.stadium = stadium;
    this.group = new THREE.Group();
    this.crowdMesh = null;
    this.crowdTime = 0;

    const skyColor = stadium?.sky || 0x0b162c;
    scene.background = new THREE.Color(skyColor);
    scene.fog = new THREE.FogExp2(skyColor, 0.0038);

    this.buildOutfield(quality);
    this.buildPitch(quality);
    this.buildBoundaryAndBoards(teamAColor, teamBColor);
    this.buildSightScreensAndPavilion(teamAColor, teamBColor);
    this.buildStandsAndFloodlights(teamAColor, teamBColor, quality);

    scene.add(this.group);
  }

  buildOutfield(quality) {
    const geo = new THREE.CircleGeometry(75, quality === 'low' ? 36 : 56);
    const mat = new THREE.MeshLambertMaterial({ map: createOutfieldTexture() });
    const ground = new THREE.Mesh(geo, mat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = quality === 'high';
    this.group.add(ground);
  }

  buildPitch(quality) {
    const geo = new THREE.PlaneGeometry(3.05, 22.56);
    const mat = new THREE.MeshLambertMaterial({ map: createPitchTexture() });
    const pitch = new THREE.Mesh(geo, mat);
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.015;
    pitch.receiveShadow = quality === 'high';
    this.group.add(pitch);
  }

  buildBoundaryAndBoards(colorA, colorB) {
    const rope = new THREE.Mesh(
      new THREE.TorusGeometry(66, 0.14, 8, 72),
      new THREE.MeshLambertMaterial({ color: 0xf8fafc })
    );
    rope.rotation.x = Math.PI / 2;
    rope.position.y = 0.14;
    this.group.add(rope);

    // Instanced boundary cushions / LED advertising boards
    const count = 40;
    const cushionGeo = new THREE.BoxGeometry(3.8, 0.72, 0.52);
    const cushionMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const cushions = new THREE.InstancedMesh(cushionGeo, cushionMat, count);
    const dummy = new THREE.Object3D();
    const colA = new THREE.Color(colorA);
    const colB = new THREE.Color(colorB);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      dummy.position.set(Math.sin(angle) * 67.4, 0.36, Math.cos(angle) * 67.4);
      dummy.rotation.set(0, angle, 0);
      dummy.updateMatrix();
      cushions.setMatrixAt(i, dummy.matrix);
      cushions.setColorAt(i, i % 2 === 0 ? colA : colB);
    }
    cushions.instanceMatrix.needsUpdate = true;
    if (cushions.instanceColor) cushions.instanceColor.needsUpdate = true;
    this.group.add(cushions);
  }

  buildSightScreensAndPavilion(colorA, colorB) {
    const screenMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });

    // Sight screens behind bowler (-Z) and batter (+Z)
    [-69.5, 69.5].forEach((zPos) => {
      const screen = new THREE.Mesh(new THREE.BoxGeometry(11, 4.8, 0.4), screenMat);
      screen.position.set(0, 2.8, zPos);
      const base = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.6, 0.8), frameMat);
      base.position.set(0, 0.3, zPos);
      this.group.add(screen, base);
    });

    // Main Pavilion & Player Dugouts along square boundary
    const pavilion = new THREE.Mesh(new THREE.BoxGeometry(24, 9.5, 8), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
    pavilion.position.set(0, 4.75, 76);
    const pavGlass = new THREE.Mesh(new THREE.BoxGeometry(21, 3.6, 0.3), new THREE.MeshLambertMaterial({ color: 0x38bdf8 }));
    pavGlass.position.set(0, 6.2, 71.9);
    const pavRoof = new THREE.Mesh(new THREE.BoxGeometry(26, 0.8, 10), new THREE.MeshLambertMaterial({ color: colorA }));
    pavRoof.position.set(0, 9.8, 75.5);
    this.group.add(pavilion, pavGlass, pavRoof);

    // Team Dugouts
    [
      [-18, 70, colorA],
      [18, 70, colorB],
    ].forEach(([x, z, col]) => {
      const dugout = new THREE.Mesh(new THREE.BoxGeometry(7.5, 2.4, 2.5), new THREE.MeshLambertMaterial({ color: 0x0f172a }));
      dugout.position.set(x, 1.2, z);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.25, 2.9), new THREE.MeshLambertMaterial({ color: col }));
      canopy.position.set(x, 2.5, z);
      this.group.add(dugout, canopy);
    });
  }

  buildStandsAndFloodlights(colorA, colorB, quality) {
    const lowerWall = new THREE.Mesh(
      new THREE.CylinderGeometry(74, 71, 4.8, 40, 1, true),
      new THREE.MeshLambertMaterial({ color: 0x1e293b, side: THREE.DoubleSide })
    );
    lowerWall.position.y = 2.4;
    this.group.add(lowerWall);

    const upperDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(87, 74, 12.5, 40, 1, true),
      new THREE.MeshLambertMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
    );
    upperDeck.position.y = 11.0;
    this.group.add(upperDeck);

    const roof = new THREE.Mesh(
      new THREE.RingGeometry(73, 89, 40),
      new THREE.MeshLambertMaterial({ color: 0x334155, side: THREE.DoubleSide })
    );
    roof.rotation.x = Math.PI / 2;
    roof.position.y = 18.0;
    this.group.add(roof);

    const crowdCount = quality === 'low' ? 320 : quality === 'medium' ? 680 : 1100;
    const crowdGeo = new THREE.BoxGeometry(0.65, 0.95, 0.65);
    const crowdMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);

    const dummy = new THREE.Object3D();
    const palette = [new THREE.Color(colorA), new THREE.Color(colorB), new THREE.Color(0xf8fafc), new THREE.Color(0xfacc15)];

    for (let i = 0; i < crowdCount; i++) {
      const tier = i % 3;
      const radius = 74.5 + tier * 3.4 + (Math.random() - 0.5) * 1.1;
      const y = 5.4 + tier * 3.2;
      const angle = (i / crowdCount) * Math.PI * 2 + Math.random() * 0.08;
      dummy.position.set(Math.sin(angle) * radius, y, Math.cos(angle) * radius);
      dummy.rotation.y = angle;
      dummy.updateMatrix();
      this.crowdMesh.setMatrixAt(i, dummy.matrix);
      this.crowdMesh.setColorAt(i, palette[i % palette.length]);
    }
    this.crowdMesh.instanceMatrix.needsUpdate = true;
    if (this.crowdMesh.instanceColor) this.crowdMesh.instanceColor.needsUpdate = true;
    this.group.add(this.crowdMesh);

    const towerPositions = [
      [62, 62],
      [-62, 62],
      [62, -62],
      [-62, -62],
    ];
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x64748b });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });

    towerPositions.forEach(([x, z]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 34, 8), poleMat);
      pole.position.set(x, 17, z);
      this.group.add(pole);

      const head = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3.4, 1.2), glowMat);
      head.position.set(x, 34, z);
      head.lookAt(0, 0, 0);
      this.group.add(head);
    });
  }

  update(dt, excitement = 0) {
    if (!this.crowdMesh) return;
    if (excitement > 0) {
      this.crowdTime += dt * 9;
      this.crowdMesh.position.y = Math.abs(Math.sin(this.crowdTime)) * 0.45 * excitement;
    } else {
      this.crowdTime += dt * 1.8;
      this.crowdMesh.position.y = Math.sin(this.crowdTime) * 0.04;
    }
  }
}
