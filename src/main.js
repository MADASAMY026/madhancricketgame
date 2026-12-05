import '../css/style.css';
import '../css/match.css';
import '../css/auth.css';
import '../css/game3d.css';

import './modules/firebase.js';
import './modules/auth.js';
import './modules/runRate.js';
import './modules/pointsTable.js';
import './modules/playerStats.js';
import './modules/liveScore.js';
import './modules/aiCommentary.js';
import './modules/stats.js';
import './modules/scoring.js';
import './modules/match.js';
import './modules/ui.js';
import './modules/features.js';
import { game3d } from './game3d/CricketGame3D.js';
import { multiplayerSync } from './game3d/MultiplayerSync.js';
import { matchState } from './state/matchState.js';
import { startMatch } from './modules/match.js';

window.createPvPRoom = async () => {
  const statusEl = document.getElementById('pvp-status');
  try {
    if (!matchState.selTeamA || !matchState.selTeamB) {
      if (statusEl) statusEl.textContent = 'Pick Team A and Team B first!';
      return;
    }
    matchState.totalOvers = parseInt(document.getElementById('total-overs')?.value, 10) || 5;
    if (statusEl) statusEl.textContent = 'Creating room...';
    const code = await multiplayerSync.createRoom();
    if (statusEl) statusEl.textContent = `Room Code: ${code} — Share with friend & wait...`;
    multiplayerSync.onGuestJoined = (data) => {
      if (statusEl) statusEl.textContent = `${data.guestName || 'Friend'} joined! Starting 3D match...`;
      window.autoPickBothXI && window.autoPickBothXI();
      matchState.tossWinner = matchState.selTeamA;
      matchState.batChoice = 'bat';
      setTimeout(() => startMatch(), 700);
    };
  } catch (err) {
    if (statusEl) statusEl.textContent = err.message || 'Could not create room';
  }
};

window.joinPvPRoom = async () => {
  const statusEl = document.getElementById('pvp-status');
  const code = document.getElementById('pvp-code-input')?.value;
  try {
    if (statusEl) statusEl.textContent = 'Joining room...';
    const data = await multiplayerSync.joinRoom(code);
    if (statusEl) statusEl.textContent = `Joined ${data.hostName || 'Host'}! Starting 3D match...`;
    setTimeout(() => startMatch(), 600);
  } catch (err) {
    if (statusEl) statusEl.textContent = err.message || 'Could not join room';
  }
};

window.game3d = game3d;
