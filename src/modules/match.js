import { TEAMS, TEAM_LOGOS } from '../data/teams.js';
import { matchState, $cl } from '../state/matchState.js';
import { renderAll, populateSelects } from './stats.js';

export function goToToss() {
  matchState.tossWinner = null;
  matchState.batChoice = null;
  document.getElementById('toss-result').innerHTML = '';
  document.getElementById('toss-choice-section').style.display = 'none';
  document.getElementById('flip-btn').style.display = 'inline-block';
  document.getElementById('toss-start-btn').disabled = true;
  const coin = document.getElementById('coin');
  coin.classList.remove('flipping', 'show-heads', 'show-tails');
  coin.classList.add('show-heads');
  document.getElementById('toss-sub').textContent = `${TEAMS[matchState.selTeamA].short} vs ${TEAMS[matchState.selTeamB].short}`;
  window.showPage('page-toss');
  window.updateNav('home');
}

export function flipCoin() {
  document.getElementById('flip-btn').style.display = 'none';
  const coin = document.getElementById('coin');
  coin.classList.remove('flipping', 'show-heads', 'show-tails');
  void coin.offsetWidth;

  const isHeads = Math.random() < 0.5;
  const winner = Math.random() < 0.5 ? matchState.selTeamA : matchState.selTeamB;
  coin.classList.add('flipping');

  setTimeout(() => {
    coin.classList.remove('flipping');
    coin.classList.add(isHeads ? 'show-heads' : 'show-tails');

    matchState.tossWinner = winner;
    const t = TEAMS[winner];
    const faceText = isHeads ? '🟡 HEADS' : '⚪ TAILS';
    const tossLogoHtml = TEAM_LOGOS[winner]
      ? `<img src="${TEAM_LOGOS[winner]}" style="width:28px;height:28px;object-fit:contain;border-radius:4px;vertical-align:middle;">`
      : t.logo;
    document.getElementById('toss-result').innerHTML = `
      <div style="font-size:20px;color:var(--gold);margin-bottom:6px;">${faceText}</div>
      <div style="font-size:22px;color:var(--green);">${tossLogoHtml} ${t.short} wins the toss!</div>`;
    document.getElementById('toss-winner-text').textContent = `${t.short} elects to:`;
    document.getElementById('toss-choice-section').style.display = 'block';
  }, 1500);
}

export function chooseBatOrBowl(choice, el) {
  matchState.batChoice = choice;
  document.querySelectorAll('.toss-choice').forEach((c) => c.classList.remove('picked'));
  if (el) el.classList.add('picked');
  document.getElementById('toss-start-btn').disabled = false;
}

