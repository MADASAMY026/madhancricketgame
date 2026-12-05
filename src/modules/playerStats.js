import { TEAMS } from '../data/teams.js';

let playerStatsData = {};

export function loadPlayerStats() {
  const saved = localStorage.getItem('iplPlayerStats');
  if (saved) {
    const parsed = JSON.parse(saved);
    const firstTeamPlayers = Object.values(TEAMS)[0].players.map((p) => p.name);
    if (firstTeamPlayers.some((n) => parsed[n])) {
      playerStatsData = parsed;
      return;
    }
  }
  initPlayerStats();
}

export function initPlayerStats() {
  Object.keys(TEAMS).forEach((teamKey) => {
    TEAMS[teamKey].players.forEach((player) => {
      if (!playerStatsData[player.name]) {
        playerStatsData[player.name] = {
          name: player.name,
          team: teamKey,
          role: player.role,
          matches: 0,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          highestScore: 0,
          centuries: 0,
          halfCenturies: 0,
          wickets: 0,
          ballsBowled: 0,
          runsConceded: 0,
          bestBowling: '0/0',
          fiveWickets: 0,
          catches: 0,
          stumpings: 0,
        };
      }
    });
  });
  savePlayerStats();
}

export function savePlayerStats() {
  localStorage.setItem('iplPlayerStats', JSON.stringify(playerStatsData));
}

export function updatePlayerStatsAfterMatch(inn1, inn2) {
  const processInnings = (inn) => {
    if (!inn) return;
    Object.keys(inn.batStats || {}).forEach((playerName) => {
      const stats = inn.batStats[playerName];
      const rec = playerStatsData[playerName];
      if (!rec) return;
      if (stats.b > 0 || stats.out) rec.matches += 1;
      rec.runs += stats.r;
      rec.balls += stats.b;
      rec.fours += stats.fours || 0;
      rec.sixes += stats.sixes || 0;
      if (stats.r > rec.highestScore) rec.highestScore = stats.r;
      if (stats.r >= 100) rec.centuries += 1;
      else if (stats.r >= 50) rec.halfCenturies += 1;
    });

    Object.keys(inn.bowlStats || {}).forEach((playerName) => {
      const stats = inn.bowlStats[playerName];
      const rec = playerStatsData[playerName];
      if (!rec || (stats.balls === 0 && stats.o === 0)) return;
      rec.wickets += stats.w;
      rec.ballsBowled += stats.balls;
      rec.runsConceded += stats.r;
      const [currW, currR] = rec.bestBowling.split('/').map(Number);
      if (stats.w > currW || (stats.w === currW && stats.r < currR)) {
        rec.bestBowling = `${stats.w}/${stats.r}`;
      }
      if (stats.w >= 5) rec.fiveWickets += 1;
    });
  };

  processInnings(inn1);
  processInnings(inn2);
  savePlayerStats();
}

export function getTopRunScorers(limitCount = 10) {
  return Object.values(playerStatsData)
    .sort((a, b) => b.runs - a.runs)
    .slice(0, limitCount);
}

export function getTopWicketTakers(limitCount = 10) {
  return Object.values(playerStatsData)
    .sort((a, b) => b.wickets - a.wickets)
    .slice(0, limitCount);
}

export function getStrikeRate(playerName) {
  const p = playerStatsData[playerName];
  if (!p || p.balls === 0) return '0.00';
  return ((p.runs / p.balls) * 100).toFixed(2);
}

export function getEconomyRate(playerName) {
  const p = playerStatsData[playerName];
  if (!p || p.ballsBowled === 0) return '0.00';
  const overs = p.ballsBowled / 6;
  return (p.runsConceded / overs).toFixed(2);
}

