import * as THREE from 'three';

export class Engine3D {
  constructor(container, quality = 'medium') {
    this.container = container;
    this.quality = quality;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.2, 320);

    this.renderer = new THREE.WebGLRenderer({
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.applyQuality(quality);
    this.container.appendChild(this.renderer.domElement);

    this.setupLights();
    this.clock = new THREE.Clock();
    this.rafId = null;
    this.onUpdate = null;
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  applyQuality(quality) {
    this.quality = quality;
    const dpr = window.devicePixelRatio || 1;
    const cap = quality === 'low' ? 1.0 : quality === 'medium' ? 1.35 : 1.75;
    this.renderer.setPixelRatio(Math.min(dpr, cap));
    this.renderer.shadowMap.enabled = quality === 'high';
    if (quality === 'high') {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    this.resize();
  }

  setupLights() {
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e3a1e, 1.05);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 1.65);
    this.sunLight.position.set(28, 46, -24);
    this.scene.add(this.sunLight);

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.55);
    fill.position.set(-25, 22, 28);
    this.scene.add(fill);
  }

  resize() {
    if (!this.container) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || 360;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  start(updateFn) {
    this.onUpdate = updateFn;
    this.clock.start();
    const loop = () => {
      this.rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, this.clock.getDelta());
      if (this.onUpdate) this.onUpdate(dt);
      this.renderer.render(this.scene, this.camera);
    };
    this.stop();
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
