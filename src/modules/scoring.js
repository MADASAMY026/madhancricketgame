import { TEAMS, TEAM_LOGOS } from '../data/teams.js';
import { matchState, $cl } from '../state/matchState.js';
import { renderAll, isBowlerValid, recordBowlerForOver, populateSelects } from './stats.js';

function triggerOverlayBanner(text, cls) {
  let el = document.getElementById('match-event-banner');
  if (!el) {
    el = document.createElement('div');
    el.id = 'match-event-banner';
    el.className = 'match-event-banner';
    document.body.appendChild(el);
  }
  el.textContent = text;
  el.className = `match-event-banner show ${cls}`;
  clearTimeout(el._timer);
  el._timer = setTimeout(() => {
    el.classList.remove('show');
  }, 1600);
}

window.playFourAnimation = () => {
  document.getElementById('bat-runs')?.classList.add('four-animate');
  setTimeout(() => document.getElementById('bat-runs')?.classList.remove('four-animate'), 850);
  triggerOverlayBanner('4! BOUNDARY!', 'banner-four');
};

window.playSixAnimation = () => {
  document.getElementById('bat-runs')?.classList.add('six-animate');
  setTimeout(() => document.getElementById('bat-runs')?.classList.remove('six-animate'), 850);
  triggerOverlayBanner('6! MAXIMUM!', 'banner-six');
};

window.playWicketAnimation = () => {
  document.getElementById('bat-wkts')?.classList.add('wicket-animate');
  setTimeout(() => document.getElementById('bat-wkts')?.classList.remove('wicket-animate'), 850);
  triggerOverlayBanner('WICKET!', 'banner-wicket');
};

/**
 * Unified ball outcome recorder used by both Manual Scorer and the 3D Engine.
 * @param {object} outcome
 * @param {'RUN'|'WICKET'|'NB'|'WD'|'B'|'LB'} outcome.type
 * @param {number} [outcome.runs]
 * @param {string} [outcome.dismissal]
 * @param {string} [outcome.whoOut]
 * @param {string} [outcome.shotName]
 * @param {string} [outcome.deliveryName]
 * @param {string} [outcome.timing]
 */
