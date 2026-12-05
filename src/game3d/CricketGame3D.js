import * as THREE from 'three';
import { TEAMS, TEAM_COLORS } from '../data/teams.js';
import { matchState, isUserBatting } from '../state/matchState.js';
import { Engine3D } from './Engine3D.js';
import { StadiumScene } from './StadiumScene.js';
import { StumpsAndBall } from './StumpsAndBall.js';
import { PlayerRig } from './PlayerRig.js';
import { CameraRig } from './CameraRig.js';
import { BallPhysics, STRIKER_CREASE_Z, STRIKER_STUMPS_Z, BOUNDARY_RADIUS } from './BallPhysics.js';
import { BowlingController } from './BowlingController.js';
import { BattingController } from './BattingController.js';
import { FieldingManager } from './FieldingManager.js';
import { RunningController } from './RunningController.js';
import { RulesEngine } from './RulesEngine.js';
import { CricketAI } from './CricketAI.js';
import { multiplayerSync } from './MultiplayerSync.js';
import { audioEngine } from './AudioEngine.js';
import { assetManager } from './AssetManager.js';
import { mapShotNameToClip } from './animation/BattingAnimations.js';
import { mapDeliveryToClip } from './animation/BowlingAnimations.js';
import { pickRandomCelebration } from './animation/CelebrationAnimations.js';
import { recordBallOutcome } from '../modules/scoring.js';
import { isBowlerValid, isPlayerCanBowl, populateSelects } from '../modules/stats.js';

export class CricketGame3D {
  constructor() {
    this.engine = null;
    this.stadiumScene = null;
    this.stumpsBall = null;
    this.cameraRig = null;
    this.strikerRig = null;
    this.nonStrikerRig = null;
    this.bowlerRig = null;
    this.umpireRig = null;
    this.fielding = null;

    this.physics = new BallPhysics();
    this.bowling = new BowlingController();
    this.batting = new BattingController();
    this.running = new RunningController();

    this.phase = 'IDLE'; // IDLE | READY | RUNUP | FLIGHT | IN_PLAY | WAIT_RESULT | REPLAY | POST_BALL
    this.runupProgress = 0;
    this.releaseClipPlayed = false;
    this.jumpClipPlayed = false;
    this.currentDelivery = null;
    this.currentShot = null;
    this.queuedPvPDelivery = null;
    this.impactChecked = false;
    this.crowdExcitement = 0;
    this.camViewMode = 'BROADCAST';
    this.aiTimer = null;
    this.postTimer = null;
    this.pendingPostOutcome = null;

    this.raycaster = new THREE.Raycaster();
    this.pitchPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.draggingMarker = false;
    this.keysDown = new Set();

    this._onKeyDown = (e) => this.handleKeyDown(e);
    this._onKeyUp = (e) => this.keysDown.delete(e.code);
  }

  getTeamPalette(teamKey) {
    const tc = TEAM_COLORS[teamKey];
    const fallback = TEAMS[teamKey]?.color || '#f59e0b';
    return {
      top: tc?.top || fallback,
      bottom: tc?.bottom || fallback,
    };
  }

  startMatchSession() {
    const mount = document.getElementById('canvas-3d-mount');
    if (!mount) return;
    this.stop({ keepMultiplayer: matchState.playMode === '3d_pvp' });

    const s = matchState.inn[matchState.innings];
    const batPal = this.getTeamPalette(s.batTeamKey);
    const bowlPal = this.getTeamPalette(s.bowlTeamKey);

    this.engine = new Engine3D(mount, matchState.qualityPreset);
    this.stadiumScene = new StadiumScene(
      this.engine.scene,
      matchState.selStadium,
      batPal.top,
      bowlPal.top,
      matchState.qualityPreset
    );
    this.stumpsBall = new StumpsAndBall(this.engine.scene, false);
    this.cameraRig = new CameraRig(this.engine.camera);

    const strInfo = this.getPlayerObj(s.batTeamKey, s.striker);
    const nonInfo = this.getPlayerObj(s.batTeamKey, s.nonStriker);
    const bwlInfo = this.getPlayerObj(s.bowlTeamKey, s.bowler);

    this.strikerRig = new PlayerRig({
      jerseyColor: batPal.top,
      secondaryColor: batPal.bottom,
      playerNumber: strInfo.num || 7,
      role: 'BAT',
      batHand: strInfo.batHand || 'R',
      skinToneIndex: 0,
    });
    this.nonStrikerRig = new PlayerRig({
      jerseyColor: batPal.top,
      secondaryColor: batPal.bottom,
      playerNumber: nonInfo.num || 18,
      role: 'BAT',
      batHand: nonInfo.batHand || 'R',
      skinToneIndex: 2,
    });
    this.bowlerRig = new PlayerRig({
      jerseyColor: bowlPal.top,
      secondaryColor: bowlPal.bottom,
      playerNumber: bwlInfo.num || 99,
      role: 'BOWL',
      skinToneIndex: 1,
    });
    this.umpireRig = new PlayerRig({ role: 'UMPIRE', skinToneIndex: 3 });
    this.umpireRig.group.position.set(0.1, 0, -11.4);
    this.umpireRig.group.rotation.y = 0;

    this.engine.scene.add(this.strikerRig.group);
    this.engine.scene.add(this.nonStrikerRig.group);
    this.engine.scene.add(this.bowlerRig.group);
    this.engine.scene.add(this.umpireRig.group);

    this.fielding = new FieldingManager(this.engine.scene, bowlPal.top, bowlPal.bottom);

    this.bindCanvasEvents(this.engine.renderer.domElement);
    this.bindHudControls();
    this.setupPvPHooks();
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    this.engine.start((dt) => this.update(dt));
    this.prepareNextBall();
  }

