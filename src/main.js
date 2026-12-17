import { NeonLoopGame } from './game/Game.js';

const container = document.getElementById('canvas-container');
const fxOverlay = document.getElementById('fx-overlay');
const hud = document.getElementById('hud');
const screenStart = document.getElementById('screen-start');
const screenPause = document.getElementById('screen-pause');
const screenGameOver = document.getElementById('screen-gameover');
const eventBanner = document.getElementById('event-banner');

// HUD elements
const hudScore = document.getElementById('hud-score');
const hudBest = document.getElementById('hud-best');
const hudCombo = document.getElementById('hud-combo');
const hudLoop = document.getElementById('hud-loop');
const hudLoopBar = document.getElementById('hud-loop-bar');
const hudSpeed = document.getElementById('hud-speed');
const hudShield = document.getElementById('hud-shield');
const hudChronoPct = document.getElementById('hud-chrono-pct');
const hudChronoFill = document.getElementById('hud-chrono-fill');

// Start / Game Over stats
const startBest = document.getElementById('start-best');
const startMaxLoop = document.getElementById('start-max-loop');
const goScore = document.getElementById('go-score');
const goLoops = document.getElementById('go-loops');
const goCrystals = document.getElementById('go-crystals');
const goBest = document.getElementById('go-best');

let bannerTimeout = null;
let isMuted = false;

function showBanner(text) {
  eventBanner.textContent = text;
  eventBanner.classList.add('show');
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => eventBanner.classList.remove('show'), 1450);
}

const game = new NeonLoopGame(container, {
  onHUDUpdate(data) {
    hudScore.textContent = String(data.score).padStart(6, '0');
    hudBest.textContent = data.best.toLocaleString();
    hudCombo.textContent = `x${data.combo.toFixed(1)}`;
    hudLoop.textContent = String(data.loop).padStart(2, '0');
    hudLoopBar.style.width = `${data.loopProgress.toFixed(1)}%`;
    hudSpeed.textContent = data.speed.toFixed(2);

    hudShield.textContent = data.shield ? 'SHIELD ONLINE' : 'SHIELD DEPLETED';
    hudShield.classList.toggle('active', data.shield);

    const chronoRounded = Math.round(data.chrono);
    hudChronoPct.textContent = `${chronoRounded}%`;
    hudChronoFill.style.width = `${chronoRounded}%`;
  },
  onBanner: showBanner,
  onChronoChange(active) {
    fxOverlay.classList.toggle('chrono-active', active);
  },
  onDamageFlash() {
    fxOverlay.classList.add('damage-flash');
    setTimeout(() => fxOverlay.classList.remove('damage-flash'), 260);
  },
  onPauseChange(paused) {
    screenPause.classList.toggle('hidden', !paused);
  },
  onGameOver(stats) {
    hud.classList.add('hidden');
    screenGameOver.classList.remove('hidden');
    goScore.textContent = stats.score.toLocaleString();
    goLoops.textContent = String(stats.loops);
    goCrystals.textContent = String(stats.crystals);
    goBest.textContent = stats.best.toLocaleString();
  },
});

// Initialize Start Screen Stats
startBest.textContent = game.bestScore.toLocaleString();
startMaxLoop.textContent = String(game.maxLoop).padStart(2, '0');

function launch() {
  screenStart.classList.add('hidden');
  screenPause.classList.add('hidden');
  screenGameOver.classList.add('hidden');
  hud.classList.remove('hidden');
  game.startGame();
}

document.getElementById('btn-start').addEventListener('click', launch);
document.getElementById('btn-retry').addEventListener('click', launch);
document.getElementById('btn-restart-pause').addEventListener('click', launch);
document.getElementById('btn-resume').addEventListener('click', () => game.togglePause());
document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());

const btnMute = document.getElementById('btn-mute');
function toggleMute() {
  isMuted = !isMuted;
  game.setMute(isMuted);
  btnMute.textContent = isMuted ? '🔇' : '🔊';
}
btnMute.addEventListener('click', toggleMute);

// Keyboard Controls
window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  switch (e.code) {
    case 'KeyA':
    case 'ArrowLeft':
      game.keys.left = true;
      break;
    case 'KeyD':
    case 'ArrowRight':
      game.keys.right = true;
      break;
    case 'KeyW':
    case 'ArrowUp':
      game.keys.boost = true;
      break;
    case 'Space':
    case 'ShiftLeft':
    case 'ShiftRight':
      game.keys.chrono = true;
      break;
    case 'KeyP':
    case 'Escape':
      if (game.state === 'PLAYING' || game.state === 'PAUSED') game.togglePause();
      break;
    case 'KeyM':
      toggleMute();
      break;
    case 'Enter':
      if (game.state === 'MENU' || game.state === 'GAMEOVER') launch();
      break;
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyA':
    case 'ArrowLeft':
      game.keys.left = false;
      break;
    case 'KeyD':
    case 'ArrowRight':
      game.keys.right = false;
      break;
    case 'KeyW':
    case 'ArrowUp':
      game.keys.boost = false;
      break;
    case 'Space':
    case 'ShiftLeft':
    case 'ShiftRight':
      game.keys.chrono = false;
      break;
  }
});

// Mouse / Touch Drag Steering (great for mobile & trackpads)
let dragging = false;
let dragOriginX = 0;

window.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  dragging = true;
  dragOriginX = e.clientX;
});

window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const delta = (e.clientX - dragOriginX) / 90;
  game.pointerSteer = Math.max(-1.35, Math.min(1.35, delta));
});

const stopDrag = () => {
  dragging = false;
  game.pointerSteer = 0;
};
window.addEventListener('pointerup', stopDrag);
window.addEventListener('pointercancel', stopDrag);