export function recordBallOutcome(outcome) {
  if (matchState.matchOver) return;
  const s = matchState.inn[matchState.innings];
  const batName = s.striker;
  const bowlName = s.bowler;
  if (!batName || !bowlName) return;

  if (!s.partnership) s.partnership = { runs: 0, balls: 0 };

  const currentOver = Math.floor(s.balls / 6);
  if (!s.bowlerHistory) s.bowlerHistory = {};
  if (!s.bowlerHistory[currentOver]) {
    recordBowlerForOver(currentOver, bowlName, matchState.innings);
  }

  const wasFreeHit = matchState.freeHit;
  const type = outcome.type || 'RUN';
  const runs = Number(outcome.runs || 0);
  let legalBall = true;
  let nextFreeHit = false;
  let commentaryText = '';

  if (type === 'NB') {
    legalBall = false;
    nextFreeHit = true;
    const totalAdded = 1 + runs;
    s.runs += totalAdded;
    s.bowlStats[bowlName].r += totalAdded;
    s.partnership.runs += totalAdded;
    s.batStats[batName].r += runs;
    if (runs > 0) {
      s.batStats[batName].b += 1;
      if (runs === 4) s.batStats[batName].fours += 1;
      if (runs === 6) s.batStats[batName].sixes += 1;
      s.partnership.balls += 1;
    }
    s.allBalls.push({ v: 'NB', extraRuns: totalAdded, label: runs > 0 ? `NB+${runs}` : 'NB', over: currentOver });
    if (runs % 2 === 1) {
      [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
    }
    commentaryText = window.aiCommentary?.processExtra('NB', runs, { batsman: batName, bowler: bowlName }) || '';
  } else if (type === 'WD') {
    legalBall = false;
    nextFreeHit = wasFreeHit; // Free hit carries over on a wide
    const totalAdded = 1 + runs;
    s.runs += totalAdded;
    s.bowlStats[bowlName].r += totalAdded;
    s.partnership.runs += totalAdded;
    s.allBalls.push({ v: 'WD', extraRuns: totalAdded, label: runs > 0 ? `WD+${runs}` : 'WD', over: currentOver });
    if (runs % 2 === 1) {
      [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
    }
    commentaryText = window.aiCommentary?.processExtra('WD', runs, { batsman: batName, bowler: bowlName }) || '';
  } else if (type === 'B' || type === 'LB') {
    legalBall = true;
    s.runs += runs;
    s.bowlStats[bowlName].balls += 1;
    s.batStats[batName].b += 1;
    s.balls += 1;
    s.partnership.runs += runs;
    s.partnership.balls += 1;
    s.allBalls.push({ v: type, extraRuns: runs, label: runs > 0 ? `${type}${runs}` : type, over: Math.floor((s.balls - 1) / 6) });
    if (runs % 2 === 1) {
      [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
    }
    commentaryText = window.aiCommentary?.processExtra(type, runs, { batsman: batName, bowler: bowlName }) || '';
  } else if (type === 'WICKET') {
    const dismissal = outcome.dismissal || 'BOWLED';
    // Respect Free Hit law: only RUNOUT can dismiss on a Free Hit
    if (wasFreeHit && dismissal !== 'RUNOUT') {
      legalBall = true;
      s.batStats[batName].b += 1;
      s.bowlStats[bowlName].balls += 1;
      s.balls += 1;
      s.partnership.balls += 1;
      s.allBalls.push({ v: 0, over: Math.floor((s.balls - 1) / 6) });
      commentaryText = `NOT OUT! Saved by the FREE HIT! ${batName} survives! 🔥`;
      window.aiCommentary?.addCommentary(commentaryText);
    } else {
      legalBall = true;
      const whoOut = dismissal === 'RUNOUT' && outcome.whoOut ? outcome.whoOut : batName;
      if (runs > 0) {
        s.runs += runs;
        s.batStats[batName].r += runs;
        s.bowlStats[bowlName].r += runs;
      }
      s.batStats[batName].b += 1;
      s.batStats[whoOut].out = true;
      if (dismissal !== 'RUNOUT') {
        s.bowlStats[bowlName].w += 1;
      }
      s.bowlStats[bowlName].balls += 1;
      s.wickets += 1;
      s.balls += 1;
      s.allBalls.push({ v: 'W', label: runs > 0 ? `W+${runs}` : 'W', over: Math.floor((s.balls - 1) / 6) });

      const remaining = s.batting.filter((n) => !s.batStats[n].out && n !== s.striker && n !== s.nonStriker);
      if (whoOut === s.striker) {
        s.striker = remaining.length > 0 ? remaining[0] : null;
      } else {
        s.nonStriker = remaining.length > 0 ? remaining[0] : null;
      }
      s.partnership = { runs: 0, balls: 0 };
      commentaryText =
        window.aiCommentary?.processWicket({
          batsman: whoOut,
          bowler: bowlName,
          dismissal,
          shotName: outcome.shotName,
        }) || '';
      window.playWicketAnimation && window.playWicketAnimation();
    }
  } else {
    // Normal RUN ball (0..6)
    legalBall = true;
    s.runs += runs;
    s.batStats[batName].r += runs;
    s.batStats[batName].b += 1;
    if (runs === 4) s.batStats[batName].fours += 1;
    if (runs === 6) s.batStats[batName].sixes += 1;
    s.bowlStats[bowlName].r += runs;
    s.bowlStats[bowlName].balls += 1;
    s.balls += 1;
    s.partnership.runs += runs;
    s.partnership.balls += 1;
    s.allBalls.push({ v: runs, over: Math.floor((s.balls - 1) / 6) });
    if (runs % 2 === 1) {
      [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
    }
    commentaryText =
      window.aiCommentary?.processBallEvent(runs, batName, bowlName, matchState.innings, {
        shotName: outcome.shotName,
        deliveryName: outcome.deliveryName,
        timing: outcome.timing,
        isFreeHit: wasFreeHit,
      }) || '';

    if (runs === 4) window.playFourAnimation && window.playFourAnimation();
    else if (runs === 6) window.playSixAnimation && window.playSixAnimation();
  }

  matchState.freeHit = nextFreeHit;

  let overEnded = false;
  if (legalBall && s.balls % 6 === 0 && s.balls > 0) {
    overEnded = true;
    s.bowlStats[bowlName].o += 1;
    // Check maiden over (last 6 legal balls had 0 runs off bat/wides/nb)
    const lastOverIndex = Math.floor((s.balls - 1) / 6);
    const overBalls = s.allBalls.filter((b) => b.over === lastOverIndex);
    const conceded = overBalls.reduce((sum, b) => {
      if (b.v === 'W' || b.v === 'B' || b.v === 'LB') return sum;
      if (b.v === 'NB' || b.v === 'WD') return sum + (b.extraRuns || 1);
      return sum + (Number(b.v) || 0);
    }, 0);
    if (conceded === 0 && overBalls.length >= 6) s.bowlStats[bowlName].m += 1;

    if (s.striker && s.nonStriker) {
      [s.striker, s.nonStriker] = [s.nonStriker, s.striker];
    }
  }

  if (window.updateActiveMatchScore) {
    window.updateActiveMatchScore(
      { runs: s.runs, wickets: s.wickets, balls: s.balls },
      matchState.innings,
      commentaryText,
      s.striker,
      s.nonStriker,
      s.bowler
    );
  }

  const inningsStatus = checkInningsEnd();
  renderAll();
  populateSelects();

  return { overEnded, inningsStatus };
}

export function addBall(val) {
  if (matchState.matchOver) return;
  const s = matchState.inn[matchState.innings];
  const batName = s.striker;
  const bowlName = s.bowler;
  if (!batName || !bowlName) {
    alert('Select batsman and bowler!');
    return;
  }

  const validationResult = isBowlerValid(bowlName, matchState.innings);
  if (!validationResult.valid) {
    if (validationResult.reason === 'maxOvers') alert('Maximum overs reached for this bowler!');
    else if (validationResult.reason === 'consecutive') alert('Same bowler cannot bowl consecutive overs!');
    populateSelects();
    return;
  }

  if (val === 'NB' || val === 'WD') recordBallOutcome({ type: val, runs: 0 });
  else if (val === 'W') recordBallOutcome({ type: 'WICKET', dismissal: 'BOWLED' });
  else recordBallOutcome({ type: 'RUN', runs: Number(val) });
}

export function checkInningsEnd() {
  const s = matchState.inn[matchState.innings];
  const maxBalls = matchState.inSuperOver ? 6 : matchState.totalOvers * 6;
  const maxWkts = matchState.inSuperOver ? 2 : 10;

  const inningsOver = s.wickets >= maxWkts || s.balls >= maxBalls;
  if (!inningsOver) {
    if (matchState.innings === 2) {
      const target = matchState.inn[1].runs + 1;
      if (matchState.inn[2].runs >= target) {
        matchState.inSuperOver ? endSuperOver() : endMatch();
        return 'MATCH_END';
      }
    }
    return 'CONTINUE';
  }

  if (matchState.innings === 1) {
    matchState.innings = 2;
    matchState.viewInnings = 2;
    matchState.freeHit = false;
    $cl('tab-inn2', ['add', 'on']);
    $cl('tab-inn1', ['remove', 'on']);
    window.aiCommentary?.addCommentary(
      `Innings break! Target is ${matchState.inn[1].runs + 1} in ${matchState.inSuperOver ? 1 : matchState.totalOvers} overs! 🏏`
    );
    renderAll();
    return 'INNINGS_BREAK';
  } else {
    matchState.inSuperOver ? endSuperOver() : endMatch();
    return 'MATCH_END';
  }
}

async function saveMatchToHistory(winTeam, t1, t2, i1, i2) {
  const authUser = window.firebaseAuth?.currentUser;
  if (!authUser || !window.firebaseDb) return;

  try {
    const { doc, collection, addDoc, serverTimestamp, updateDoc, getDoc } = window;
    const db = window.firebaseDb;

    const matchData = {
      userId: authUser.uid,
      teamA: t1.short,
      teamB: t2.short,
      teamAColor: t1.color,
      teamBColor: t2.color,
      teamAScore: i1.runs,
      teamBScore: i2.runs,
      winner: winTeam === t1,
      mode: matchState.playMode,
      createdAt: serverTimestamp ? serverTimestamp() : new Date(),
    };

    await addDoc(collection(db, 'matches'), matchData);
    const userRef = doc(db, 'users', authUser.uid);
    const userSnap = await getDoc(userRef);

    let newMatchesPlayed = 1;
    let newWins = 0;
    let newPoints = 10;
    if (userSnap.exists()) {
      newMatchesPlayed = (userSnap.data().matchesPlayed || 0) + 1;
      newWins = winTeam ? (userSnap.data().wins || 0) + 1 : userSnap.data().wins || 0;
      newPoints = (userSnap.data().points || 0) + (winTeam ? 50 : 10);
    }

    await updateDoc(userRef, {
      matchesPlayed: newMatchesPlayed,
      wins: newWins,
      points: newPoints,
    });
  } catch (e) {
    console.error('Error saving match:', e);
  }
}

export function endMatch() {
  matchState.matchOver = true;
  const i1 = matchState.inn[1];
  const i2 = matchState.inn[2];
  const target = i1.runs + 1;
  const t1 = TEAMS[i1.batTeamKey];
  const t2 = TEAMS[i2.batTeamKey];
  const kt1 = i1.batTeamKey;
  const kt2 = i2.batTeamKey;

  let sub = '';
  let winTeam = null;
  let isTie = false;

  if (i2.runs >= target) {
    winTeam = t2;
    sub = `won by ${10 - i2.wickets} wicket${10 - i2.wickets !== 1 ? 's' : ''}!`;
  } else if (i2.runs < i1.runs) {
    winTeam = t1;
    sub = `won by ${i1.runs - i2.runs} run${i1.runs - i2.runs !== 1 ? 's' : ''}!`;
  } else {
    sub = 'Match Tied!';
    isTie = true;
  }

  window.playerStats?.updatePlayerStatsAfterMatch(i1, i2);

  if (window.pointsTable) {
    window.pointsTable.updateTeamStats(kt1, i1.runs, i1.balls);
    window.pointsTable.updateTeamStats(kt2, i2.runs, i2.balls);
    window.pointsTable.updateOpponentStats(kt1, i2.runs, i2.balls);
    window.pointsTable.updateOpponentStats(kt2, i1.runs, i1.balls);

    if (isTie) {
      window.pointsTable.updatePointsTable(kt1, kt2, true, false);
    } else if (winTeam) {
      const winKey = winTeam === t1 ? kt1 : kt2;
      const loseKey = winTeam === t1 ? kt2 : kt1;
      window.pointsTable.updatePointsTable(winKey, loseKey, false, false);
    }
  }

  saveMatchToHistory(winTeam, t1, t2, i1, i2);

  if (window.finishActiveMatch) {
    const winKey = winTeam ? (winTeam === t1 ? kt1 : kt2) : null;
    if (winKey) window.finishActiveMatch(winKey);
  }

  document.getElementById('end-winner').textContent = winTeam ? winTeam.short : 'TIED!';
  document.getElementById('end-sub').textContent = sub;
  document.getElementById('end-trophy').textContent = winTeam ? '🏆' : '🤝';
  document.getElementById('super-over-btn').style.display = winTeam ? 'none' : 'block';
  document.getElementById('super-over-btn').textContent = '⚡ SUPER OVER';

  const wKey = winTeam ? Object.keys(TEAMS).find((k) => TEAMS[k] === winTeam) : null;
  const wLogoImg =
    wKey && TEAM_LOGOS[wKey]
      ? `<img src="${TEAM_LOGOS[wKey]}" style="width:100px;height:100px;object-fit:contain;border-radius:12px;margin-bottom:8px;">`
      : winTeam
      ? `<div style="font-size:64px">${winTeam.logo}</div>`
      : '<div style="font-size:64px">🤝</div>';
  document.getElementById('winner-logo').innerHTML = wLogoImg;

  const logo1 = TEAM_LOGOS[kt1] ? `<img src="${TEAM_LOGOS[kt1]}" style="width:36px;height:36px;object-fit:contain;border-radius:6px;">` : t1.logo;
  const logo2 = TEAM_LOGOS[kt2] ? `<img src="${TEAM_LOGOS[kt2]}" style="width:36px;height:36px;object-fit:contain;border-radius:6px;">` : t2.logo;

  document.getElementById('final-scores').innerHTML = `
    <div class="final-box" style="border:2px solid ${winTeam === t1 ? 'var(--gold)' : 'var(--border)'}">
      <div class="fb-team">${logo1} ${t1.short}</div>
      <div class="fb-score">${i1.runs}/${i1.wickets}</div>
      <div class="fb-overs">${Math.floor(i1.balls / 6)}.${i1.balls % 6} ov</div>
    </div>
    <div class="final-box" style="border:2px solid ${winTeam === t2 ? 'var(--gold)' : 'var(--border)'}">
      <div class="fb-team">${logo2} ${t2.short}</div>
      <div class="fb-score">${i2.runs}/${i2.wickets}</div>
      <div class="fb-overs">${Math.floor(i2.balls / 6)}.${i2.balls % 6} ov</div>
    </div>`;

  window.game3d?.stop?.();
  window.showPage('page-end');
  window.updateNav('stats');
}

export function startSuperOver() {
  matchState.superOverCount++;
  matchState.soRound = matchState.superOverCount;

  const bk1 = matchState.inn[1].batTeamKey;
  const bwk1 = matchState.inn[1].bowlTeamKey;
  const bk2 = matchState.inn[2].batTeamKey;
  const bwk2 = matchState.inn[2].bowlTeamKey;

  const namesFor = (teamKey) => {
    const sel = teamKey === matchState.selTeamA ? matchState.selectedA : matchState.selectedB;
    return sel.map((i) => TEAMS[teamKey].players[i].name);
  };

  const bat1Names = namesFor(bk1);
  const bowl2Names = namesFor(bwk1);
  const bat2Names = namesFor(bk2);
  const bowl1Names = namesFor(bwk2);

  const mkBatStats = (names) => {
    const s = {};
    names.forEach((n) => (s[n] = { r: 0, b: 0, fours: 0, sixes: 0, out: false }));
    return s;
  };
  const mkBowlStats = (names) => {
    const s = {};
    names.forEach((n) => (s[n] = { balls: 0, o: 0, m: 0, r: 0, w: 0 }));
    return s;
  };

  matchState.soInn[matchState.soRound] = {
    1: { runs: 0, wickets: 0, batTeamKey: bk1, bowlTeamKey: bwk1 },
    2: { runs: 0, wickets: 0, batTeamKey: bk2, bowlTeamKey: bwk2 },
  };

  matchState.inSuperOver = true;
  matchState.innings = 1;
  matchState.viewInnings = 1;
  matchState.matchOver = false;
  matchState.freeHit = false;
  matchState.totalOvers = 1;

  const soPlayerRoles = {};
  matchState.selectedA.forEach((i) => (soPlayerRoles[TEAMS[matchState.selTeamA].players[i].name] = TEAMS[matchState.selTeamA].players[i].role));
  matchState.selectedB.forEach((i) => (soPlayerRoles[TEAMS[matchState.selTeamB].players[i].name] = TEAMS[matchState.selTeamB].players[i].role));

  const validBowlerSO1 = bowl2Names.find((n) => ['BOWL', 'ALL'].includes(soPlayerRoles[n]));
  const validBowlerSO2 = bowl1Names.find((n) => ['BOWL', 'ALL'].includes(soPlayerRoles[n]));

  matchState.inn[1] = {
    runs: 0,
    wickets: 0,
    balls: 0,
    allBalls: [],
    batTeamKey: bk1,
    bowlTeamKey: bwk1,
    batting: [...bat1Names],
    bowling: [...bowl2Names],
    playerRoles: { ...soPlayerRoles },
    batStats: mkBatStats(bat1Names),
    bowlStats: mkBowlStats(bowl2Names),
    striker: bat1Names[0],
    nonStriker: bat1Names[1],
    bowler: validBowlerSO1 || bowl2Names[0],
    bowlerHistory: {},
    partnership: { runs: 0, balls: 0 },
  };
  matchState.inn[2] = {
    runs: 0,
    wickets: 0,
    balls: 0,
    allBalls: [],
    batTeamKey: bk2,
    bowlTeamKey: bwk2,
    batting: [...bat2Names],
    bowling: [...bowl1Names],
    playerRoles: { ...soPlayerRoles },
    batStats: mkBatStats(bat2Names),
    bowlStats: mkBowlStats(bowl1Names),
    striker: bat2Names[0],
    nonStriker: bat2Names[1],
    bowler: validBowlerSO2 || bowl1Names[0],
    bowlerHistory: {},
    partnership: { runs: 0, balls: 0 },
  };

  window.showPage('page-match');
  window.updateNav('score');
  const t1 = $cl('tab-inn1', ['add', 'on']);
  if (t1) t1.textContent = 'SO INN 1';
  const t2 = $cl('tab-inn2', ['remove', 'on']);
  if (t2) t2.textContent = 'SO INN 2';

  renderAll();
  populateSelects();
  if (matchState.playMode !== 'manual') {
    window.game3d?.startMatchSession?.();
  }
}

export function endSuperOver() {
  const si1 = matchState.inn[1];
  const si2 = matchState.inn[2];
  const soTarget = si1.runs + 1;

  matchState.soInn[matchState.soRound][1].runs = si1.runs;
  matchState.soInn[matchState.soRound][1].wickets = si1.wickets;
  matchState.soInn[matchState.soRound][2].runs = si2.runs;
  matchState.soInn[matchState.soRound][2].wickets = si2.wickets;

  const t1 = TEAMS[si1.batTeamKey];
  const t2 = TEAMS[si2.batTeamKey];
  let soWinner = null;
  let soSub = '';

  if (si2.runs >= soTarget) {
    soWinner = t2;
    soSub = `won the Super Over by ${2 - si2.wickets} wicket${2 - si2.wickets !== 1 ? 's' : ''}!`;
  } else if (si2.runs < si1.runs) {
    soWinner = t1;
    soSub = `won the Super Over by ${si1.runs - si2.runs} run${si1.runs - si2.runs !== 1 ? 's' : ''}!`;
  } else {
    soSub = 'Super Over Tied! Another one!';
  }

  matchState.inSuperOver = false;
  matchState.matchOver = true;
  matchState.totalOvers = parseInt(document.getElementById('total-overs')?.value, 10) || 5;

  const histDiv = document.getElementById('super-over-history');
  histDiv.style.display = 'block';
  let histHTML = '';
  for (let r = 1; r <= matchState.soRound; r++) {
    const s1 = matchState.soInn[r][1];
    const s2 = matchState.soInn[r][2];
    const tn1 = TEAMS[s1.batTeamKey];
    const tn2 = TEAMS[s2.batTeamKey];
    histHTML += `
      <div class="so-label">⚡ SUPER OVER ${matchState.soRound > 1 ? r : ''}</div>
      <div class="so-scores">
        <div class="so-box"><div class="so-team">${tn1.short}</div><div class="so-runs">${s1.runs}/${s1.wickets}</div></div>
        <div class="so-box"><div class="so-team">${tn2.short}</div><div class="so-runs">${s2.runs}/${s2.wickets}</div></div>
      </div>`;
  }
  histDiv.innerHTML = histHTML;

  document.getElementById('end-trophy').textContent = soWinner ? '🏆' : '🤝';
  document.getElementById('end-winner').textContent = soWinner ? soWinner.short : 'TIED AGAIN!';
  document.getElementById('end-sub').textContent = soSub;

  const wKey = soWinner ? Object.keys(TEAMS).find((k) => TEAMS[k] === soWinner) : null;
  document.getElementById('winner-logo').innerHTML =
    wKey && TEAM_LOGOS[wKey]
      ? `<img src="${TEAM_LOGOS[wKey]}" style="width:100px;height:100px;object-fit:contain;border-radius:12px;margin-bottom:8px;">`
      : soWinner
      ? `<div style="font-size:64px">${soWinner.logo}</div>`
      : '<div style="font-size:64px">🤝</div>';

  document.getElementById('super-over-btn').style.display = soWinner ? 'none' : 'block';
  document.getElementById('super-over-btn').textContent = '⚡ ANOTHER SUPER OVER';

  window.game3d?.stop?.();
  window.showPage('page-end');
  window.updateNav('stats');
}

window.addBall = addBall;
window.recordBallOutcome = recordBallOutcome;
window.startSuperOver = startSuperOver;
window.endMatch = endMatch;