  stop(options = {}) {
    clearTimeout(this.aiTimer);
    clearTimeout(this.postTimer);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.keysDown.clear();
    this.queuedPvPDelivery = null;
    this.phase = 'IDLE';
    this.strikerRig?.dispose();
    this.nonStrikerRig?.dispose();
    this.bowlerRig?.dispose();
    this.umpireRig?.dispose();
    this.fielding?.dispose();
    if (this.engine) {
      this.engine.dispose();
      this.engine = null;
    }
    assetManager.dispose();
    if (!options.keepMultiplayer) {
      multiplayerSync.stop();
    }
  }

  applyQuality(preset) {
    this.engine?.applyQuality(preset);
  }

  getPlayerObj(teamKey, name) {
    return (
      TEAMS[teamKey]?.players?.find((p) => p.name === name) || {
        num: 10,
        batHand: 'R',
        bowlType: 'FAST',
        bat: 78,
        bowl: 78,
      }
    );
  }

  setupPvPHooks() {
    if (matchState.playMode !== '3d_pvp') return;
    if (matchState.pvp.roomCode && !multiplayerSync.isListening()) {
      multiplayerSync.listenRoom(matchState.pvp.roomCode);
    }
    multiplayerSync.onDeliveryReceived = (delivery) => {
      if (this.phase === 'IDLE' || !isUserBatting()) return;
      if (this.phase !== 'READY') {
        this.queuedPvPDelivery = delivery;
        return;
      }
      if (delivery.fieldPreset) this.fielding.setPreset(delivery.fieldPreset);
      this.launchSequence(delivery);
    };
    multiplayerSync.onResultReceived = (payload) => {
      if (this.phase === 'IDLE' || isUserBatting()) return;
      if (payload.hitVector) {
        if (payload.hitPos) {
          this.physics.pos.set(payload.hitPos.x, payload.hitPos.y, payload.hitPos.z);
        }
        this.impactChecked = true;
        this.physics.applyBatHit(new THREE.Vector3(payload.hitVector.x, payload.hitVector.y, payload.hitVector.z), 6);
        this.currentShot = {
          shotName: payload.shotName || 'Stroke',
          timing: { label: payload.timing || 'GOOD' },
          timingLabel: payload.timing || 'GOOD',
        };
        this.strikerRig.setState(mapShotNameToClip(this.currentShot.shotName, this.currentShot.timingLabel, false), { force: true });
        audioEngine.playBatHit(0.85);
        this.phase = 'IN_PLAY';
        this.cameraRig.followBall(this.physics.pos);
      } else if (payload.outcome) {
        const out = payload.outcome;
        if (this.phase === 'WAIT_RESULT') {
          this.phase = 'FLIGHT';
        }
        if (out.type === 'WICKET') {
          if (out.dismissal === 'BOWLED' || out.dismissal === 'STUMPED' || out.dismissal === 'RUNOUT') {
            this.stumpsBall.knockStumps('striker', 1);
          }
          this.umpireRig.setState('UMPIRE_OUT', { force: true });
          this.bowlerRig.setState(pickRandomCelebration(), { force: true });
          this.fielding.celebrateTeam();
          audioEngine.playCrowdCheer(0.95);
        } else if (out.runs === 6 || out.runs === 4) {
          this.umpireRig.setState(out.runs === 6 ? 'UMPIRE_SIX' : 'UMPIRE_FOUR', { force: true });
          audioEngine.playCrowdCheer(out.runs === 6 ? 1.0 : 0.7);
        } else if (out.type === 'WD') {
          this.umpireRig.setState('UMPIRE_WIDE', { force: true });
        } else if (out.type === 'NB') {
          this.umpireRig.setState('UMPIRE_NOBALL', { force: true });
        }
        this.finalizeBall(out);
      }
    };
  }

