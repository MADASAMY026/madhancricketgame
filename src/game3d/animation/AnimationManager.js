import * as THREE from 'three';

const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();

/**
 * Compiles keyframe pose definitions into cached THREE.AnimationClip instances.
 * Pose format per clip:
 * {
 *   duration: number,
 *   bones: {
 *     boneName: [ { t: 0..1, r?: [rx, ry, rz], p?: [px, py, pz] }, ... ]
 *   }
 * }
 */
class AnimationManager {
  constructor() {
    this.clips = new Map();
  }

  registerClips(clipDefinitions) {
    Object.entries(clipDefinitions).forEach(([name, def]) => {
      this.clips.set(name, this.compileClip(name, def));
    });
  }

  getClip(name) {
    return this.clips.get(name) || this.clips.get('FIELD_IDLE') || null;
  }

  compileClip(name, def) {
    const duration = def.duration || 1.0;
    const tracks = [];

    Object.entries(def.bones || {}).forEach(([boneName, keyframes]) => {
      if (!keyframes || keyframes.length === 0) return;

      const rotTimes = [];
      const rotValues = [];
      const posTimes = [];
      const posValues = [];

      keyframes.forEach((kf) => {
        const time = kf.t * duration;
        if (kf.r) {
          _euler.set(kf.r[0], kf.r[1], kf.r[2], 'XYZ');
          _quat.setFromEuler(_euler);
          rotTimes.push(time);
          rotValues.push(_quat.x, _quat.y, _quat.z, _quat.w);
        }
        if (kf.p) {
          posTimes.push(time);
          posValues.push(kf.p[0], kf.p[1], kf.p[2]);
        }
      });

      if (rotTimes.length > 0) {
        tracks.push(new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, rotTimes, rotValues));
      }
      if (posTimes.length > 0) {
        tracks.push(new THREE.VectorKeyframeTrack(`${boneName}.position`, posTimes, posValues));
      }
    });

    return new THREE.AnimationClip(name, duration, tracks);
  }
}

export const animationManager = new AnimationManager();