export function renderPlayerStatsPage() {
  const container = document.getElementById('player-stats-container');
  if (!container) return;

  const topRunScorers = getTopRunScorers(10);
  const topWicketTakers = getTopWicketTakers(10);

  container.innerHTML = `
    <div class="stats-tabs">
      <button class="stats-tab active" onclick="window.playerStats.showTab('batting', this)">🏏 BATTING</button>
      <button class="stats-tab" onclick="window.playerStats.showTab('bowling', this)">🎳 BOWLING</button>
      <button class="stats-tab" onclick="window.playerStats.showTab('all', this)">📊 ALL PLAYERS</button>
    </div>

    <div id="stats-batting" class="stats-panel active">
      <div class="stats-section-title">🏆 TOP RUN SCORERS</div>
      <table class="stats-table">
        <thead>
          <tr><th>RANK</th><th>PLAYER</th><th>TEAM</th><th>RUNS</th><th>HS</th><th>SR</th><th>4s</th><th>6s</th></tr>
        </thead>
        <tbody>
          ${topRunScorers
            .map(
              (p, i) => `
            <tr class="${i < 3 ? 'top-player' : ''}">
              <td><span class="rank-badge rank-${i + 1}">${i + 1}</span></td>
              <td>
                <div class="player-cell">
                  <div class="player-avatar">${p.name.charAt(0)}</div>
                  <div class="player-info">
                    <div class="player-name">${p.name}</div>
                    <div class="player-role">${p.role}</div>
                  </div>
                </div>
              </td>
              <td><div class="team-badge" style="background:${TEAMS[p.team]?.color || '#666'}">${TEAMS[p.team]?.short || '—'}</div></td>
              <td class="stat-highlight">${p.runs}</td>
              <td>${p.highestScore}</td>
              <td>${getStrikeRate(p.name)}</td>
              <td>${p.fours}</td>
              <td>${p.sixes}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>

    <div id="stats-bowling" class="stats-panel">
      <div class="stats-section-title">🎯 TOP WICKET TAKERS</div>
      <table class="stats-table">
        <thead>
          <tr><th>RANK</th><th>PLAYER</th><th>TEAM</th><th>WKTS</th><th>BEST</th><th>ECO</th><th>5WI</th></tr>
        </thead>
        <tbody>
          ${topWicketTakers
            .map(
              (p, i) => `
            <tr class="${i < 3 ? 'top-player' : ''}">
              <td><span class="rank-badge rank-${i + 1}">${i + 1}</span></td>
              <td>
                <div class="player-cell">
                  <div class="player-avatar">${p.name.charAt(0)}</div>
                  <div class="player-info">
                    <div class="player-name">${p.name}</div>
                    <div class="player-role">${p.role}</div>
                  </div>
                </div>
              </td>
              <td><div class="team-badge" style="background:${TEAMS[p.team]?.color || '#666'}">${TEAMS[p.team]?.short || '—'}</div></td>
              <td class="stat-highlight">${p.wickets}</td>
              <td>${p.bestBowling}</td>
              <td>${getEconomyRate(p.name)}</td>
              <td>${p.fiveWickets}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>

    <div id="stats-all" class="stats-panel">
      <div class="stats-section-title">📋 ALL PLAYERS</div>
      <div class="player-search">
        <input type="text" id="player-search-input" placeholder="Search player..." oninput="window.playerStats.filterPlayers()">
      </div>
      <table class="stats-table" id="all-players-table">
        <thead>
          <tr><th>PLAYER</th><th>TEAM</th><th>ROLE</th><th>RUNS</th><th>WKTS</th><th>4s</th><th>6s</th></tr>
        </thead>
        <tbody id="all-players-body">
          ${Object.values(playerStatsData)
            .map(
              (p) => `
            <tr class="player-row" data-name="${p.name.toLowerCase()}">
              <td>
                <div class="player-cell">
                  <div class="player-avatar">${p.name.charAt(0)}</div>
                  <div class="player-name">${p.name}</div>
                </div>
              </td>
              <td><div class="team-badge" style="background:${TEAMS[p.team]?.color || '#666'}">${TEAMS[p.team]?.short || '—'}</div></td>
              <td>${p.role}</td>
              <td>${p.runs}</td>
              <td>${p.wickets}</td>
              <td>${p.fours}</td>
              <td>${p.sixes}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>

    <button class="next-btn" onclick="window.playerStats.resetStats()" style="margin-top:20px;background:var(--red);">🔄 RESET PLAYER STATS</button>
  `;
}

window.playerStats = {
  loadPlayerStats,
  initPlayerStats,
  savePlayerStats,
  updatePlayerStatsAfterMatch,
  getTopRunScorers,
  getTopWicketTakers,
  getStrikeRate,
  getEconomyRate,
  renderPlayerStatsPage,
  showTab: (tab, btn) => {
    document.querySelectorAll('.stats-tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.stats-panel').forEach((p) => p.classList.remove('active'));
    if (btn) btn.classList.add('active');
    document.getElementById(`stats-${tab}`)?.classList.add('active');
  },
  filterPlayers: () => {
    const search = document.getElementById('player-search-input')?.value.toLowerCase() || '';
    document.querySelectorAll('.player-row').forEach((row) => {
      const name = row.getAttribute('data-name') || '';
      row.style.display = name.includes(search) ? '' : 'none';
    });
  },
  resetStats: () => {
    if (confirm('Are you sure you want to reset all player statistics?')) {
      playerStatsData = {};
      initPlayerStats();
      renderPlayerStatsPage();
    }
  },
};

loadPlayerStats();