  prepareNextBall() {
    if (matchState.matchOver || !this.engine) return;
    const s = matchState.inn[matchState.innings];
    if (!s || !s.striker || !s.bowler) return;

    if (!isBowlerValid(s.bowler, matchState.innings).valid) {
      const nextB = s.bowling.find((n) => isPlayerCanBowl(n, matchState.innings) && isBowlerValid(n, matchState.innings).valid);
      if (nextB) s.bowler = nextB;
      populateSelects();
    }

    const batPal = this.getTeamPalette(s.batTeamKey);
    const bowlPal = this.getTeamPalette(s.bowlTeamKey);
    const strikerInfo = this.getPlayerObj(s.batTeamKey, s.striker);
    const nonStrikerInfo = this.getPlayerObj(s.batTeamKey, s.nonStriker);
    const bowlerInfo = this.getPlayerObj(s.bowlTeamKey, s.bowler);

    this.strikerRig.setColor(batPal.top, batPal.bottom, strikerInfo.num);
    this.nonStrikerRig.setColor(batPal.top, batPal.bottom, nonStrikerInfo.num);
    this.bowlerRig.setColor(bowlPal.top, bowlPal.bottom, bowlerInfo.num);
    this.fielding.setTeamColor(bowlPal.top, bowlPal.bottom);

    this.strikerRig.batHand = strikerInfo.batHand || 'R';
    this.strikerRig.setTimeScale(1);
    this.nonStrikerRig.setTimeScale(1);
    this.bowlerRig.setTimeScale(1);

    this.batting.resetForBall(strikerInfo.batHand || 'R');
    this.running.reset();
    this.stumpsBall.resetStumps();
    this.cameraRig.clearReplayBuffer();
    this.toggleReplayBadge(false);

    const isSpin = bowlerInfo.bowlType === 'OFF' || bowlerInfo.bowlType === 'LEG';
    this.fielding.resetPositions(isSpin);

    this.physics.active = false;
    this.physics.phase = 'IDLE';
    this.physics.pos.set(-0.45, 1.35, -8.84);
    this.currentDelivery = null;
    this.currentShot = null;
    this.impactChecked = false;
    this.releaseClipPlayed = false;
    this.jumpClipPlayed = false;
    this.crowdExcitement = 0;

    this.strikerRig.group.position.set(this.batting.creaseX, 0, STRIKER_CREASE_Z);
    this.strikerRig.group.rotation.y = Math.PI;
    this.strikerRig.setState('BAT_IDLE', { force: true });

    this.nonStrikerRig.group.position.set(0.65, 0, -STRIKER_CREASE_Z);
    this.nonStrikerRig.group.rotation.y = 0;
    this.nonStrikerRig.setState('FIELD_ALERT', { force: true });

    const startZ = isSpin ? -12.6 : -16.4;
    this.bowlerRig.group.position.set(-0.45, 0, startZ);
    this.bowlerRig.group.rotation.y = 0;
    this.bowlerRig.setBallVisible(true);
    this.bowlerRig.setState('BOWL_IDLE', { force: true });

    this.umpireRig.setState('FIELD_IDLE', { force: true });
    this.stumpsBall.setBallPosition(-0.45, 1.0, startZ + 0.2);
    this.updateLoftMeterUI();
    this.updateTimingNeedle(0.5);

    this.phase = 'READY';
    const userBatting = isUserBatting();
    this.updateControlPanels(userBatting, bowlerInfo.bowlType || 'FAST');

    if (userBatting) {
      this.stumpsBall.setMarker(0, 5.2, false);
      if (this.camViewMode === 'BATTING_CLOSE') this.cameraRig.setBattingCloseView();
      else this.cameraRig.setBroadcastBowlerEnd();

      if (matchState.playMode === '3d_ai') {
        this.setPrompt('Mobile: Swipe or D-Pad • Laptop: WASD / Arrows');
        clearTimeout(this.aiTimer);
        this.aiTimer = setTimeout(() => {
          if (this.phase !== 'READY') return;
          const deliv = CricketAI.chooseDelivery(
            matchState.aiDifficulty,
            bowlerInfo.bowlType || 'FAST',
            s,
            matchState.totalOvers,
            matchState.freeHit
          );
          if (deliv.fieldPreset) this.fielding.setPreset(deliv.fieldPreset);
          this.launchSequence(deliv);
        }, 850);
      } else if (matchState.playMode === '3d_pvp') {
        if (this.queuedPvPDelivery) {
          const queued = this.queuedPvPDelivery;
          this.queuedPvPDelivery = null;
          if (queued.fieldPreset) this.fielding.setPreset(queued.fieldPreset);
          this.launchSequence(queued);
        } else {
          this.setPrompt(`Waiting for ${matchState.pvp.opponentName} to bowl...`);
        }
      }
    } else {
      this.cameraRig.setBowlingMarkerView();
      this.stumpsBall.setMarker(this.bowling.targetX, this.bowling.targetZ, true, 0xfacc15);
      this.bowling.startMeter();
      this.setPrompt('Aim on pitch (Drag or Arrows) • BOWL / Space in green zone!');
    }
  }

  launchSequence(deliveryParams) {
    this.currentDelivery = deliveryParams;
    this.stumpsBall.setMarker(deliveryParams.targetX, deliveryParams.targetZ, true, 0x38bdf8);
    this.phase = 'RUNUP';
    this.runupProgress = 0;
    this.releaseClipPlayed = false;
    this.jumpClipPlayed = false;
    this.bowlerRig.setState('BOWL_PREP', { force: true });
    this.strikerRig.setState('BAT_READY', { force: true });
    if (isUserBatting()) {
      this.setPrompt(`${deliveryParams.deliveryName} incoming — Swipe or press Arrow/WASD!`);
    } else {
      this.setPrompt(`Bowling ${deliveryParams.deliveryName} at ${deliveryParams.speedKmh} km/h...`);
    }
  }

