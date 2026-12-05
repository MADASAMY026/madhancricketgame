import { TEAMS, TEAM_LOGOS } from '../data/teams.js';
import { matchState, $cl } from '../state/matchState.js';

export function renderAll() {
  const s = matchState.inn[matchState.viewInnings];
  if (!s) return;
  const maxBalls = (matchState.inSuperOver ? 1 : matchState.totalOvers) * 6;
  const tBat = TEAMS[s.batTeamKey] || { logo: '🏏', short: 'BAT', color: '#fff' };
  const tBowl = TEAMS[s.bowlTeamKey] || { logo: '🎯', short: 'BOWL', color: '#fff' };

  const bannerEl = document.getElementById('stadium-banner');
  if (bannerEl) {
    bannerEl.textContent = matchState.inSuperOver
      ? `⚡ SUPER OVER${matchState.superOverCount > 1 ? ' ' + matchState.superOverCount : ''} — ${matchState.selStadium.name}`
      : `🏟️ ${matchState.selStadium.name}, ${matchState.selStadium.city}`;
  }

  const batLogo = document.getElementById('bat-logo');
  if (batLogo) {
    batLogo.innerHTML = TEAM_LOGOS[s.batTeamKey]
      ? `<img src="${TEAM_LOGOS[s.batTeamKey]}" style="width:32px;height:32px;object-fit:contain;border-radius:6px;">`
      : tBat.logo;
  }
  const bowlLogo = document.getElementById('bowl-logo');
  if (bowlLogo) {
    bowlLogo.innerHTML = TEAM_LOGOS[s.bowlTeamKey]
      ? `<img src="${TEAM_LOGOS[s.bowlTeamKey]}" style="width:32px;height:32px;object-fit:contain;border-radius:6px;">`
      : tBowl.logo;
  }

  document.getElementById('bat-team-name').textContent = tBat.short;
  document.getElementById('bat-runs').textContent = s.runs;
  document.getElementById('bat-wkts').textContent = s.wickets;
  document.getElementById('bat-overs').textContent = `${Math.floor(s.balls / 6)}.${s.balls % 6}`;
  document.getElementById('bowl-team-name').textContent = tBowl.short;

  if (matchState.viewInnings === 2) {
    const target = matchState.inn[1].runs + 1;
    const need = target - matchState.inn[2].runs;
    const bl = maxBalls - matchState.inn[2].balls;
    document.getElementById('bowl-target').textContent = `Target: ${target}`;
    document.getElementById('bowl-need').textContent = need > 0 ? `Need ${need} off ${bl} balls` : 'Chased! 🎉';
    document.getElementById('rrr-val').textContent = bl > 0 && need > 0 ? ((need / bl) * 6).toFixed(2) : '—';
    document.getElementById('balls-left').textContent = bl;
  } else {
    document.getElementById('bowl-target').textContent = 'Bowling';
    document.getElementById('bowl-need').textContent = '';
    document.getElementById('rrr-val').textContent = '—';
    document.getElementById('balls-left').textContent = maxBalls - s.balls;
  }

  const crr = s.balls > 0 ? ((s.runs / s.balls) * 6).toFixed(2) : '0.00';
  document.getElementById('crr-val').textContent = crr;

  const last6 = s.allBalls.slice(-6).reduce((a, b) => {
    if (b.v === 'W') return a;
    if (b.v === 'NB' || b.v === 'WD') return a + (b.extraRuns || 1);
    return a + (Number(b.v) || 0);
  }, 0);
  document.getElementById('last6-val').textContent = s.allBalls.length > 0 ? last6 : '—';

  if (!s.partnership) s.partnership = { runs: 0, balls: 0 };
  document.getElementById('partnership-val').textContent = `${s.partnership.runs} (${s.partnership.balls})`;

  const status =
    matchState.viewInnings === matchState.innings && !matchState.matchOver
      ? `🏏 ${s.striker || '—'} | 🎯 ${s.bowler || '—'} | Ov ${Math.floor(s.balls / 6)}.${s.balls % 6}${matchState.freeHit ? ' | 🔥 FREE HIT' : ''}`
      : `${tBat.short}: ${s.runs}/${s.wickets} (${Math.floor(s.balls / 6)}.${s.balls % 6} ov)`;
  document.getElementById('status-banner').textContent = status;

  // Balls row
  const row = document.getElementById('balls-row');
  if (row) {
    row.innerHTML = '';
    let curOv = -1;
    s.allBalls.forEach((b) => {
      if (b.over !== curOv) {
        curOv = b.over;
        const l = document.createElement('span');
        l.className = 'over-label';
        l.textContent = `Ov${b.over + 1}:`;
        row.appendChild(l);
      }
      const ball = document.createElement('div');
      const v = b.v;
      let cls = 'ball ';
      if (v === 'W') cls += 'ball-W';
      else if (v === 4) cls += 'ball-4';
      else if (v === 6) cls += 'ball-6';
      else if (v === 'NB') cls += 'ball-NB';
      else if (v === 'WD') cls += 'ball-WD';
      else cls += `ball-${v}`;
      ball.className = cls;
      ball.textContent = b.label || v;
      row.appendChild(ball);
    });
  }

  // Bat Scorecard
  document.getElementById('bat-sc-title').textContent = `🏏 ${tBat.short} BATTING`;
  const btbody = document.getElementById('bat-sc-body');
  btbody.innerHTML = '';
  s.batting.forEach((name) => {
    const st = s.batStats[name];
    if (!st) return;
    const sr = st.b > 0 ? ((st.r / st.b) * 100).toFixed(0) : '0';
    const tr = document.createElement('tr');
    if (name === s.striker || name === s.nonStriker) tr.className = 'batting-now';
    else if (st.out) tr.className = 'out';
    tr.innerHTML = `<td>${name}${name === s.striker ? ' 🏏' : ''}${st.out ? ' ✗' : ''}</td><td>${st.r}</td><td>${st.b}</td><td>${st.fours}</td><td>${st.sixes}</td><td>${sr}</td>`;
    btbody.appendChild(tr);
  });
  const totRow = document.createElement('tr');
  totRow.innerHTML = `<td colspan="6" style="font-size:11px;color:var(--muted);">Total: <b style="color:var(--gold)">${s.runs}/${s.wickets}</b> (${Math.floor(s.balls / 6)}.${s.balls % 6} Ov)</td>`;
  btbody.appendChild(totRow);

  // Bowl Scorecard
  document.getElementById('bowl-sc-title').textContent = `🎯 ${tBowl.short} BOWLING`;
  const bwbody = document.getElementById('bowl-sc-body');
  bwbody.innerHTML = '';
  s.bowling.forEach((name) => {
    const st = s.bowlStats[name];
    if (!st || (st.balls === 0 && st.o === 0)) return;
    const eco = st.balls > 0 ? ((st.r / st.balls) * 6).toFixed(2) : '0.00';
    const tr = document.createElement('tr');
    if (name === s.bowler) tr.className = 'bowler-active';
    tr.innerHTML = `<td>${name}${name === s.bowler ? ' 🎯' : ''}</td><td>${st.o}.${st.balls % 6}</td><td>${st.m}</td><td>${st.r}</td><td>${st.w}</td><td>${eco}</td>`;
    bwbody.appendChild(tr);
  });

  const ballEntryBox = document.getElementById('ball-entry-box');
  if (ballEntryBox) {
    const showManual = matchState.playMode === 'manual' && matchState.viewInnings === matchState.innings && !matchState.matchOver;
    ballEntryBox.style.display = showManual ? 'block' : 'none';
  }

  // Sync 3D HUD scoreboard if active
  update3DHudScoreboard(s, tBat, tBowl, maxBalls);
}

