import { TEAMS, TEAM_LOGOS, TEAM_COLORS, STADIUMS, STADIUM_IMAGES } from '../data/teams.js';
import { matchState, $cl, createEmptyInnings } from '../state/matchState.js';
import { renderAll, populateSelects } from './stats.js';
import { recordBallOutcome } from './scoring.js';

export function buildTeamGrids() {
  ['A', 'B'].forEach((side) => {
    const grid = document.getElementById(`teams${side}-grid`);
    if (!grid) return;
    grid.innerHTML = '';
    Object.entries(TEAMS).forEach(([key, t]) => {
      const d = document.createElement('div');
      d.className = 'team-select-card';
      d.id = `tcard-${side}-${key}`;
      const tc = TEAM_COLORS[key] || { top: t.color, bottom: '#0a0a14' };
      d.style.background = tc.top;
      d.style.borderColor = tc.top + '66';
      const logoImg = TEAM_LOGOS[key];

      const editIcon = document.createElement('button');
      editIcon.className = 'team-edit-btn';
      editIcon.innerHTML = '✏️';
      editIcon.onclick = (e) => {
        e.stopPropagation();
        openTeamModal(key);
      };

      if (logoImg) {
        d.innerHTML = `
          <div class="tsc-top" style="background-image:url('${logoImg}');"></div>
          <div class="tsc-bottom"><div class="team-short">${t.short}</div></div>`;
      } else {
        d.innerHTML = `
          <div class="tsc-top" style="background:${tc.top};display:flex;align-items:center;justify-content:center;font-size:48px;">${t.logo}</div>
          <div class="tsc-bottom"><div class="team-short">${t.short}</div></div>`;
      }

      d.appendChild(editIcon);
      d.onclick = () => selectTeam(side, key, t);
      grid.appendChild(d);
    });
  });
}

export function selectTeam(side, key, t) {
  if (side === 'A' && key === matchState.selTeamB) return;
  if (side === 'B' && key === matchState.selTeamA) return;
  if (side === 'A') {
    matchState.selTeamA = key;
    matchState.userTeamKey = key;
    document.querySelectorAll('[id^="tcard-A-"]').forEach((c) => c.classList.remove('picked'));
    const card = document.getElementById(`tcard-A-${key}`);
    if (card) {
      card.classList.add('picked');
      card.style.borderColor = t.color;
    }
    document.getElementById('step1-next').disabled = false;
    setTimeout(() => goStep2(), 250);
  } else {
    matchState.selTeamB = key;
    document.querySelectorAll('[id^="tcard-B-"]').forEach((c) => c.classList.remove('picked'));
    const card = document.getElementById(`tcard-B-${key}`);
    if (card) {
      card.classList.add('picked');
      card.style.borderColor = t.color;
    }
    document.getElementById('sum-b-name').textContent = t.short;
    document.getElementById('sum-b-badge').style.background = t.color;
    document.getElementById('sum-b-badge').innerHTML = TEAM_LOGOS[key]
      ? `<img src="${TEAM_LOGOS[key]}" style="width:28px;height:28px;object-fit:contain;border-radius:4px;">`
      : t.short.slice(0, 3);
    document.getElementById('step2-next').disabled = false;
    setTimeout(() => goStep3(), 250);
  }
}

export function goStep2() {
  if (!matchState.selTeamA) return;
  setStep(2);
  document.querySelectorAll('[id^="tcard-B-"]').forEach((c) => c.classList.remove('disabled-team'));
  document.getElementById(`tcard-B-${matchState.selTeamA}`)?.classList.add('disabled-team');
  const ta = TEAMS[matchState.selTeamA];
  document.getElementById('sum-a-name').textContent = ta.short;
  document.getElementById('sum-a-badge').style.background = ta.color;
  document.getElementById('sum-a-badge').innerHTML = TEAM_LOGOS[matchState.selTeamA]
    ? `<img src="${TEAM_LOGOS[matchState.selTeamA]}" style="width:28px;height:28px;object-fit:contain;border-radius:4px;">`
    : ta.short.slice(0, 3);
  document.getElementById('sum-b-name').textContent = '—';
  document.getElementById('sel-summary-bar').style.display = 'flex';
}

export function goStep3() {
  if (!matchState.selTeamB) return;
  setStep(3);
}