  update(dt) {
    if (!this.engine || this.phase === 'IDLE') return;

    if (this.phase === 'READY' && !isUserBatting()) {
      const aimSpeed = 2.6 * dt;
      let moved = false;
      if (this.keysDown.has('ArrowLeft') || this.keysDown.has('KeyA')) {
        this.bowling.moveTarget(aimSpeed, 0);
        moved = true;
      }
      if (this.keysDown.has('ArrowRight') || this.keysDown.has('KeyD')) {
        this.bowling.moveTarget(-aimSpeed, 0);
        moved = true;
      }
      if (this.keysDown.has('ArrowUp') || this.keysDown.has('KeyW')) {
        this.bowling.moveTarget(0, -aimSpeed * 2.2);
        moved = true;
      }
      if (this.keysDown.has('ArrowDown') || this.keysDown.has('KeyS')) {
        this.bowling.moveTarget(0, aimSpeed * 2.2);
        moved = true;
      }
      if (moved) {
        this.stumpsBall.setMarker(this.bowling.targetX, this.bowling.targetZ, true, 0xfacc15);
      }
      this.bowling.updateMeter(dt);
      const fill = document.getElementById('hud-speed-fill');
      if (fill) fill.style.width = `${Math.round(this.bowling.meterVal * 100)}%`;
    }

    this.stadiumScene.update(dt, this.crowdExcitement);
    this.cameraRig.update(dt);
    this.strikerRig.update(dt);
    this.nonStrikerRig.update(dt);
    this.bowlerRig.update(dt);
    this.umpireRig.update(dt);
    this.drawFieldRadar();

    if (this.phase === 'REPLAY') {
      const frame = this.cameraRig.stepReplay(dt);
      if (frame) {
        this.stumpsBall.setBallPosition(frame.bx, frame.by, frame.bz, 4, 15);
        this.strikerRig.group.position.set(frame.sx, 0, frame.sz);
        this.bowlerRig.group.position.z = frame.bwz;
      } else {
        this.toggleReplayBadge(false);
        this.strikerRig.setTimeScale(1);
        this.phase = 'POST_BALL';
        this.scheduleNextBall();
      }
      return;
    }

    if (this.phase === 'RUNUP') {
      const isSpin = ['OFFSPIN', 'LEGSPIN', 'GOOGLY', 'ARMBALL'].includes(this.currentDelivery?.deliveryId);
      const startZ = isSpin ? -12.6 : -16.4;
      const runDur = isSpin ? 0.65 : 0.85;
      this.runupProgress += dt / runDur;
      const z = THREE.MathUtils.lerp(startZ, -8.84, Math.min(1, this.runupProgress));
      this.bowlerRig.group.position.z = z;

      if (this.runupProgress > 0.12 && this.runupProgress < 0.5 && this.bowlerRig.animState !== 'BOWL_RUNUP') {
        this.bowlerRig.setState('BOWL_RUNUP');
      } else if (this.runupProgress >= 0.5 && this.runupProgress < 0.72 && this.bowlerRig.animState !== 'BOWL_ACCEL') {
        this.bowlerRig.setState(isSpin ? 'BOWL_RUNUP' : 'BOWL_ACCEL');
      } else if (this.runupProgress >= 0.72 && !this.jumpClipPlayed) {
        this.jumpClipPlayed = true;
        this.bowlerRig.setState('BOWL_JUMP', { force: true });
      } else if (this.runupProgress >= 0.86 && !this.releaseClipPlayed) {
        this.releaseClipPlayed = true;
        const releaseClip = mapDeliveryToClip(this.currentDelivery?.deliveryId);
        this.bowlerRig.setState(releaseClip, { force: true });
      }

      if (this.runupProgress < 0.96) {
        // Keep world ball synced near bowler until release
        this.stumpsBall.setBallPosition(-0.45, 1.35 + Math.sin(this.runupProgress * Math.PI) * 0.45, z + 0.1);
      }

      if (this.runupProgress >= 1) {
        this.bowlerRig.setBallVisible(false);
        this.bowlerRig.setState('BOWL_FOLLOW_THROUGH', { force: true });
        this.stumpsBall.setMarker(0, 5.2, false);
        this.phase = 'FLIGHT';
        this.physics.launchDelivery(this.currentDelivery, matchState.selStadium);
      }
      return;
    }

    if (this.phase === 'FLIGHT') {
      const subSteps = 3;
      const subDt = dt / subSteps;
      for (let i = 0; i < subSteps; i++) {
        if (this.phase !== 'FLIGHT') break;
        this.stepFlight(subDt);
      }
      this.strikerRig.trackBall(this.physics.pos);
      this.nonStrikerRig.trackBall(this.physics.pos);
      this.cameraRig.recordReplayFrame(this.physics.pos, this.strikerRig.group.position, this.bowlerRig.group.position);

      if (isUserBatting()) {
        this.updateTimingNeedle(this.batting.getTimingMeterRatio(this.physics.pos.z));
      }
      this.stumpsBall.setBallPosition(
        this.physics.pos.x,
        this.physics.pos.y,
        this.physics.pos.z,
        this.physics.spinRate,
        this.physics.vel.length()
      );
      return;
    }

    if (this.phase === 'IN_PLAY') {
      this.stepInPlay(dt);
      this.cameraRig.recordReplayFrame(this.physics.pos, this.strikerRig.group.position, this.bowlerRig.group.position);
      this.stumpsBall.setBallPosition(
        this.physics.pos.x,
        this.physics.pos.y,
        this.physics.pos.z,
        this.physics.spinRate,
        this.physics.vel.length()
      );
    }
  }