export function startMatch() {
  if (!matchState.selTeamA || !matchState.selTeamB) return;
  if (!matchState.tossWinner) matchState.tossWinner = matchState.selTeamA;
  if (!matchState.batChoice) matchState.batChoice = 'bat';

  const tossLoser = matchState.tossWinner === matchState.selTeamA ? matchState.selTeamB : matchState.selTeamA;
  let batFirst;
  let bowlFirst;
  if (matchState.batChoice === 'bat') {
    batFirst = matchState.tossWinner;
    bowlFirst = tossLoser;
  } else {
    batFirst = tossLoser;
    bowlFirst = matchState.tossWinner;
  }

  const batTeamKey = batFirst;
  const bowlTeamKey = bowlFirst;
  const batTeam = TEAMS[batTeamKey];
  const bowlTeam = TEAMS[bowlTeamKey];

  const selBatPlayers =
    batTeamKey === matchState.selTeamA
      ? matchState.selectedA.map((i) => batTeam.players[i].name)
      : matchState.selectedB.map((i) => batTeam.players[i].name);
  const selBowlPlayers =
    bowlTeamKey === matchState.selTeamA
      ? matchState.selectedA.map((i) => bowlTeam.players[i].name)
      : matchState.selectedB.map((i) => bowlTeam.players[i].name);

  const playerRoles = {};
  matchState.selectedA.forEach((i) => {
    playerRoles[TEAMS[matchState.selTeamA].players[i].name] = TEAMS[matchState.selTeamA].players[i].role;
  });
  matchState.selectedB.forEach((i) => {
    playerRoles[TEAMS[matchState.selTeamB].players[i].name] = TEAMS[matchState.selTeamB].players[i].role;
  });

  // Inn 1
  const i1 = matchState.inn[1];
  i1.batting = selBatPlayers;
  i1.bowling = selBowlPlayers;
  i1.playerRoles = { ...playerRoles };
  i1.batStats = {};
  selBatPlayers.forEach((n) => (i1.batStats[n] = { r: 0, b: 0, fours: 0, sixes: 0, out: false }));
  i1.bowlStats = {};
  selBowlPlayers.forEach((n) => (i1.bowlStats[n] = { o: 0, m: 0, r: 0, w: 0, balls: 0 }));
  i1.striker = selBatPlayers[0];
  i1.nonStriker = selBatPlayers[1];
  const validBowler1 = selBowlPlayers.find((n) => ['BOWL', 'ALL'].includes(playerRoles[n]));
  i1.bowler = validBowler1 || selBowlPlayers[0];
  i1.runs = 0;
  i1.wickets = 0;
  i1.balls = 0;
  i1.allBalls = [];
  i1.bowlerHistory = {};
  i1.partnership = { runs: 0, balls: 0 };
  i1.batTeamKey = batTeamKey;
  i1.bowlTeamKey = bowlTeamKey;

  // Inn 2
  const i2 = matchState.inn[2];
  i2.batting = [...selBowlPlayers];
  i2.bowling = [...selBatPlayers];
  i2.playerRoles = { ...playerRoles };
  i2.batStats = {};
  selBowlPlayers.forEach((n) => (i2.batStats[n] = { r: 0, b: 0, fours: 0, sixes: 0, out: false }));
  i2.bowlStats = {};
  selBatPlayers.forEach((n) => (i2.bowlStats[n] = { o: 0, m: 0, r: 0, w: 0, balls: 0 }));
  i2.striker = selBowlPlayers[0];
  i2.nonStriker = selBowlPlayers[1];
  const validBowler2 = selBatPlayers.find((n) => ['BOWL', 'ALL'].includes(playerRoles[n]));
  i2.bowler = validBowler2 || selBatPlayers[0];
  i2.runs = 0;
  i2.wickets = 0;
  i2.balls = 0;
  i2.allBalls = [];
  i2.bowlerHistory = {};
  i2.partnership = { runs: 0, balls: 0 };
  i2.batTeamKey = bowlTeamKey;
  i2.bowlTeamKey = batTeamKey;

  matchState.innings = 1;
  matchState.viewInnings = 1;
  matchState.matchOver = false;
  matchState.freeHit = false;
  if (!matchState.userTeamKey) matchState.userTeamKey = matchState.selTeamA;

  const t1 = $cl('tab-inn1', ['add', 'on']);
  if (t1) t1.textContent = '1ST INNINGS';
  const t2 = $cl('tab-inn2', ['remove', 'on']);
  if (t2) t2.textContent = '2ND INNINGS';
  document.getElementById('header-badge').textContent = matchState.playMode === 'manual' ? 'LIVE' : '3D LIVE';

  if (window.addActiveMatchToLiveScores) {
    window.addActiveMatchToLiveScores(
      i1.batTeamKey,
      i2.batTeamKey,
      `${matchState.selStadium.name}, ${matchState.selStadium.city}`,
      i1.striker,
      i1.nonStriker,
      i1.bowler
    );
  }

  window.aiCommentary?.initCommentary?.();

  window.showPage('page-match');
  window.updateNav('score');
  renderAll();
  populateSelects();

  // Toggle 3D Arena visibility vs Manual Scorer
  const arenaWrap = document.getElementById('arena-3d-wrap');
  const manualBox = document.getElementById('ball-entry-box');
  if (matchState.playMode === 'manual') {
    if (arenaWrap) arenaWrap.style.display = 'none';
    if (manualBox) manualBox.style.display = 'block';
    window.game3d?.stop?.();
  } else {
    if (arenaWrap) arenaWrap.style.display = 'block';
    if (manualBox) manualBox.style.display = 'none';
    window.game3d?.startMatchSession?.();
  }
}

window.goToToss = goToToss;
window.flipCoin = flipCoin;
window.chooseBatOrBowl = chooseBatOrBowl;
window.startMatch = startMatch;
