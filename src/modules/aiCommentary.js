import { matchState } from '../state/matchState.js';

let commentaryHistory = [];
const maxHistoryLength = 15;
let voiceEnabled = true;
let voices = [];
let voicesLoaded = false;

function loadVoices() {
  try {
    voices = speechSynthesis.getVoices();
    voicesLoaded = true;
  } catch {
    voicesLoaded = false;
  }
}

function initSpeechSynthesis() {
  if ('speechSynthesis' in window) {
    try {
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    } catch {
      // ignore
    }
  }
}

function speak(text) {
  if (!voiceEnabled) return;
  try {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const cleanText = text.replace(/[^\w\s.,!?'-]/gi, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.05;
    utterance.pitch = 1.0;
    utterance.volume = 0.85;
    if (voicesLoaded && voices.length > 0) {
      const englishVoices = voices.filter((v) => v.lang.toLowerCase().includes('en'));
      if (englishVoices.length > 0) utterance.voice = englishVoices[0];
    }
    speechSynthesis.speak(utterance);
  } catch {
    // ignore speech errors in headless environments
  }
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatSituationTail(inningsNum) {
  const s = matchState.inn[inningsNum];
  if (!s) return '';
  const maxBalls = (matchState.inSuperOver ? 1 : matchState.totalOvers) * 6;
  const bl = Math.max(0, maxBalls - s.balls);

  if (inningsNum === 2) {
    const target = matchState.inn[1].runs + 1;
    const need = target - s.runs;
    if (need <= 0) return ' That seals the chase!';
    if (bl <= 6 && need <= 18) return ` ${need} needed off ${bl} ball${bl === 1 ? '' : 's'}!`;
    if (bl > 0 && need / (bl / 6) > 12) return ' Asking rate climbing steeply!';
  }
  return '';
}

export function buildRichCommentary(details) {
  const {
    type, // 'RUN' | 'WICKET' | 'NB' | 'WD' | 'B' | 'LB'
    runs = 0,
    batsman = 'Batsman',
    bowler = 'Bowler',
    innings = 1,
    shotName = '',
    deliveryName = '',
    timing = '',
    dismissal = 'BOWLED',
    isFreeHit = false,
  } = details;

  const deliv = deliveryName ? `${deliveryName} from ${bowler}` : `${bowler} bowls`;
  const shot = shotName ? `${shotName} by ${batsman}` : batsman;
  const batStat = matchState.inn[innings]?.batStats?.[batsman];
  let milestone = '';
  if (batStat) {
    if (batStat.r >= 100 && batStat.r - runs < 100) milestone = ` 💯 CENTURY for ${batsman}! Sensational knock!`;
    else if (batStat.r >= 50 && batStat.r - runs < 50) milestone = ` ⭐ FIFTY up for ${batsman}! Raise the bat!`;
  }

  const tail = formatSituationTail(innings);

  if (type === 'WICKET') {
    if (dismissal === 'CAUGHT') {
      return `${pick([
        `OUT! ${batsman} holes out! Safe hands in the field off ${bowler}!`,
        `CAUGHT! ${shotName || 'Lofted stroke'} goes straight to the fielder! Huge wicket for ${bowler}!`,
      ])}${tail}`;
    }
    if (dismissal === 'LBW') {
      return `LBW! Plumb in front! ${deliv} traps ${batsman} right on the pads!${tail}`;
    }
    if (dismissal === 'RUNOUT') {
      return `RUN OUT! Sharp throw to the stumps and ${batsman} is well short of the crease!${tail}`;
    }
    return `${pick([
      `BOWLED HIM! ${deliv} shatters the timber! ${batsman} has to walk!`,
      `TIMBER! ${bowler} beats ${batsman} all ends up — stumps flying!`,
    ])}${tail}`;
  }

  if (type === 'NB') {
    return `NO BALL! ${bowler} oversteps! ${runs > 0 ? `${runs} off the bat too — ` : ''}FREE HIT coming up next! 🔥`;
  }
  if (type === 'WD') {
    return `WIDE! ${bowler} strays down the channel. ${runs > 0 ? `${1 + runs} extras added.` : 'Extra run to the batting side.'}`;
  }
  if (type === 'B' || type === 'LB') {
    return `${type === 'B' ? 'Byes' : 'Leg byes'}! ${runs} run${runs === 1 ? '' : 's'} stolen while the ball beats the bat.${tail}`;
  }

  if (runs === 6) {
    return `${isFreeHit ? 'FREE HIT MAXIMUM! ' : ''}${pick([
      `SIX! ${shot} sends ${deliveryName || 'that'} sailing over the ropes! 🚀`,
      `MONSTER HIT! ${batsman} nails the ${shotName || 'lofted drive'} — clean into the stands! 💥`,
      `OUT OF THE GROUND! ${timing === 'PERFECT' ? 'Right off the middle! ' : ''}${batsman} deposits ${bowler} for six!`,
    ])}${milestone}${tail}`;
  }

  if (runs === 4) {
    return `${isFreeHit ? 'FREE HIT BOUNDARY! ' : ''}${pick([
      `FOUR! ${shot} pierces the gap — racing across the turf! 🔥`,
      `CRACKING FOUR! ${batsman} times the ${shotName || 'stroke'} to perfection off ${bowler}!`,
      `BOUNDARY! No fielder could cut that ${shotName || 'shot'} off! ✨`,
    ])}${milestone}${tail}`;
  }

  if (runs === 0) {
    return `${pick([
      `Dot ball! ${deliv} beats the outside edge — tight stuff!`,
      `Solid defense from ${batsman}. ${bowler} keeps the pressure on.`,
      `Play and a miss! ${deliv} had ${batsman} probing.`,
    ])}`;
  }

  return `${runs} run${runs === 1 ? '' : 's'}! ${shot} works it into space and they sprint between the wickets.${milestone}${tail}`;
}

export function addCommentary(text, speakNow = true) {
  commentaryHistory.unshift(text);
  if (commentaryHistory.length > maxHistoryLength) commentaryHistory.pop();
  renderCommentary();
  update3DHudCommentary(text);
  if (speakNow) speak(text);
}

function update3DHudCommentary(text) {
  const hudComm = document.getElementById('hud-commentary');
  if (hudComm) hudComm.textContent = text;
}

export function processBallEvent(ballValue, batsman, bowler, innings, extraDetails = {}) {
  const isWicket = ballValue === 'W';
  const isExtra = ballValue === 'NB' || ballValue === 'WD' || ballValue === 'B' || ballValue === 'LB';
  const text = buildRichCommentary({
    type: isWicket ? 'WICKET' : isExtra ? ballValue : 'RUN',
    runs: typeof ballValue === 'number' ? ballValue : extraDetails.runs || 0,
    batsman,
    bowler,
    innings,
    ...extraDetails,
  });
  if (text) addCommentary(text);
  return text;
}

export function processWicket(details = {}) {
  const s = matchState.inn[matchState.innings];
  const text = buildRichCommentary({
    type: 'WICKET',
    batsman: details.batsman || s?.striker || 'Batsman',
    bowler: details.bowler || s?.bowler || 'Bowler',
    innings: matchState.innings,
    dismissal: details.dismissal || 'BOWLED',
    shotName: details.shotName || '',
  });
  addCommentary(text);
  return text;
}

export function processExtra(type, runs = 0, details = {}) {
  const s = matchState.inn[matchState.innings];
  const text = buildRichCommentary({
    type,
    runs,
    batsman: details.batsman || s?.striker || 'Batsman',
    bowler: details.bowler || s?.bowler || 'Bowler',
    innings: matchState.innings,
  });
  addCommentary(text);
  return text;
}

export function renderCommentary() {
  const container = document.getElementById('commentary-container');
  if (!container) return;
  container.innerHTML = commentaryHistory
    .map(
      (text) => `
      <div class="commentary-item">
        <div class="commentary-text">${text}</div>
      </div>`
    )
    .join('');
}

export function initCommentary() {
  commentaryHistory = [];
  const s = matchState.inn[matchState.innings];
  const venue = matchState.selStadium?.name || 'the stadium';
  const welcome = s?.striker
    ? `Welcome to ${venue}! ${s.striker} on strike, ${s.bowler} has the new ball! 🏏`
    : 'Welcome to the match! 🏏';
  addCommentary(welcome, false);
}

export function toggleVoice() {
  voiceEnabled = !voiceEnabled;
  const btn = document.getElementById('voice-toggle-btn');
  if (btn) btn.textContent = voiceEnabled ? '🔊 VOICE ON' : '🔇 VOICE OFF';
  const hudBtn = document.getElementById('hud-voice-btn');
  if (hudBtn) hudBtn.textContent = voiceEnabled ? '🔊' : '🔇';
}

window.aiCommentary = {
  processBallEvent,
  initCommentary,
  addCommentary,
  processWicket,
  processExtra,
  buildRichCommentary,
  toggleVoice,
  getVoiceEnabled: () => voiceEnabled,
};

initSpeechSynthesis();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCommentary);
} else {
  initCommentary();
}