  stepFlight(dt) {
    if (!isUserBatting() && matchState.playMode === '3d_ai' && !this.impactChecked && !this.batting.pendingShot) {
      const s = matchState.inn[matchState.innings];
      const aiDecision = CricketAI.chooseShot(
        matchState.aiDifficulty,
        this.physics.pos,
        this.strikerRig.batHand,
        s,
        matchState.innings === 2 ? matchState.inn[1].runs : 0,
        matchState.totalOvers,
        matchState.freeHit
      );
      if (aiDecision && aiDecision !== 'LEAVE') {
        this.batting.pendingShot = aiDecision;
        this.strikerRig.setState(mapShotNameToClip(aiDecision.shotName, aiDecision.timing.label, false), { force: true });
      }
    }

    const impactZ = this.batting.shotMode === 'CHARGE' ? 7.6 : 8.35;
    if (!this.impactChecked && this.physics.pos.z >= impactZ && this.physics.pos.z <= 9.15) {
      this.impactChecked = true;
      const s = matchState.inn[matchState.innings];
      const strikerStats = this.getPlayerObj(s.batTeamKey, s.striker);
      const impact = this.batting.resolveImpact(this.physics.pos, strikerStats.bat || 78);

      if (impact.hit) {
        this.currentShot = impact;
        const shotClip = mapShotNameToClip(impact.shotName, impact.timingLabel, impact.edge);
        this.strikerRig.setState(shotClip, { force: true });
        audioEngine.playBatHit(impact.edge ? 0.45 : this.batting.isLofted ? 1.1 : 0.85);

        this.physics.applyBatHit(impact.hitVector, 6);
        this.phase = 'IN_PLAY';
        this.cameraRig.followBall(this.physics.pos);
        this.showTimingBadge(impact.timingLabel);
        this.toggleRunButtons(isUserBatting());

        if (matchState.playMode === '3d_pvp' && isUserBatting()) {
          multiplayerSync.publishBallResult({
            hitPos: { x: this.physics.pos.x, y: this.physics.pos.y, z: this.physics.pos.z },
            hitVector: { x: impact.hitVector.x, y: impact.hitVector.y, z: impact.hitVector.z },
            shotName: impact.shotName,
            timing: impact.timingLabel,
          });
        }
        return;
      } else {
        if (this.batting.pendingShot) {
          this.showTimingBadge('MISS');
          this.strikerRig.setState('BAT_MISS', { force: true });
        }
        if (
          !this.currentDelivery?.isNoBall &&
          RulesEngine.checkLBW(this.physics, this.strikerRig.batHand, Boolean(this.batting.pendingShot))
        ) {
          this.physics.active = false;
          this.physics.phase = 'DEAD';
          this.umpireRig.setState('UMPIRE_OUT', { force: true });
          this.bowlerRig.setState(pickRandomCelebration(), { force: true });
          this.fielding.celebrateTeam();
          this.strikerRig.setState('BATTER_DISAPPOINTED', { force: true });
          this.cameraRig.setWicketCelebration(STRIKER_STUMPS_Z);
          audioEngine.playCrowdCheer(1.0);
          audioEngine.playUmpireSignal();
          this.finalizeBall({ type: 'WICKET', dismissal: 'LBW', deliveryName: this.currentDelivery?.deliveryName }, true);
          return;
        }
      }
    }

    const isPvPBowler = matchState.playMode === '3d_pvp' && !isUserBatting();
    this.physics.step(dt, {
      onPitchBounce: () => {
        audioEngine.playBounce();
      },
      onBowled: () => {
        if (isPvPBowler) {
          this.physics.active = false;
          this.phase = 'WAIT_RESULT';
          this.setPrompt('Syncing shot result...');
          return;
        }
        if (this.currentDelivery?.isNoBall) {
          this.umpireRig.setState('UMPIRE_NOBALL', { force: true });
          audioEngine.playUmpireSignal();
          this.finalizeBall({ type: 'NB', runs: 0, deliveryName: this.currentDelivery?.deliveryName });
          return;
        }
        this.stumpsBall.knockStumps('striker', 1);
        this.umpireRig.setState('UMPIRE_OUT', { force: true });
        this.bowlerRig.setState(pickRandomCelebration(), { force: true });
        this.fielding.celebrateTeam();
        this.strikerRig.setState('BATTER_DISAPPOINTED', { force: true });
        this.cameraRig.setWicketCelebration(STRIKER_STUMPS_Z);
        audioEngine.playStumpHit();
        audioEngine.playCrowdCheer(1.0);
        this.finalizeBall({
          type: 'WICKET',
          dismissal: 'BOWLED',
          deliveryName: this.currentDelivery?.deliveryName,
        }, true);
      },
      onKeeperCollect: (pos) => {
        this.fielding.wkController.onBallCollected(pos, false);
        if (isPvPBowler) {
          this.physics.active = false;
          this.phase = 'WAIT_RESULT';
          this.setPrompt('Syncing shot result...');
          return;
        }

        // Stumping check if batter charged out & missed ball
        if (!this.currentDelivery?.isNoBall && this.batting.shotMode === 'CHARGE' && !this.impactChecked) {
          this.fielding.wkController.triggerStumping();
          this.stumpsBall.knockStumps('striker', 1);
          this.umpireRig.setState('UMPIRE_OUT', { force: true });
          audioEngine.playStumpHit();
          audioEngine.playCrowdCheer(0.95);
          this.finalizeBall({ type: 'WICKET', dismissal: 'STUMPED', deliveryName: this.currentDelivery?.deliveryName }, true);
          return;
        }

        const isNoBall =
          this.currentDelivery?.isNoBall || RulesEngine.checkWaistNoBall(pos, this.physics.bounced);
        if (isNoBall) {
          this.umpireRig.setState('UMPIRE_NOBALL', { force: true });
          audioEngine.playUmpireSignal();
          this.finalizeBall({ type: 'NB', runs: 0, deliveryName: this.currentDelivery?.deliveryName });
          return;
        }
        const isWide = RulesEngine.checkWide(pos, this.strikerRig.batHand, this.currentDelivery);
        if (isWide) {
          this.umpireRig.setState('UMPIRE_WIDE', { force: true });
          audioEngine.playUmpireSignal();
          this.finalizeBall({ type: 'WD', runs: 0, deliveryName: this.currentDelivery?.deliveryName });
          return;
        }
        this.finalizeBall({
          type: 'RUN',
          runs: 0,
          deliveryName: this.currentDelivery?.deliveryName,
        });
      },
    });
  }

