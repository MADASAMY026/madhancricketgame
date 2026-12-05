import { STADIUMS } from '../data/teams.js';

export function createEmptyInnings() {
  return {
    batting: [],
    bowling: [],
    playerRoles: {},
    runs: 0,
    wickets: 0,
    balls: 0,
    batStats: {},
    bowlStats: {},
    allBalls: [],
    striker: null,
    nonStriker: null,
    bowler: null,
    bowlerHistory: {},
    partnership: { runs: 0, balls: 0 },
    batTeamKey: null,
    bowlTeamKey: null,
  };
}

export const matchState = {
  selTeamA: null,
  selTeamB: null,
  selStadium: STADIUMS[0],
  selectedA: [],
  selectedB: [],
  innings: 1,
  viewInnings: 1,
  totalOvers: 5,
  tossWinner: null,
  batChoice: null,
  matchOver: false,
  inSuperOver: false,
  superOverCount: 0,
  soInn: {},
  soInnings: 1,
  soRound: 0,
  inn: [null, createEmptyInnings(), createEmptyInnings()],

  // 3D & Multiplayer mode state
  playMode: '3d_ai', // '3d_ai' | '3d_pvp' | 'manual'
  aiDifficulty: 'medium', // 'easy' | 'medium' | 'hard'
  userTeamKey: null, // which team the human player controls in 3D vs AI (defaults to selTeamA)
  freeHit: false,
  qualityPreset: localStorage.getItem('cricketQuality') || 'medium', // 'low' | 'medium' | 'high'
  pvp: {
    roomCode: null,
    role: null, // 'host' | 'guest'
    opponentName: 'Opponent',
    connected: false,
  },
};

export function $cl(id, ...ops) {
  const el = document.getElementById(id);
  if (!el) return null;
  ops.forEach(([m, ...a]) => el.classList[m](...a));
  return el;
}

export function isUserBatting() {
  const cur = matchState.inn[matchState.innings];
  if (!cur) return true;
  if (matchState.playMode === '3d_ai') {
    const humanKey = matchState.userTeamKey || matchState.selTeamA;
    return cur.batTeamKey === humanKey;
  }
  if (matchState.playMode === '3d_pvp') {
    const myTeamKey = matchState.pvp.role === 'host' ? matchState.selTeamA : matchState.selTeamB;
    return cur.batTeamKey === myTeamKey;
  }
  return true;
}

window.matchState = matchState;
window.$cl = $cl;
