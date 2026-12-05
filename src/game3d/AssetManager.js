import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

class AssetManager {
  constructor() {
    this.textureCache = new Map();
    this.gltfCache = new Map();
    this.manager = new THREE.LoadingManager();
    this.gltfLoader = new GLTFLoader(this.manager);
  }

  /**
   * Attempts to load an optional GLTF/GLB asset; returns null gracefully if absent
   * so offline Android / procedural rigged characters always work without errors.
   */
  async loadOptionalGLTF(url) {
    if (!url) return null;
    if (this.gltfCache.has(url)) return this.gltfCache.get(url);
    try {
      const gltf = await this.gltfLoader.loadAsync(url);
      this.gltfCache.set(url, gltf);
      return gltf;
    } catch {
      return null;
    }
  }

  getJerseyTexture(primaryHex = '#f59e0b', secondaryHex = '#b45309', number = '') {
    const key = `jersey_${primaryHex}_${secondaryHex}_${number}`;
    if (this.textureCache.has(key)) return this.textureCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, primaryHex);
    grad.addColorStop(1, secondaryHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Athletic side stripes & collar trim
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 0, 22, 256);
    ctx.fillRect(234, 0, 22, 256);

    // Subtle breathable fabric micro-dots
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let y = 8; y < 256; y += 12) {
      for (let x = 28; x < 228; x += 12) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    // Stitching & collar V-trim
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(94, 8);
    ctx.lineTo(128, 34);
    ctx.lineTo(162, 8);
    ctx.stroke();

    if (number) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '900 76px Arial Black, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(number), 128, 138);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(key, tex);
    return tex;
  }

  getWillowBatTexture() {
    const key = 'willow_bat';
    if (this.textureCache.has(key)) return this.textureCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f3d9a4';
    ctx.fillRect(0, 0, 128, 256);

    // Vertical wood grain lines
    ctx.strokeStyle = 'rgba(165, 118, 56, 0.25)';
    ctx.lineWidth = 2;
    for (let x = 6; x < 128; x += 9) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 3, 85, x - 3, 170, x, 256);
      ctx.stroke();
    }

    // Brand sticker stripe across middle
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(18, 92, 92, 34);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(18, 122, 92, 6);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(key, tex);
    return tex;
  }

  getLeatherBallTexture(isWhite = false) {
    const key = isWhite ? 'ball_white' : 'ball_red';
    if (this.textureCache.has(key)) return this.textureCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = isWhite ? '#f1f5f9' : '#991b1b';
    ctx.fillRect(0, 0, 256, 128);

    // Subtle leather shine gradient
    const grad = ctx.createRadialGradient(90, 48, 8, 128, 64, 120);
    grad.addColorStop(0, isWhite ? 'rgba(255,255,255,0.4)' : 'rgba(239,68,68,0.45)');
    grad.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    // Equatorial stitched seam
    ctx.fillStyle = isWhite ? '#1e293b' : '#f8fafc';
    for (let x = 4; x < 256; x += 10) {
      ctx.fillRect(x, 59, 6, 3);
      ctx.fillRect(x, 66, 6, 3);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(key, tex);
    return tex;
  }

  dispose() {
    this.textureCache.forEach((t) => t.dispose());
    this.textureCache.clear();
  }
}

export const assetManager = new AssetManager();