  stepInPlay(dt) {
    const isPvPBowler = matchState.playMode === '3d_pvp' && !isUserBatting();
    this.physics.step(dt, {
      onBoundary: (bounced) => {
        if (isPvPBowler) {
          this.physics.active = false;
          this.running.isRunning = false;
          this.toggleRunButtons(false);
          this.phase = 'WAIT_RESULT';
          this.setPrompt('Syncing ball outcome...');
          return;
        }
        const runs = bounced ? 4 : 6;
        this.crowdExcitement = runs === 6 ? 1.0 : 0.65;
        this.toggleRunButtons(false);
        this.umpireRig.setState(runs === 6 ? 'UMPIRE_SIX' : 'UMPIRE_FOUR', { force: true });
        audioEngine.playBoundaryBoard();
        audioEngine.playCrowdCheer(runs === 6 ? 1.0 : 0.72);
        if (runs === 6) this.strikerRig.setState('BATTER_FIFTY_RAISE', { force: true });

        if (this.currentDelivery?.isNoBall) {
          this.finalizeBall({ type: 'NB', runs, shotName: this.currentShot?.shotName, timing: this.currentShot?.timingLabel }, runs === 6);
        } else {
          this.finalizeBall({ type: 'RUN', runs, shotName: this.currentShot?.shotName, timing: this.currentShot?.timingLabel }, runs === 6);
        }
      },
      onBallStopped: () => {
        if (isPvPBowler) {
          this.physics.active = false;
          this.running.isRunning = false;
          this.toggleRunButtons(false);
          this.phase = 'WAIT_RESULT';
          this.setPrompt('Syncing ball outcome...');
          return;
        }
        this.running.isRunning = false;
        this.toggleRunButtons(false);
        const runs = this.running.runsCompleted;
        if (this.currentDelivery?.isNoBall) {
          this.finalizeBall({ type: 'NB', runs, shotName: this.currentShot?.shotName });
        } else {
          this.finalizeBall({ type: 'RUN', runs, shotName: this.currentShot?.shotName, timing: this.currentShot?.timingLabel });
        }
      },
    });

    if (this.phase !== 'IN_PLAY') return;

    this.cameraRig.followBall(this.physics.pos);
    this.running.update(dt, this.strikerRig, this.nonStrikerRig);

    if (!isUserBatting() && matchState.playMode === '3d_ai' && !this.running.isRunning && this.running.runsCompleted < 3) {
      if (CricketAI.shouldAIRun(this.physics.pos, this.fielding.activeChaser?.pos, this.running.runsCompleted)) {
        this.running.callRun();
      }
    }

    const dropChance =
      matchState.playMode === '3d_ai' ? CricketAI.getDropChance(matchState.aiDifficulty) : 0.08;
    const fieldEv = this.fielding.update(dt, this.physics, dropChance);

    if (fieldEv?.type === 'CAUGHT') {
      this.toggleRunButtons(false);
      if (isPvPBowler) {
        this.physics.active = false;
        this.running.isRunning = false;
        this.phase = 'WAIT_RESULT';
        this.setPrompt('Syncing ball outcome...');
        return;
      }
      this.umpireRig.setState('UMPIRE_OUT', { force: true });
      this.bowlerRig.setState(pickRandomCelebration(), { force: true });
      this.strikerRig.setState('BATTER_DISAPPOINTED', { force: true });
      if (fieldEv.fielder) this.cameraRig.setCatchView(fieldEv.fielder.pos);
      audioEngine.playCrowdCheer(1.0);
      if (this.currentDelivery?.isNoBall) {
        this.finalizeBall({ type: 'NB', runs: 0, shotName: this.currentShot?.shotName });
      } else {
        this.finalizeBall({
          type: 'WICKET',
          dismissal: 'CAUGHT',
          shotName: this.currentShot?.shotName,
        }, true);
      }
      return;
    }

    if (fieldEv?.type === 'COLLECTED') {
      this.toggleRunButtons(false);
      if (isPvPBowler) {
        this.physics.active = false;
        this.running.isRunning = false;
        this.phase = 'WAIT_RESULT';
        this.setPrompt('Syncing ball outcome...');
        return;
      }
      const targetEndZ = this.physics.pos.z > 0 ? STRIKER_STUMPS_Z : -STRIKER_STUMPS_Z;
      this.fielding.startThrowToStumps(fieldEv.pos, targetEndZ, 24, () => {
        const ro = this.running.checkRunOut(targetEndZ);
        if (ro.isRunOut) {
          const s = matchState.inn[matchState.innings];
          this.stumpsBall.knockStumps(targetEndZ > 0 ? 'striker' : 'bowler', targetEndZ > 0 ? 1 : -1);
          this.umpireRig.setState('UMPIRE_OUT', { force: true });
          this.fielding.celebrateTeam();
          this.strikerRig.setState('RUN_OUT_REACT', { force: true });
          this.cameraRig.setWicketCelebration(targetEndZ);
          audioEngine.playStumpHit();
          audioEngine.playCrowdCheer(0.95);
          this.finalizeBall({
            type: 'WICKET',
            dismissal: 'RUNOUT',
            whoOut: ro.who === 'STRIKER' ? s.striker : s.nonStriker,
            runs: this.running.runsCompleted,
          }, true);
        } else {
          const runs = this.running.runsCompleted;
          if (this.currentDelivery?.isNoBall) {
            this.finalizeBall({ type: 'NB', runs, shotName: this.currentShot?.shotName });
          } else {
            this.finalizeBall({
              type: 'RUN',
              runs,
              shotName: this.currentShot?.shotName,
              timing: this.currentShot?.timingLabel,
            });
          }
        }
      });
    }
  }

  finalizeBall(outcome, triggerReplay = false) {
    if (this.phase === 'POST_BALL' || this.phase === 'REPLAY' || this.phase === 'IDLE') return;

    if (matchState.playMode === '3d_pvp' && isUserBatting()) {
      multiplayerSync.publishBallResult({ outcome });
    }

    const res = recordBallOutcome(outcome);
    if (res?.inningsStatus === 'MATCH_END') {
      this.phase = 'POST_BALL';
      this.toggleRunButtons(false);
      return;
    }

    this.toggleRunButtons(false);

    if (triggerReplay && this.cameraRig.startSlowMoReplay()) {
      this.phase = 'REPLAY';
      this.toggleReplayBadge(true);
      this.strikerRig.setTimeScale(0.36);
      return;
    }

    this.phase = 'POST_BALL';
    this.scheduleNextBall();
  }

  scheduleNextBall() {
    clearTimeout(this.postTimer);
    this.postTimer = setTimeout(() => {
      if (!matchState.matchOver) {
        this.prepareNextBall();
      }
    }, 1350);
  }