export function setStep(n) {
  [1, 2, 3].forEach((i) => {
    $cl(`step${i}`, ['toggle', 'active', i === n]);
    const dot = document.getElementById(`sdot${i}`);
    const lbl = document.getElementById(`slbl${i}`);
    if (dot) dot.classList.remove('active', 'done');
    if (lbl) lbl.classList.remove('active', 'done');
    if (i < n) {
      if (dot) {
        dot.classList.add('done');
        dot.textContent = '✓';
      }
      if (lbl) lbl.classList.add('done');
    } else if (i === n) {
      if (dot) {
        dot.classList.add('active');
        dot.textContent = String(i);
      }
      if (lbl) lbl.classList.add('active');
    } else if (dot) {
      dot.textContent = String(i);
    }
  });
  $cl('sline1', ['toggle', 'done', n > 1]);
  $cl('sline2', ['toggle', 'done', n > 2]);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function buildStadiumGrid() {
  const grid = document.getElementById('stadium-grid');
  if (!grid) return;
  grid.innerHTML = '';
  STADIUMS.forEach((s, i) => {
    const d = document.createElement('div');
    const sImg = STADIUM_IMAGES[s.name];
    if (sImg) {
      d.className = 'stadium-card' + (i === 0 ? ' picked' : '');
      d.innerHTML = `<img class="stadium-img" src="${sImg}" alt="${s.name}"><div class="stadium-info"><div class="stadium-name">${s.name}</div><div class="stadium-city">${s.city}</div></div>`;
    } else {
      d.className = 'stadium-card-plain' + (i === 0 ? ' picked' : '');
      d.innerHTML = `<div style="font-size:24px;margin-bottom:4px">${s.emoji}</div><div class="stadium-name" style="color:var(--text)">${s.name}</div><div class="stadium-city">${s.city}</div>`;
    }
    d.onclick = () => {
      document.querySelectorAll('.stadium-card,.stadium-card-plain').forEach((c) => c.classList.remove('picked'));
      d.classList.add('picked');
      matchState.selStadium = s;
    };
    grid.appendChild(d);
  });
}

export function selectPlayMode(mode, el) {
  matchState.playMode = mode;
  document.querySelectorAll('.mode-pill').forEach((b) => b.classList.remove('active'));
  if (el) el.classList.add('active');
  const diffRow = document.getElementById('ai-difficulty-row');
  if (diffRow) diffRow.style.display = mode === '3d_ai' ? 'flex' : 'none';
  const pvpBox = document.getElementById('pvp-lobby-box');
  if (pvpBox) pvpBox.style.display = mode === '3d_pvp' ? 'block' : 'none';
}

export function selectDifficulty(diff, el) {
  matchState.aiDifficulty = diff;
  document.querySelectorAll('.diff-pill').forEach((b) => b.classList.remove('active'));
  if (el) el.classList.add('active');
}

export function setQualityPreset(preset) {
  matchState.qualityPreset = preset;
  localStorage.setItem('cricketQuality', preset);
  window.game3d?.applyQuality?.(preset);
}

export function setControlDevice(mode) {
  localStorage.setItem('cricketControlMode', mode);
  const el = document.getElementById('hud-prompt');
  if (el) {
    el.textContent =
      mode === 'laptop'
        ? 'Laptop: WASD/Arrows to hit/aim • Space=Bowl/Straight • G/L/C/V=Shot Mode • R=Run'
        : 'Mobile: Swipe or tap D-Pad to hit • Tap GROUND/LOFT/CHARGE • Tap RUN!';
  }
}

export function openControlsModal() {
  document.getElementById('controls-modal')?.classList.remove('hidden');
}

export function closeControlsModal() {
  document.getElementById('controls-modal')?.classList.add('hidden');
}

export function goToPlayers() {
  if (!matchState.selTeamA || !matchState.selTeamB) return;
  matchState.totalOvers = parseInt(document.getElementById('total-overs').value, 10) || 5;
  matchState.selectedA = [];
  matchState.selectedB = [];
  buildPlayerPool('A');
  buildPlayerPool('B');
  const ta = TEAMS[matchState.selTeamA];
  const tb = TEAMS[matchState.selTeamB];
  document.getElementById('players-title').textContent = `${ta.short} vs ${tb.short}`;

  const logoA = TEAM_LOGOS[matchState.selTeamA]
    ? `<img src="${TEAM_LOGOS[matchState.selTeamA]}" style="width:20px;height:20px;object-fit:contain;border-radius:3px;vertical-align:middle;">`
    : `<span>${ta.logo}</span>`;
  const logoB = TEAM_LOGOS[matchState.selTeamB]
    ? `<img src="${TEAM_LOGOS[matchState.selTeamB]}" style="width:20px;height:20px;object-fit:contain;border-radius:3px;vertical-align:middle;">`
    : `<span>${tb.logo}</span>`;
  document.getElementById('ptab-a-name').innerHTML = `${logoA} ${ta.short}`;
  document.getElementById('ptab-b-name').innerHTML = `${logoB} ${tb.short}`;
  document.getElementById('ptab-a-count').textContent = '0/11';
  document.getElementById('ptab-b-count').textContent = '0/11';
  document.getElementById('ptab-A').style.setProperty('--tab-color', ta.color);
  document.getElementById('ptab-B').style.setProperty('--tab-color', tb.color);
  switchPlayerTab('A');
  showPage('page-players');
  updateNav('squad');
  checkPlayersNext();
}

export function autoPickBothXI() {
  if (!matchState.selTeamA || !matchState.selTeamB) return;
  matchState.selectedA = TEAMS[matchState.selTeamA].players.slice(0, 11).map((_, i) => i);
  matchState.selectedB = TEAMS[matchState.selTeamB].players.slice(0, 11).map((_, i) => i);
  ['A', 'B'].forEach((side) => {
    const key = side === 'A' ? matchState.selTeamA : matchState.selTeamB;
    const sel = side === 'A' ? matchState.selectedA : matchState.selectedB;
    TEAMS[key].players.forEach((_, i) => {
      const c = document.getElementById(`pc-${side}-${i}`);
      if (!c) return;
      c.classList.toggle('selected', sel.includes(i));
      c.classList.toggle('disabled', !sel.includes(i) && sel.length >= 11);
    });
    document.getElementById(side === 'A' ? 'ptab-a-count' : 'ptab-b-count').textContent = `${sel.length}/11`;
  });
  checkPlayersNext();
}

export function switchPlayerTab(side) {
  ['A', 'B'].forEach((s) => {
    document.getElementById(`ptab-${s}`).classList.toggle('active', s === side);
    document.getElementById(`tpanel-${s}`).classList.toggle('active', s === side);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function buildPlayerPool(side) {
  const key = side === 'A' ? matchState.selTeamA : matchState.selTeamB;
  const players = TEAMS[key].players;
  const pool = document.getElementById(`pool${side}`);
  pool.innerHTML = '';
  players.forEach((p, i) => {
    const d = document.createElement('div');
    d.className = 'player-card';
    d.id = `pc-${side}-${i}`;
    const tc = TEAMS[key].color;
    const roleColors = { BAT: '#3498db', BOWL: '#e74c3c', ALL: '#f39c12', 'WK-BAT': '#9b59b6' };
    const rc = roleColors[p.role] || '#888';
    const jerseyAvatar = `<svg width="42" height="42" viewBox="0 0 42 42" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="jg${side}${i}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style="stop-color:${tc};stop-opacity:1"/>
          <stop offset="100%" style="stop-color:${tc}99;stop-opacity:1"/>
        </linearGradient>
      </defs>
      <circle cx="21" cy="21" r="20" fill="url(#jg${side}${i})" stroke="${tc}" stroke-width="1.5"/>
      <text x="21" y="17" text-anchor="middle" font-family="Bebas Neue,sans-serif" font-size="8" fill="rgba(255,255,255,0.7)" letter-spacing="1">${p.role}</text>
      <text x="21" y="30" text-anchor="middle" font-family="Bebas Neue,sans-serif" font-size="16" font-weight="900" fill="#fff">${p.num}</text>
    </svg>`;
    d.innerHTML = `
      <div class="player-avatar" style="background:transparent;border-color:${tc}66;padding:0;overflow:hidden;">${jerseyAvatar}</div>
      <div class="player-info">
        <div class="p-name">${p.name}</div>
        <div class="p-role" style="color:${rc}">${p.role}${p.bowlType && p.bowlType !== 'NONE' ? ' • ' + p.bowlType : ''}</div>
      </div>
      <div class="p-check">✓</div>`;
    const editIcon = document.createElement('span');
    editIcon.className = 'p-edit';
    editIcon.innerHTML = '✏️';
    editIcon.onclick = (e) => {
      e.stopPropagation();
      openEditModal(side, i, key);
    };
    d.appendChild(editIcon);
    d.onclick = () => togglePlayer(side, i, key);
    pool.appendChild(d);
  });

  const addBtn = document.createElement('button');
  addBtn.className = 'add-player-btn';
  addBtn.innerHTML = '＋ ADD PLAYER';
  addBtn.onclick = () => openAddModal(side, key);
  pool.appendChild(addBtn);
}

function togglePlayer(side, idx, teamKey) {
  const sel = side === 'A' ? matchState.selectedA : matchState.selectedB;
  const card = document.getElementById(`pc-${side}-${idx}`);
  if (sel.includes(idx)) {
    sel.splice(sel.indexOf(idx), 1);
    card.classList.remove('selected');
  } else {
    if (sel.length >= 11) return;
    sel.push(idx);
    card.classList.add('selected');
  }
  const tabCountId = side === 'A' ? 'ptab-a-count' : 'ptab-b-count';
  document.getElementById(tabCountId).textContent = `${sel.length}/11`;
  if (side === 'A' && sel.length === 11) {
    setTimeout(() => switchPlayerTab('B'), 250);
  }
  TEAMS[teamKey].players.forEach((_, i) => {
    const c = document.getElementById(`pc-${side}-${i}`);
    if (!sel.includes(i) && sel.length >= 11) c.classList.add('disabled');
    else c.classList.remove('disabled');
  });
  checkPlayersNext();
}

function checkPlayersNext() {
  document.getElementById('players-next-btn').disabled = !(matchState.selectedA.length === 11 && matchState.selectedB.length === 11);
}

export function navClick(id) {
  if (id === 'home') {
    showPage('page-teams');
    updateNav('home');
  } else if (id === 'live') {
    showPage('page-live');
    updateNav('live');
  } else if (id === 'score') {
    showPage('page-match');
    updateNav('score');
    renderAll();
  } else if (id === 'squad') {
    showPage('page-players');
    updateNav('squad');
  } else if (id === 'points') {
    showPage('page-points');
    updateNav('points');
    window.pointsTable?.renderPointsTable?.();
  } else if (id === 'stats') {
    showPage('page-end');
    updateNav('stats');
  } else if (window.navClickExtra) {
    window.navClickExtra(id);
  }
}

export function updateNav(active) {
  document.querySelectorAll('.nav-item').forEach((el) => {
    el.classList.remove('active');
    const dot = el.querySelector('.nav-dot');
    if (dot) dot.style.display = 'none';
  });
  const el = document.getElementById(`nav-${active}`);
  if (el) {
    el.classList.add('active');
    const dot = el.querySelector('.nav-dot');
    if (dot) dot.style.display = 'block';
  }
}

export function showPage(id) {
  document.querySelectorAll('.page').forEach((p) => p.classList.remove('active'));
  const pg = document.getElementById(id);
  if (pg) pg.classList.add('active');
  const themeMap = {
    'page-teams': 'theme-teams',
    'page-players': 'theme-players',
    'page-toss': 'theme-toss',
    'page-match': 'theme-match',
    'page-end': 'theme-end',
    'page-points': 'theme-teams',
    'page-player-stats': 'theme-teams',
  };
  const isLight = document.body.classList.contains('light-mode');
  document.body.className = (themeMap[id] || 'theme-teams') + (isLight ? ' light-mode' : '');
}

export function playAgain() {
  window.game3d?.stop?.();
  matchState.selTeamA = null;
  matchState.selTeamB = null;
  matchState.selStadium = STADIUMS[0];
  matchState.selectedA = [];
  matchState.selectedB = [];
  matchState.innings = 1;
  matchState.viewInnings = 1;
  matchState.matchOver = false;
  matchState.freeHit = false;
  matchState.tossWinner = null;
  matchState.batChoice = null;
  matchState.inn[1] = createEmptyInnings();
  matchState.inn[2] = createEmptyInnings();
  matchState.superOverCount = 0;
  matchState.soInn = {};
  matchState.soInnings = 1;
  matchState.soRound = 0;
  matchState.inSuperOver = false;
  matchState.totalOvers = parseInt(document.getElementById('total-overs')?.value, 10) || 5;
  document.getElementById('super-over-history').style.display = 'none';
  document.getElementById('super-over-btn').style.display = 'none';
  document.getElementById('header-badge').textContent = 'SELECT';
  document.getElementById('sel-summary-bar').style.display = 'none';
  document.getElementById('step1-next').disabled = true;
  document.getElementById('step2-next').disabled = true;
  [1, 2, 3].forEach((i) => {
    const d = document.getElementById(`sdot${i}`);
    if (d) d.textContent = String(i);
  });
  setStep(1);
  buildTeamGrids();
  buildStadiumGrid();
  showPage('page-teams');
  updateNav('home');
}

// ===================== PLAYER / STADIUM / TEAM MODALS =====================
let _modalSide = null;
let _modalIdx = null;
let _modalTeamKey = null;
let _modalMode = 'edit';

function openEditModal(side, idx, teamKey) {
  _modalSide = side;
  _modalIdx = idx;
  _modalTeamKey = teamKey;
  _modalMode = 'edit';
  const p = TEAMS[teamKey].players[idx];
  document.getElementById('modal-title').textContent = 'EDIT PLAYER';
  document.getElementById('modal-name').value = p.name;
  document.getElementById('modal-num').value = p.num;
  document.getElementById('modal-role').value = p.role;
  document.getElementById('modal-delete-btn').classList.remove('hidden');
  document.getElementById('edit-modal').classList.remove('hidden');
}

function openAddModal(side, teamKey) {
  _modalSide = side;
  _modalIdx = null;
  _modalTeamKey = teamKey;
  _modalMode = 'add';
  document.getElementById('modal-title').textContent = 'ADD PLAYER';
  document.getElementById('modal-name').value = '';
  document.getElementById('modal-num').value = '';
  document.getElementById('modal-role').value = 'BAT';
  document.getElementById('modal-delete-btn').classList.add('hidden');
  document.getElementById('edit-modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('edit-modal').classList.add('hidden');
}

function savePlayer() {
  const name = document.getElementById('modal-name').value.trim();
  const num = parseInt(document.getElementById('modal-num').value, 10) || 0;
  const role = document.getElementById('modal-role').value;
  if (!name) {
    alert('Enter player name!');
    return;
  }
  if (_modalMode === 'edit') {
    const p = TEAMS[_modalTeamKey].players[_modalIdx];
    p.name = name;
    p.num = num;
    p.role = role;
    if ((role === 'BOWL' || role === 'ALL') && p.bowlType === 'NONE') p.bowlType = 'MED';
  } else {
    TEAMS[_modalTeamKey].players.push({
      name,
      num,
      role,
      emoji: '🏏',
      batHand: 'R',
      bowlType: role === 'BOWL' || role === 'ALL' ? 'FAST' : 'NONE',
      bat: 75,
      bowl: role === 'BOWL' ? 82 : 40,
    });
  }
  closeModal();
  buildPlayerPool(_modalSide);
  const sel = _modalSide === 'A' ? matchState.selectedA : matchState.selectedB;
  sel.forEach((idx) => {
    document.getElementById(`pc-${_modalSide}-${idx}`)?.classList.add('selected');
  });
}

function deletePlayer() {
  if (!confirm('Delete this player?')) return;
  const sel = _modalSide === 'A' ? matchState.selectedA : matchState.selectedB;
  const fi = sel.indexOf(_modalIdx);
  if (fi > -1) sel.splice(fi, 1);
  TEAMS[_modalTeamKey].players.splice(_modalIdx, 1);
  closeModal();
  buildPlayerPool(_modalSide);
}

function openAddStadiumModal() {
  document.getElementById('stadium-modal-name').value = '';
  document.getElementById('stadium-modal-city').value = '';
  document.getElementById('stadium-modal-img').value = '';
  document.getElementById('stadium-img-preview').style.display = 'none';
  document.getElementById('add-stadium-modal').classList.remove('hidden');
  setTimeout(() => document.getElementById('stadium-modal-name').focus(), 100);
  document.getElementById('stadium-modal-img').oninput = function () {
    const url = this.value.trim();
    if (url) {
      const prev = document.getElementById('stadium-img-preview');
      const img = document.getElementById('stadium-preview-img');
      img.src = url;
      img.onload = () => (prev.style.display = 'block');
      img.onerror = () => (prev.style.display = 'none');
    } else {
      document.getElementById('stadium-img-preview').style.display = 'none';
    }
  };
}

function closeAddStadiumModal() {
  document.getElementById('add-stadium-modal').classList.add('hidden');
}

function saveNewStadium() {
  const name = document.getElementById('stadium-modal-name').value.trim();
  const city = document.getElementById('stadium-modal-city').value.trim();
  const imgUrl = document.getElementById('stadium-modal-img').value.trim();
  if (!name) {
    alert('Please enter a stadium name!');
    return;
  }
  if (!city) {
    alert('Please enter a city!');
    return;
  }
  const newStadium = { name, city, emoji: '🏟️', pace: 1.0, turn: 1.0, bounce: 1.0, sky: 0x0b162c };
  STADIUMS.push(newStadium);
  if (imgUrl) STADIUM_IMAGES[name] = imgUrl;
  closeAddStadiumModal();
  buildStadiumGrid();
  matchState.selStadium = newStadium;
  const cards = document.querySelectorAll('.stadium-card,.stadium-card-plain');
  cards.forEach((c) => c.classList.remove('picked'));
  cards[cards.length - 1]?.classList.add('picked');
}

let _addTeamSide = 'A';

function openAddTeamModal(side) {
  _addTeamSide = side;
  document.getElementById('add-team-modal-title').textContent = `CREATE TEAM ${side}`;
  document.getElementById('tm-fullname').value = '';
  document.getElementById('tm-short').value = '';
  document.getElementById('tm-color').value = '#FF6B00';
  document.getElementById('tm-color-preview').style.background = '#FF6B00';
  document.getElementById('tm-color-hex').textContent = '#FF6B00';
  document.getElementById('tm-logo-url').value = '';
  document.getElementById('tm-logo-preview').style.display = 'none';
  document.getElementById('add-team-modal').classList.remove('hidden');

  document.getElementById('tm-color').oninput = function () {
    document.getElementById('tm-color-preview').style.background = this.value;
    document.getElementById('tm-color-hex').textContent = this.value.toUpperCase();
  };
  document.getElementById('tm-short').oninput = function () {
    this.value = this.value.toUpperCase();
  };
  document.getElementById('tm-logo-url').oninput = function () {
    const url = this.value.trim();
    const prev = document.getElementById('tm-logo-preview');
    const img = document.getElementById('tm-logo-img');
    if (url) {
      img.src = url;
      img.onload = () => (prev.style.display = 'block');
      img.onerror = () => (prev.style.display = 'none');
    } else prev.style.display = 'none';
  };
}

function closeAddTeamModal() {
  document.getElementById('add-team-modal').classList.add('hidden');
}

function pickSwatch(hex) {
  document.getElementById('tm-color').value = hex;
  document.getElementById('tm-color-preview').style.background = hex;
  document.getElementById('tm-color-hex').textContent = hex.toUpperCase();
}

function saveNewTeam() {
  const full = document.getElementById('tm-fullname').value.trim();
  const short = document.getElementById('tm-short').value.trim().toUpperCase();
  const color = document.getElementById('tm-color').value;
  const logoUrl = document.getElementById('tm-logo-url').value.trim();
  if (!full) {
    alert('Enter team name!');
    return;
  }
  if (!short) {
    alert('Enter short name!');
    return;
  }

  const key = 'custom_' + short.toLowerCase() + '_' + Date.now();
  TEAMS[key] = {
    short,
    full,
    logo: '🏏',
    color,
    players: [
      { name: `${short} Batter 1`, role: 'BAT', num: 1, emoji: '🏏', batHand: 'R', bowlType: 'NONE', bat: 82, bowl: 20 },
      { name: `${short} Batter 2`, role: 'BAT', num: 2, emoji: '🏏', batHand: 'L', bowlType: 'NONE', bat: 80, bowl: 20 },
      { name: `${short} Batter 3`, role: 'BAT', num: 3, emoji: '🏏', batHand: 'R', bowlType: 'NONE', bat: 78, bowl: 20 },
      { name: `${short} Batter 4`, role: 'BAT', num: 4, emoji: '🏏', batHand: 'R', bowlType: 'NONE', bat: 76, bowl: 20 },
      { name: `${short} All-Rounder 1`, role: 'ALL', num: 5, emoji: '⚡', batHand: 'R', bowlType: 'MED', bat: 75, bowl: 75 },
      { name: `${short} All-Rounder 2`, role: 'ALL', num: 6, emoji: '⚡', batHand: 'L', bowlType: 'OFF', bat: 74, bowl: 76 },
      { name: `${short} All-Rounder 3`, role: 'ALL', num: 7, emoji: '⚡', batHand: 'R', bowlType: 'FAST', bat: 72, bowl: 78 },
      { name: `${short} Bowler 1`, role: 'BOWL', num: 8, emoji: '🎯', batHand: 'R', bowlType: 'FAST', bat: 30, bowl: 85 },
      { name: `${short} Bowler 2`, role: 'BOWL', num: 9, emoji: '🎯', batHand: 'L', bowlType: 'FAST', bat: 28, bowl: 83 },
      { name: `${short} Bowler 3`, role: 'BOWL', num: 10, emoji: '🎯', batHand: 'R', bowlType: 'LEG', bat: 26, bowl: 84 },
      { name: `${short} Keeper`, role: 'WK-BAT', num: 11, emoji: '🧤', batHand: 'R', bowlType: 'NONE', bat: 79, bowl: 15 },
    ],
  };
  if (logoUrl) TEAM_LOGOS[key] = logoUrl;

  closeAddTeamModal();
  buildTeamGrids();

  const t = TEAMS[key];
  if (_addTeamSide === 'A') {
    matchState.selTeamA = key;
    document.querySelectorAll('[id^="tcard-A-"]').forEach((c) => c.classList.remove('picked'));
    const card = document.getElementById(`tcard-A-${key}`);
    if (card) {
      card.classList.add('picked');
      card.style.borderColor = color;
    }
    document.getElementById('step1-next').disabled = false;
  } else {
    if (key === matchState.selTeamA) return;
    matchState.selTeamB = key;
    document.querySelectorAll('[id^="tcard-B-"]').forEach((c) => c.classList.remove('picked'));
    const card = document.getElementById(`tcard-B-${key}`);
    if (card) {
      card.classList.add('picked');
      card.style.borderColor = color;
    }
    document.getElementById('sum-b-name').textContent = t.short;
    document.getElementById('sum-b-badge').style.background = color;
    document.getElementById('sum-b-badge').innerHTML = logoUrl
      ? `<img src="${logoUrl}" style="width:28px;height:28px;object-fit:contain;border-radius:4px;">`
      : short.slice(0, 3);
    document.getElementById('step2-next').disabled = false;
  }
}

// ===================== WICKET & EXTRAS MODALS =====================
let extraType = null;

window.openWicketModal = function () {
  document.getElementById('wicket-modal').classList.remove('hidden');
  const s = matchState.inn[matchState.innings];
  const select = document.getElementById('w-who');
  select.innerHTML = '';
  if (s.striker) select.innerHTML += `<option value="${s.striker}">${s.striker}</option>`;
  if (s.nonStriker) select.innerHTML += `<option value="${s.nonStriker}">${s.nonStriker}</option>`;
};

window.closeWicketModal = function () {
  document.getElementById('wicket-modal').classList.add('hidden');
};

window.onWicketTypeChange = function () {
  const type = document.getElementById('w-type').value;
  document.getElementById('runout-opts').style.display = type === 'RUNOUT' ? 'block' : 'none';
};

window.confirmWicket = function () {
  const type = document.getElementById('w-type').value;
  const whoOut = document.getElementById('w-who').value;
  const runs = type === 'RUNOUT' ? parseInt(document.getElementById('w-runs').value, 10) || 0 : 0;
  window.closeWicketModal();
  recordBallOutcome({ type: 'WICKET', dismissal: type, whoOut, runs });
};

window.openExtrasModal = function (type) {
  extraType = type;
  document.getElementById('ex-title').textContent =
    type === 'NB' ? 'NO BALL' : type === 'WD' ? 'WIDE' : type === 'B' ? 'BYE' : 'LEG BYE';
  document.getElementById('extras-modal').classList.remove('hidden');
};

window.closeExtrasModal = function () {
  document.getElementById('extras-modal').classList.add('hidden');
};

window.confirmExtra = function (runs) {
  const type = extraType;
  window.closeExtrasModal();
  recordBallOutcome({ type, runs });
};

// Team Edit Modal
let currentTeamKey = null;
const originalTeamData = {};

function initOriginalData() {
  Object.keys(TEAMS).forEach((key) => {
    originalTeamData[key] = {
      full: TEAMS[key].full,
      short: TEAMS[key].short,
      logo: TEAM_LOGOS[key],
    };
  });
}

function openTeamModal(teamKey) {
  currentTeamKey = teamKey;
  const modal = document.getElementById('team-logo-modal');
  const preview = document.getElementById('team-logo-modal-preview');
  const fileInput = document.getElementById('team-logo-input');
  const urlInput = document.getElementById('team-logo-url-input');
  const fullNameInput = document.getElementById('team-fullname-input');
  const shortNameInput = document.getElementById('team-shortname-input');

  fileInput.value = '';
  urlInput.value = '';
  const team = TEAMS[teamKey];
  fullNameInput.value = team.full;
  shortNameInput.value = team.short;

  const currentLogo = TEAM_LOGOS[teamKey];
  preview.innerHTML = currentLogo
    ? `<img src="${currentLogo}" style="width:100%;height:100%;object-fit:contain;">`
    : `<div style="font-size:48px;">${team.logo}</div>`;

  modal.classList.remove('hidden');

  fileInput.onchange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const reader = new FileReader();
      reader.onload = (event) => {
        preview.innerHTML = `<img src="${event.target.result}" style="width:100%;height:100%;object-fit:contain;">`;
        urlInput.value = '';
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  urlInput.oninput = (e) => {
    if (e.target.value) {
      preview.innerHTML = `<img src="${e.target.value}" style="width:100%;height:100%;object-fit:contain;">`;
      fileInput.value = '';
    } else if (currentLogo) {
      preview.innerHTML = `<img src="${currentLogo}" style="width:100%;height:100%;object-fit:contain;">`;
    } else {
      preview.innerHTML = `<div style="font-size:48px;">${team.logo}</div>`;
    }
  };
}

function closeTeamModal() {
  document.getElementById('team-logo-modal').classList.add('hidden');
  currentTeamKey = null;
}

function resetTeam() {
  if (!currentTeamKey) return;
  const original = originalTeamData[currentTeamKey];
  if (original) {
    TEAMS[currentTeamKey].full = original.full;
    TEAMS[currentTeamKey].short = original.short;
    if (original.logo) TEAM_LOGOS[currentTeamKey] = original.logo;
    else delete TEAM_LOGOS[currentTeamKey];
  }
  saveTeamData();
  buildTeamGrids();
  closeTeamModal();
}

function saveTeam() {
  if (!currentTeamKey) return;
  const fileInput = document.getElementById('team-logo-input');
  const urlInput = document.getElementById('team-logo-url-input');
  const fullNameInput = document.getElementById('team-fullname-input');
  const shortNameInput = document.getElementById('team-shortname-input');

  if (fullNameInput.value.trim()) TEAMS[currentTeamKey].full = fullNameInput.value.trim();
  if (shortNameInput.value.trim()) TEAMS[currentTeamKey].short = shortNameInput.value.trim().toUpperCase();

  if (fileInput.files && fileInput.files[0]) {
    const reader = new FileReader();
    reader.onload = (event) => {
      TEAM_LOGOS[currentTeamKey] = event.target.result;
      saveTeamData();
      buildTeamGrids();
      closeTeamModal();
    };
    reader.readAsDataURL(fileInput.files[0]);
  } else if (urlInput.value) {
    TEAM_LOGOS[currentTeamKey] = urlInput.value;
    saveTeamData();
    buildTeamGrids();
    closeTeamModal();
  } else {
    saveTeamData();
    buildTeamGrids();
    closeTeamModal();
  }
}

function saveTeamData() {
  const data = { logos: TEAM_LOGOS, teams: {} };
  Object.keys(TEAMS).forEach((key) => {
    data.teams[key] = { full: TEAMS[key].full, short: TEAMS[key].short };
  });
  localStorage.setItem('ipl_team_data', JSON.stringify(data));
}

function loadTeamData() {
  const saved = localStorage.getItem('ipl_team_data');
  if (saved) {
    try {
      const loaded = JSON.parse(saved);
      const validKeys = loaded?.teams && Object.keys(TEAMS).some((k) => loaded.teams[k]);
      if (validKeys) {
        if (loaded.logos) {
          Object.keys(loaded.logos).forEach((key) => {
            if (TEAMS[key]) TEAM_LOGOS[key] = loaded.logos[key];
          });
        }
        if (loaded.teams) {
          Object.keys(loaded.teams).forEach((key) => {
            if (TEAMS[key]) {
              TEAMS[key].full = loaded.teams[key].full;
              TEAMS[key].short = loaded.teams[key].short;
            }
          });
        }
      }
    } catch {
      // ignore corrupted localStorage
    }
  }
  initOriginalData();
}

export function toggleTheme() {
  const body = document.body;
  const toggleBtn = document.getElementById('theme-toggle');
  body.classList.toggle('light-mode');
  if (body.classList.contains('light-mode')) {
    if (toggleBtn) toggleBtn.textContent = '☀️';
    localStorage.setItem('iplTheme', 'light');
  } else {
    if (toggleBtn) toggleBtn.textContent = '🌙';
    localStorage.setItem('iplTheme', 'dark');
  }
}

function loadTheme() {
  const savedTheme = localStorage.getItem('iplTheme');
  const toggleBtn = document.getElementById('theme-toggle');
  if (savedTheme === 'light') {
    document.body.classList.add('light-mode');
    if (toggleBtn) toggleBtn.textContent = '☀️';
  }
}

window.toggleTheme = toggleTheme;
window.goStep2 = goStep2;
window.goStep3 = goStep3;
window.goToPlayers = goToPlayers;
window.autoPickBothXI = autoPickBothXI;
window.switchPlayerTab = switchPlayerTab;
window.navClick = navClick;
window.updateNav = updateNav;
window.showPage = showPage;
window.playAgain = playAgain;
window.closeModal = closeModal;
window.savePlayer = savePlayer;
window.deletePlayer = deletePlayer;
window.openAddStadiumModal = openAddStadiumModal;
window.closeAddStadiumModal = closeAddStadiumModal;
window.saveNewStadium = saveNewStadium;
window.openAddTeamModal = openAddTeamModal;
window.closeAddTeamModal = closeAddTeamModal;
window.pickSwatch = pickSwatch;
window.saveNewTeam = saveNewTeam;
window.openTeamLogoModal = openTeamModal;
window.closeTeamLogoModal = closeTeamModal;
window.saveTeamLogo = saveTeam;
window.resetTeamLogo = resetTeam;
window.saveTeam = saveTeam;
window.resetTeam = resetTeam;
window.selectPlayMode = selectPlayMode;
window.selectDifficulty = selectDifficulty;
window.setQualityPreset = setQualityPreset;
window.setControlDevice = setControlDevice;
window.openControlsModal = openControlsModal;
window.closeControlsModal = closeControlsModal;

export function initUI() {
  loadTheme();
  loadTeamData();
  buildTeamGrids();
  buildStadiumGrid();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initUI);
} else {
  initUI();
}