function update3DHudScoreboard(s, tBat, tBowl, maxBalls) {
  const ovText = `${Math.floor(s.balls / 6)}.${s.balls % 6}`;
  const crr = s.balls > 0 ? ((s.runs / s.balls) * 6).toFixed(2) : '0.00';

  const bcBatLogo = document.getElementById('hud-bc-bat-logo');
  if (bcBatLogo) {
    bcBatLogo.innerHTML = TEAM_LOGOS[s.batTeamKey]
      ? `<img src="${TEAM_LOGOS[s.batTeamKey]}" alt="${tBat.short}">`
      : `<span>${tBat.short}</span>`;
  }
  const bcBowlLogo = document.getElementById('hud-bc-bowl-logo');
  if (bcBowlLogo) {
    bcBowlLogo.innerHTML = TEAM_LOGOS[s.bowlTeamKey]
      ? `<img src="${TEAM_LOGOS[s.bowlTeamKey]}" alt="${tBowl.short}">`
      : `<span>${tBowl.short}</span>`;
  }

  const strStat = s.batStats[s.striker] || { r: 0, b: 0 };
  const nonStat = s.batStats[s.nonStriker] || { r: 0, b: 0 };
  const bwlStat = s.bowlStats[s.bowler] || { w: 0, r: 0, o: 0, balls: 0 };

  const bcStr = document.getElementById('hud-bc-str');
  if (bcStr) bcStr.innerHTML = `▶ ${s.striker || '—'} <b>${strStat.r}</b>(${strStat.b})`;

  const bcNon = document.getElementById('hud-bc-non');
  if (bcNon) bcNon.innerHTML = `${s.nonStriker || '—'} <b>${nonStat.r}</b>(${nonStat.b})`;

  const bcRr = document.getElementById('hud-bc-rr');
  if (bcRr) {
    if (matchState.innings === 2) {
      const target = matchState.inn[1].runs + 1;
      const need = Math.max(0, target - matchState.inn[2].runs);
      const bl = Math.max(0, maxBalls - matchState.inn[2].balls);
      bcRr.textContent = `Need ${need} (${bl}b) • CRR ${crr}`;
    } else {
      bcRr.textContent = `Run Rate ${crr}`;
    }
  }

  const bcScore = document.getElementById('hud-bc-score');
  if (bcScore) bcScore.textContent = `${tBat.short} ${s.runs}-${s.wickets}`;

  const bcOvers = document.getElementById('hud-bc-overs');
  if (bcOvers) bcOvers.textContent = `${ovText} OVERS`;

  const bcBowler = document.getElementById('hud-bc-bowler');
  if (bcBowler) bcBowler.innerHTML = `${s.bowler || '—'} <b>${bwlStat.w}-${bwlStat.r}</b> (${bwlStat.o}.${bwlStat.balls % 6})`;

  const bcBalls = document.getElementById('hud-bc-balls');
  if (bcBalls) {
    const curOv = Math.floor(s.balls / 6);
    const curOverBalls = s.allBalls.filter((b) => b.over === curOv).slice(-6);
    let html = '';
    for (let i = 0; i < 6; i++) {
      const b = curOverBalls[i];
      if (!b) {
        html += `<span class="bc-ball-dot empty"></span>`;
      } else {
        const lbl = b.label || b.v;
        const cls = b.v === 'W' ? 'wkt' : b.v === 4 || b.v === 6 ? 'bnd' : 'run';
        html += `<span class="bc-ball-dot ${cls}">${lbl}</span>`;
      }
    }
    bcBalls.innerHTML = html;
  }

  const fhBadge = document.getElementById('hud-freehit-badge');
  if (fhBadge) fhBadge.style.display = matchState.freeHit ? 'inline-block' : 'none';
}