  // ===================== FIELD RADAR & METERS =====================
  drawFieldRadar() {
    const canvas = document.getElementById('hud-radar');
    if (!canvas || !this.fielding) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = (w * 0.44) / BOUNDARY_RADIUS;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(14, 34, 22, 0.86)';
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.47, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, 27.4 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#c8a97e';
    ctx.fillRect(cx - 2, cy - 11 * scale, 4, 22 * scale);

    const toRadar = (x, z) => ({
      rx: cx - x * scale,
      ry: cy - z * scale,
    });

    ctx.fillStyle = '#ffffff';
    this.fielding.fielders.forEach((f) => {
      const { rx, ry } = toRadar(f.pos.x, f.pos.z);
      ctx.beginPath();
      ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
      ctx.fill();
    });

    const kPos = toRadar(this.fielding.keeper.group.position.x, this.fielding.keeper.group.position.z);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(kPos.rx, kPos.ry, 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (this.physics.active || this.phase === 'FLIGHT' || this.phase === 'IN_PLAY') {
      const bPos = toRadar(this.physics.pos.x, this.physics.pos.z);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(bPos.rx, bPos.ry, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  updateTimingNeedle(ratio) {
    const needle = document.getElementById('hud-timing-needle');
    if (needle) needle.style.left = `${Math.round(ratio * 100)}%`;
  }

  updateLoftMeterUI() {
    const pct = this.batting.getLoftMeterPercent();
    const fill = document.getElementById('hud-loft-fill');
    const txt = document.getElementById('hud-loft-pct');
    if (fill) fill.style.width = `${pct}%`;
    if (txt) txt.textContent = `Loft meter ${pct}%`;
  }

  toggleReplayBadge(show) {
    const el = document.getElementById('hud-replay-badge');
    if (el) el.style.display = show ? 'inline-block' : 'none';
  }

  // ===================== KEYBOARD + TOUCH + HUD INPUT =====================
  handleKeyDown(e) {
    audioEngine.unlock();
    if (this.phase === 'IDLE') return;
    if (document.getElementById('page-match')?.classList.contains('active') !== true) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keysDown.add(e.code);

    if (!isUserBatting()) {
      if (this.phase === 'READY') {
        if (e.code === 'Space' || e.code === 'Enter') {
          document.getElementById('hud-bowl-btn')?.click();
        } else if (e.code.startsWith('Digit')) {
          const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
          const btns = document.querySelectorAll('#hud-delivery-list .hud-deliv-btn');
          if (btns[idx]) btns[idx].click();
        }
      }
      return;
    }

    if (e.code === 'KeyG') this.selectShotModeUI('GROUND');
    else if (e.code === 'KeyL' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.selectShotModeUI('LOFT');
    else if (e.code === 'KeyC') this.selectShotModeUI('CHARGE');
    else if (e.code === 'KeyV') this.selectShotModeUI('DEFEND');
    else if (e.code === 'KeyQ') this.stepBatter(0.2);
    else if (e.code === 'KeyE') this.stepBatter(-0.2);
    else if (e.code === 'KeyR') this.running.callRun();
    else if (e.code === 'KeyX') this.running.cancelRun();

    if (this.phase === 'FLIGHT' || this.phase === 'RUNUP') {
      let dx = 0;
      let dz = 0;
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') dz = -1;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') dz = 1;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') dx = 1;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') dx = -1;
      if (dx !== 0 || dz !== 0) {
        this.playDirectionalShot(dx, dz);
      }
    }
  }

  playDirectionalShot(dx, dz) {
    if ((this.phase !== 'FLIGHT' && this.phase !== 'RUNUP') || !isUserBatting()) return;
    const evalPos = this.phase === 'RUNUP' ? { x: 0, y: 0.7, z: 7.45 } : this.physics.pos;
    const shot = this.batting.triggerDirectionalShot(dx, dz, evalPos);
    if (shot) {
      this.strikerRig.setState(mapShotNameToClip(shot.shotName, shot.timing.label, false), { force: true });
      if (this.phase === 'FLIGHT') {
        this.showTimingBadge(shot.timing.label);
        this.updateTimingNeedle(shot.timing.ratio ?? 0.5);
      }
    }
  }

  stepBatter(dx) {
    if (this.phase === 'READY' || this.phase === 'RUNUP') {
      this.batting.stepSideways(dx);
      this.strikerRig.group.position.x = this.batting.creaseX;
    }
  }

  selectShotModeUI(mode) {
    this.batting.setShotMode(mode);
    document.querySelectorAll('.hud-shot-mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    if (mode === 'CHARGE' && (this.phase === 'READY' || this.phase === 'RUNUP')) {
      this.strikerRig.group.position.z = STRIKER_CREASE_Z - 1.1;
    } else if (this.strikerRig) {
      this.strikerRig.group.position.z = STRIKER_CREASE_Z;
    }
    this.updateLoftMeterUI();
  }

  bindCanvasEvents(canvas) {
    canvas.style.touchAction = 'none';

    canvas.onpointerdown = (e) => {
      audioEngine.unlock();
      if (this.phase === 'READY' && !isUserBatting()) {
        this.draggingMarker = true;
        this.moveMarkerFromPointer(e, canvas);
      } else if ((this.phase === 'READY' || this.phase === 'FLIGHT' || this.phase === 'RUNUP') && isUserBatting()) {
        this.batting.beginSwipe(e.clientX, e.clientY);
      }
    };

    canvas.onpointermove = (e) => {
      if (this.draggingMarker && this.phase === 'READY' && !isUserBatting()) {
        this.moveMarkerFromPointer(e, canvas);
      }
    };

    canvas.onpointercancel = () => {
      this.draggingMarker = false;
      this.batting.swipeActive = false;
    };

    canvas.onpointerup = (e) => {
      this.draggingMarker = false;
      if ((this.phase === 'FLIGHT' || this.phase === 'RUNUP') && isUserBatting()) {
        const evalPos = this.phase === 'RUNUP' ? { x: 0, y: 0.7, z: 7.45 } : this.physics.pos;
        const shot = this.batting.endSwipe(e.clientX, e.clientY, evalPos);
        if (shot) {
          this.strikerRig.setState(mapShotNameToClip(shot.shotName, shot.timing.label, false), { force: true });
          if (this.phase === 'FLIGHT') {
            this.showTimingBadge(shot.timing.label);
            this.updateTimingNeedle(shot.timing.ratio ?? 0.5);
          }
        }
      } else {
        this.batting.swipeActive = false;
      }
    };
  }

  moveMarkerFromPointer(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.engine.camera);
    const hitPoint = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.pitchPlane, hitPoint)) {
      this.bowling.setTarget(hitPoint.x, hitPoint.z);
      this.stumpsBall.setMarker(this.bowling.targetX, this.bowling.targetZ, true, 0xfacc15);
    }
  }

