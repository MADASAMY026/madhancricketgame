import { db, doc, setDoc, getDoc, updateDoc, onSnapshot, serverTimestamp } from '../modules/firebase.js';
import { matchState } from '../state/matchState.js';
import { TEAMS } from '../data/teams.js';

export class MultiplayerSync {
  constructor() {
    this.unsub = null;
    this.pollTimer = null;
    this.transport = 'firestore'; // 'firestore' | 'relay'
    this.lastSeqHandled = 0;
    this.lastResultSeqHandled = 0;
    this.onDeliveryReceived = null;
    this.onResultReceived = null;
    this.onGuestJoined = null;
  }

  generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  async relayFetch(path, options = {}) {
    const res = await fetch(path, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.error || `Relay HTTP ${res.status}`);
    }
    return res.json();
  }

  async createRoom() {
    if (!matchState.selTeamA || !matchState.selTeamB) {
      throw new Error('Select Team A and Team B first');
    }
    const code = this.generateRoomCode();
    const hostName = window.currentUser?.displayName || 'Player 1';
    const roomPayload = {
      code,
      hostName,
      guestName: null,
      status: 'WAITING',
      teamA: matchState.selTeamA,
      teamB: matchState.selTeamB,
      totalOvers: matchState.totalOvers || 5,
      stadiumName: matchState.selStadium?.name || 'Wankhede',
      seq: 0,
      pendingDelivery: null,
      resultSeq: 0,
      lastResult: null,
    };

    // Try Firestore first; fall back to local Wi-Fi server relay if Firestore rules block `rooms`
    let createdVia = 'firestore';
    try {
      if (!db) throw new Error('Firestore unavailable');
      await setDoc(doc(db, 'rooms', code), {
        ...roomPayload,
        createdAt: serverTimestamp(),
      });
    } catch (fsErr) {
      console.warn('Firestore rooms unavailable, using Wi-Fi relay:', fsErr?.code || fsErr?.message);
      try {
        await this.relayFetch('/api/rooms', {
          method: 'POST',
          body: JSON.stringify(roomPayload),
        });
        createdVia = 'relay';
      } catch {
        throw new Error(
          fsErr?.code === 'permission-denied'
            ? 'Firestore rooms permission denied & local relay unavailable.'
            : fsErr?.message || 'Could not create room'
        );
      }
    }

    this.transport = createdVia;
    matchState.pvp.roomCode = code;
    matchState.pvp.role = 'host';
    matchState.pvp.connected = true;
    this.listenRoom(code);
    return code;
  }

  async joinRoom(codeRaw) {
    const code = (codeRaw || '').trim().toUpperCase();
    if (!code) throw new Error('Enter room code');
    const guestName = window.currentUser?.displayName || 'Player 2';

    let data = null;
    let joinedVia = 'firestore';
    try {
      if (!db) throw new Error('Firestore unavailable');
      const roomRef = doc(db, 'rooms', code);
      const snap = await getDoc(roomRef);
      if (!snap.exists()) throw new Error('Room not found');
      data = snap.data();
      await updateDoc(roomRef, { guestName, status: 'READY' });
    } catch (fsErr) {
      console.warn('Firestore join fallback to Wi-Fi relay:', fsErr?.code || fsErr?.message);
      data = await this.relayFetch(`/api/rooms/${code}/join`, {
        method: 'POST',
        body: JSON.stringify({ guestName }),
      });
      joinedVia = 'relay';
    }

    this.transport = joinedVia;
    matchState.playMode = '3d_pvp';
    matchState.selTeamA = data.teamA;
    matchState.selTeamB = data.teamB;
    matchState.totalOvers = data.totalOvers || 5;
    matchState.selectedA = TEAMS[data.teamA].players.slice(0, 11).map((_, i) => i);
    matchState.selectedB = TEAMS[data.teamB].players.slice(0, 11).map((_, i) => i);
    matchState.tossWinner = data.teamA;
    matchState.batChoice = 'bat';
    matchState.pvp.roomCode = code;
    matchState.pvp.role = 'guest';
    matchState.pvp.opponentName = data.hostName || 'Host';
    matchState.pvp.connected = true;

    this.listenRoom(code);
    return data;
  }

  handleRoomSnapshot(data) {
    if (!data) return;
    if (data.status === 'READY' && matchState.pvp.role === 'host' && data.guestName) {
      matchState.pvp.opponentName = data.guestName;
      this.onGuestJoined && this.onGuestJoined(data);
    }

    if (data.seq > this.lastSeqHandled && data.pendingDelivery) {
      this.lastSeqHandled = data.seq;
      if (data.pendingDelivery.senderRole !== matchState.pvp.role) {
        this.onDeliveryReceived && this.onDeliveryReceived(data.pendingDelivery);
      }
    }

    if (data.resultSeq > this.lastResultSeqHandled && data.lastResult) {
      this.lastResultSeqHandled = data.resultSeq;
      if (data.lastResult.senderRole !== matchState.pvp.role) {
        this.onResultReceived && this.onResultReceived(data.lastResult);
      }
    }
  }

  listenRoom(code) {
    this.stop();
    if (this.transport === 'relay') {
      this.pollTimer = setInterval(async () => {
        try {
          const data = await this.relayFetch(`/api/rooms/${code}`);
          this.handleRoomSnapshot(data);
        } catch {
          // ignore transient poll errors
        }
      }, 300);
      return;
    }

    const roomRef = doc(db, 'rooms', code);
    this.unsub = onSnapshot(roomRef, (snap) => {
      if (!snap.exists()) return;
      this.handleRoomSnapshot(snap.data());
    });
  }

  async publishDelivery(deliveryParams) {
    if (!matchState.pvp.roomCode) return;
    const nextSeq = this.lastSeqHandled + 1;
    this.lastSeqHandled = nextSeq;
    const payload = {
      seq: nextSeq,
      pendingDelivery: {
        ...deliveryParams,
        senderRole: matchState.pvp.role,
        ts: Date.now(),
      },
    };

    if (this.transport === 'relay') {
      await this.relayFetch(`/api/rooms/${matchState.pvp.roomCode}/update`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } else {
      await updateDoc(doc(db, 'rooms', matchState.pvp.roomCode), payload);
    }
  }

  async publishBallResult(resultPayload) {
    if (!matchState.pvp.roomCode) return;
    const nextRes = this.lastResultSeqHandled + 1;
    this.lastResultSeqHandled = nextRes;
    const payload = {
      resultSeq: nextRes,
      lastResult: {
        ...resultPayload,
        senderRole: matchState.pvp.role,
        ts: Date.now(),
      },
    };

    if (this.transport === 'relay') {
      await this.relayFetch(`/api/rooms/${matchState.pvp.roomCode}/update`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } else {
      await updateDoc(doc(db, 'rooms', matchState.pvp.roomCode), payload);
    }
  }

  stop() {
    if (this.unsub) {
      this.unsub();
      this.unsub = null;
    }
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.lastSeqHandled = 0;
    this.lastResultSeqHandled = 0;
  }
}

export const multiplayerSync = new MultiplayerSync();
window.multiplayerSync = multiplayerSync;
