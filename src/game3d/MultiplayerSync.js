import { db, doc, setDoc, getDoc, updateDoc, onSnapshot, serverTimestamp } from '../modules/firebase.js';
import { matchState } from '../state/matchState.js';
import { TEAMS, STADIUMS } from '../data/teams.js';

export class MultiplayerSync {
  constructor() {
    this.unsub = null;
    this.pollTimer = null;
    this.eventSource = null;
    this.seenNtfyIds = new Set();
    this.lastNtfyId = null;
    this.guestJoinedNotified = false;
    this.transport = 'firestore'; // 'firestore' | 'relay' | 'ntfy'
    this.lastSeqHandled = 0;
    this.lastResultSeqHandled = 0;
    this.onDeliveryReceived = null;
    this.onResultReceived = null;
    this.onGuestJoined = null;
  }

  isListening() {
    return Boolean(this.unsub || this.pollTimer || this.eventSource);
  }

  generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  isLocalHostEnv() {
    if (typeof window === 'undefined' || !window.location) return false;
    const h = window.location.hostname;
    return (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h.startsWith('192.168.') ||
      h.startsWith('10.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    );
  }

  async relayFetch(path, options = {}) {
    if (!this.isLocalHostEnv()) {
      throw new Error('Local relay unavailable on static host');
    }
    const res = await fetch(path, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      const errBody = contentType.includes('application/json') ? await res.json().catch(() => ({})) : {};
      throw new Error(errBody.error || `Relay HTTP ${res.status}`);
    }
    return res.json();
  }

  ntfyTopic(code) {
    return `cricketpro3d_room_${code}`;
  }

  async ntfyPublish(code, msgObj) {
    const res = await fetch(`https://ntfy.sh/${this.ntfyTopic(code)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(msgObj),
    });
    if (!res.ok) {
      throw new Error(`Internet relay HTTP ${res.status}`);
    }
    return res.json().catch(() => ({}));
  }

  async ntfyPoll(code, since = 'all') {
    const url = `https://ntfy.sh/${this.ntfyTopic(code)}/json?poll=1&since=${encodeURIComponent(since)}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Internet relay poll HTTP ${res.status}`);
    }
    const text = await res.text();
    const out = [];
    for (const line of text.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const env = JSON.parse(trimmed);
        if (env.event === 'message' && env.message) {
          out.push({ id: env.id, time: env.time, msg: JSON.parse(env.message) });
        }
      } catch {
        // ignore malformed or keepalive lines
      }
    }
    return out;
  }

  async createRoom() {
    if (!matchState.selTeamA || !matchState.selTeamB) {
      throw new Error('Select Team A and Team B first');
    }
    const code = this.generateRoomCode();
    const hostName = (typeof window !== 'undefined' && window.currentUser?.displayName) || 'Player 1';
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

    // 1) Try Firestore; 2) Local Wi-Fi Vite relay; 3) Public HTTPS ntfy pub-sub (works on GitHub Pages & APK)
    let createdVia = 'firestore';
    try {
      if (!db || this.firestoreRoomsDenied) throw new Error('Firestore unavailable');
      await setDoc(doc(db, 'rooms', code), {
        ...roomPayload,
        createdAt: serverTimestamp(),
      });
    } catch (fsErr) {
      if (fsErr?.code === 'permission-denied') this.firestoreRoomsDenied = true;
      console.warn('Firestore rooms unavailable, trying relay:', fsErr?.code || fsErr?.message);
      try {
        await this.relayFetch('/api/rooms', {
          method: 'POST',
          body: JSON.stringify(roomPayload),
        });
        createdVia = 'relay';
      } catch {
        try {
          const pub = await this.ntfyPublish(code, { action: 'CREATE', ...roomPayload });
          this.lastNtfyId = pub?.id || null;
          if (pub?.id) this.seenNtfyIds.add(pub.id);
          createdVia = 'ntfy';
        } catch (ntfyErr) {
          throw new Error(ntfyErr?.message || 'Could not create online room');
        }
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
    const guestName = (typeof window !== 'undefined' && window.currentUser?.displayName) || 'Player 2';

    let data = null;
    let joinedVia = 'firestore';
    try {
      if (!db || this.firestoreRoomsDenied) throw new Error('Firestore unavailable');
      const roomRef = doc(db, 'rooms', code);
      const snap = await getDoc(roomRef);
      if (!snap.exists()) throw new Error('Room not found');
      data = snap.data();
      await updateDoc(roomRef, { guestName, status: 'READY' });
    } catch (fsErr) {
      if (fsErr?.code === 'permission-denied') this.firestoreRoomsDenied = true;
      console.warn('Firestore join unavailable, trying relay:', fsErr?.code || fsErr?.message);
      try {
        data = await this.relayFetch(`/api/rooms/${code}/join`, {
          method: 'POST',
          body: JSON.stringify({ guestName }),
        });
        joinedVia = 'relay';
      } catch {
        let events = [];
        let createEvt = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          events = await this.ntfyPoll(code, 'all');
          createEvt = events.find((e) => e.msg?.action === 'CREATE');
          if (createEvt) break;
          await new Promise((r) => setTimeout(r, 450));
        }
        if (!createEvt) {
          throw new Error('Room not found');
        }
        data = createEvt.msg;
        for (const e of events) {
          this.seenNtfyIds.add(e.id);
          this.lastNtfyId = e.id;
        }
        const joinPub = await this.ntfyPublish(code, {
          action: 'JOIN',
          code,
          guestName,
          status: 'READY',
        });
        if (joinPub?.id) {
          this.seenNtfyIds.add(joinPub.id);
          this.lastNtfyId = joinPub.id;
        }
        joinedVia = 'ntfy';
      }
    }

    this.transport = joinedVia;
    matchState.playMode = '3d_pvp';
    matchState.selTeamA = data.teamA;
    matchState.selTeamB = data.teamB;
    matchState.totalOvers = data.totalOvers || 5;
    if (data.stadiumName) {
      const matchedStadium = STADIUMS.find((s) => s.name === data.stadiumName);
      if (matchedStadium) matchState.selStadium = matchedStadium;
    }
    matchState.selectedA = (TEAMS[data.teamA]?.players || []).slice(0, 11).map((_, i) => i);
    matchState.selectedB = (TEAMS[data.teamB]?.players || []).slice(0, 11).map((_, i) => i);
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
    if (!this.guestJoinedNotified && data.status === 'READY' && matchState.pvp.role === 'host' && data.guestName) {
      this.guestJoinedNotified = true;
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

  handleNtfyMessage(id, msg) {
    if (!id || this.seenNtfyIds.has(id) || !msg) return;
    this.seenNtfyIds.add(id);
    this.lastNtfyId = id;

    if (msg.action === 'JOIN') {
      this.handleRoomSnapshot({ status: 'READY', guestName: msg.guestName });
    } else if (msg.action === 'DELIVERY') {
      this.handleRoomSnapshot({ seq: msg.seq, pendingDelivery: msg.pendingDelivery });
    } else if (msg.action === 'RESULT') {
      this.handleRoomSnapshot({ resultSeq: msg.resultSeq, lastResult: msg.lastResult });
    }
  }

  listenRoom(code) {
    const keepSeen = this.seenNtfyIds;
    const keepLastId = this.lastNtfyId;
    this.stop();
    this.seenNtfyIds = keepSeen;
    this.lastNtfyId = keepLastId;

    if (this.transport === 'ntfy') {
      const since = this.lastNtfyId || 'all';
      if (typeof EventSource !== 'undefined') {
        const es = new EventSource(
          `https://ntfy.sh/${this.ntfyTopic(code)}/sse?since=${encodeURIComponent(since)}`
        );
        es.onmessage = (ev) => {
          try {
            const env = JSON.parse(ev.data);
            if (env.event === 'message' && env.message) {
              this.handleNtfyMessage(env.id, JSON.parse(env.message));
            }
          } catch {
            // ignore keepalive
          }
        };
        this.eventSource = es;
      }

      const pollMs = typeof EventSource !== 'undefined' ? 800 : 350;
      this.pollTimer = setInterval(async () => {
        try {
          const items = await this.ntfyPoll(code, this.lastNtfyId || 'all');
          for (const item of items) {
            this.handleNtfyMessage(item.id, item.msg);
          }
        } catch {
          // ignore transient poll errors
        }
      }, pollMs);
      return;
    }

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

    if (this.transport === 'ntfy') {
      const res = await this.ntfyPublish(matchState.pvp.roomCode, { action: 'DELIVERY', ...payload });
      if (res?.id) {
        this.seenNtfyIds.add(res.id);
      }
    } else if (this.transport === 'relay') {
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

    if (this.transport === 'ntfy') {
      const res = await this.ntfyPublish(matchState.pvp.roomCode, { action: 'RESULT', ...payload });
      if (res?.id) {
        this.seenNtfyIds.add(res.id);
      }
    } else if (this.transport === 'relay') {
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
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.seenNtfyIds = new Set();
    this.lastNtfyId = null;
    this.guestJoinedNotified = false;
    this.lastSeqHandled = 0;
    this.lastResultSeqHandled = 0;
  }
}

export const multiplayerSync = new MultiplayerSync();
window.multiplayerSync = multiplayerSync;