  attachInstantTap(el, handler) {
    if (!el) return;
    let lastFire = 0;
    const fire = (e) => {
      const now = performance.now();
      if (now - lastFire < 140) return;
      lastFire = now;
      handler(e);
    };
    el.onpointerdown = (e) => {
      if (e.button && e.button !== 0) return;
      e.preventDefault();
      fire(e);
    };
    el.onclick = (e) => fire(e);
  }

  bindHudControls() {
    const bowlBtn = document.getElementById('hud-bowl-btn');
    this.attachInstantTap(bowlBtn, () => {
      audioEngine.unlock();
      if (this.phase !== 'READY' || isUserBatting()) return;
      const s = matchState.inn[matchState.innings];
      const bowlerInfo = this.getPlayerObj(s.bowlTeamKey, s.bowler);
      const deliv = this.bowling.lockDelivery(bowlerInfo.bowl || 80);
      const fieldSel = document.getElementById('hud-field-sel');
      deliv.fieldPreset = fieldSel?.value || 'BALANCED';
      this.fielding.setPreset(deliv.fieldPreset);
      if (matchState.playMode === '3d_pvp') multiplayerSync.publishDelivery(deliv);
      this.launchSequence(deliv);
    });

    document.querySelectorAll('.hud-shot-mode-btn').forEach((btn) => {
      this.attachInstantTap(btn, () => this.selectShotModeUI(btn.dataset.mode));
    });

    document.querySelectorAll('.hud-dpad-btn').forEach((btn) => {
      this.attachInstantTap(btn, () => {
        audioEngine.unlock();
        const dx = parseFloat(btn.dataset.dx || '0');
        const dz = parseFloat(btn.dataset.dz || '0');
        if (isUserBatting()) {
          this.playDirectionalShot(dx, dz);
        } else if (this.phase === 'READY') {
          this.bowling.moveTarget(dx * 0.22, dz * 0.75);
          this.stumpsBall.setMarker(this.bowling.targetX, this.bowling.targetZ, true, 0xfacc15);
        }
      });
    });

    const stepLeft = document.getElementById('hud-step-left');
    const stepRight = document.getElementById('hud-step-right');
    this.attachInstantTap(stepLeft, () => this.stepBatter(0.18));
    this.attachInstantTap(stepRight, () => this.stepBatter(-0.18));

    const camBtn = document.getElementById('hud-cam-btn');
    if (camBtn) {
      camBtn.onclick = () => {
        this.camViewMode = this.camViewMode === 'BROADCAST' ? 'BATTING_CLOSE' : 'BROADCAST';
        camBtn.textContent = this.camViewMode === 'BROADCAST' ? '🎥 BROADCAST' : '🎥 BAT CAM';
        if (this.phase === 'READY' && isUserBatting()) {
          if (this.camViewMode === 'BATTING_CLOSE') this.cameraRig.setBattingCloseView();
          else this.cameraRig.setBroadcastBowlerEnd();
        }
      };
    }

    const sfxBtn = document.getElementById('hud-sfx-btn');
    if (sfxBtn) {
      sfxBtn.textContent = audioEngine.muted ? '🔕 SFX' : '🔔 SFX';
      sfxBtn.onclick = () => {
        audioEngine.unlock();
        const muted = audioEngine.toggleMute();
        sfxBtn.textContent = muted ? '🔕 SFX' : '🔔 SFX';
      };
    }

    const fsBtn = document.getElementById('hud-fullscreen-btn');
    if (fsBtn) {
      fsBtn.onclick = () => {
        const wrap = document.getElementById('arena-3d-wrap');
        if (!wrap) return;
        wrap.classList.toggle('is-fullscreen');
        fsBtn.textContent = wrap.classList.contains('is-fullscreen') ? '✕' : '⛶';
        setTimeout(() => this.engine?.resize(), 50);
      };
    }

    const runBtn = document.getElementById('hud-run-btn');
    const cancelBtn = document.getElementById('hud-cancel-run-btn');
    this.attachInstantTap(runBtn, () => this.running.callRun());
    this.attachInstantTap(cancelBtn, () => this.running.cancelRun());

    const fieldSel = document.getElementById('hud-field-sel');
    if (fieldSel) fieldSel.onchange = () => this.fielding?.setPreset(fieldSel.value);
  }

  updateControlPanels(userBatting, bowlType) {
    const batPanel = document.getElementById('hud-bat-controls');
    const bowlPanel = document.getElementById('hud-bowl-controls');
    if (batPanel) batPanel.style.display = userBatting ? 'flex' : 'none';
    if (bowlPanel) bowlPanel.style.display = userBatting ? 'none' : 'flex';

    if (!userBatting) {
      const deliveries = this.bowling.getDeliveriesForBowler(bowlType);
      const list = document.getElementById('hud-delivery-list');
      if (list) {
        list.innerHTML = '';
        deliveries.forEach((d, idx) => {
          const btn = document.createElement('button');
          btn.className = 'hud-deliv-btn' + (idx === 0 ? ' active' : '');
          btn.textContent = `${idx + 1}. ${d.name}`;
          btn.onclick = () => {
            list.querySelectorAll('.hud-deliv-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            this.bowling.setDelivery(d);
            this.stumpsBall.setMarker(this.bowling.targetX, this.bowling.targetZ, true, 0xfacc15);
          };
          list.appendChild(btn);
        });
        this.bowling.setDelivery(deliveries[0]);
      }
    }
  }

  toggleRunButtons(show) {
    const el = document.getElementById('hud-run-controls');
    if (el) el.style.display = show ? 'flex' : 'none';
  }

  setPrompt(text) {
    const el = document.getElementById('hud-prompt');
    if (el) el.textContent = text;
  }

  showTimingBadge(label) {
    const el = document.getElementById('hud-timing-badge');
    if (!el || !label) return;
    el.textContent = label;
    el.className = `hud-timing-badge show timing-${label.toLowerCase()}`;
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 900);
  }
}

export const game3d = new CricketGame3D();
window.game3d = game3d;