export function getMaxOvers() {
  if (matchState.inSuperOver) return 1;
  return Math.max(1, Math.min(4, Math.ceil(matchState.totalOvers / 5)));
}

export function getLastBowler(inningsNum) {
  const s = matchState.inn[inningsNum];
  if (!s || !s.allBalls || s.allBalls.length === 0) return null;
  const completedOver = Math.floor(s.balls / 6) - 1;
  if (completedOver < 0) return null;
  return s.bowlerHistory?.[completedOver] || null;
}

export function isPlayerCanBowl(playerName, inningsNum) {
  const s = matchState.inn[inningsNum];
  if (!s || !s.playerRoles) return true;
  const role = s.playerRoles[playerName];
  return ['BOWL', 'ALL'].includes(role);
}

export function isBowlerValid(bowlerName, inningsNum) {
  const s = matchState.inn[inningsNum];
  if (!s) return { valid: false };
  if (!isPlayerCanBowl(bowlerName, inningsNum)) return { valid: false, reason: 'batsman' };

  const maxOvers = getMaxOvers();
  const bowlStats = s.bowlStats[bowlerName];
  if (!bowlStats) return { valid: false };

  const currentOvers = bowlStats.o + (bowlStats.balls % 6 === 0 && bowlStats.balls > 0 && bowlStats.o === 0 ? 1 : 0);
  if (bowlStats.o >= maxOvers) return { valid: false, reason: 'maxOvers' };

  const lastBowler = getLastBowler(inningsNum);
  const currentOverNumber = Math.floor(s.balls / 6);
  const isNewOver = s.balls % 6 === 0;
  if (isNewOver && lastBowler && lastBowler === bowlerName && currentOverNumber > 0) {
    return { valid: false, reason: 'consecutive' };
  }
  return { valid: true };
}

export function validateAndSetBowler(bowlerName) {
  const result = isBowlerValid(bowlerName, matchState.innings);
  if (!result.valid) {
    if (result.reason === 'batsman') alert('Batsman cannot bowl');
    else if (result.reason === 'maxOvers') alert('Maximum overs reached for this bowler!');
    else if (result.reason === 'consecutive') alert('Same bowler cannot bowl consecutive overs!');
    return false;
  }
  return true;
}

export function initBowlerHistory() {
  [1, 2].forEach((innNum) => {
    if (matchState.inn[innNum]) matchState.inn[innNum].bowlerHistory = {};
  });
}

export function recordBowlerForOver(overNumber, bowlerName, inningsNum) {
  const s = matchState.inn[inningsNum];
  if (!s) return;
  if (!s.bowlerHistory) s.bowlerHistory = {};
  s.bowlerHistory[overNumber] = bowlerName;
}

export function populateSelects() {
  const s = matchState.inn[matchState.innings];
  if (!s) return;
  const notOut = s.batting.filter((n) => s.batStats[n] && !s.batStats[n].out);
  const b1 = document.getElementById('bat1-sel');
  const b2 = document.getElementById('bat2-sel');
  if (b1) b1.innerHTML = notOut.map((n) => `<option ${n === s.striker ? 'selected' : ''}>${n}</option>`).join('');
  if (b2) b2.innerHTML = notOut.map((n) => `<option ${n === s.nonStriker ? 'selected' : ''}>${n}</option>`).join('');

  const bw = document.getElementById('bowl-sel');
  if (bw) {
    const maxOvers = getMaxOvers();
    const lastBowler = getLastBowler(matchState.innings);
    const currentOverNumber = Math.floor(s.balls / 6);
    const isNewOver = s.balls % 6 === 0;
    const validBowlers = s.bowling.filter((n) => isPlayerCanBowl(n, matchState.innings));

    bw.innerHTML = validBowlers
      .map((n) => {
        const bowlStats = s.bowlStats[n];
        const isMaxed = bowlStats ? bowlStats.o >= maxOvers : false;
        const isConsecutive = isNewOver && lastBowler && lastBowler === n && currentOverNumber > 0;
        const disabled = isMaxed || isConsecutive;
        const selected = n === s.bowler && !disabled;
        const role = s.playerRoles ? s.playerRoles[n] : '';
        const roleLabel = role === 'BOWL' ? ' (Bowler)' : role === 'ALL' ? ' (All-Rounder)' : '';
        return `<option value="${n}" ${selected ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${n}${roleLabel}${
          isMaxed ? ` (${maxOvers}/${maxOvers})` : ''
        }${isConsecutive ? ' (Consecutive)' : ''}</option>`;
      })
      .join('');

    if (!s.bowler || !isBowlerValid(s.bowler, matchState.innings).valid) {
      const firstValid = validBowlers.find((n) => isBowlerValid(n, matchState.innings).valid);
      if (firstValid) {
        s.bowler = firstValid;
        bw.value = firstValid;
      }
    }
  }

  if (b1) b1.onchange = () => (matchState.inn[matchState.innings].striker = b1.value);
  if (b2) b2.onchange = () => (matchState.inn[matchState.innings].nonStriker = b2.value);
  if (bw) {
    bw.onchange = () => {
      if (validateAndSetBowler(bw.value)) matchState.inn[matchState.innings].bowler = bw.value;
      else populateSelects();
    };
  }
}

export function switchView(n) {
  matchState.viewInnings = n;
  $cl('tab-inn1', ['toggle', 'on', n === 1]);
  $cl('tab-inn2', ['toggle', 'on', n === 2]);
  renderAll();
}

window.getMaxOvers = getMaxOvers;
window.getLastBowler = getLastBowler;
window.isBowlerValid = isBowlerValid;
window.isPlayerCanBowl = isPlayerCanBowl;
window.validateAndSetBowler = validateAndSetBowler;
window.initBowlerHistory = initBowlerHistory;
window.recordBowlerForOver = recordBowlerForOver;
window.populateSelects = populateSelects;
window.renderAll = renderAll;
window.switchView = switchView;
