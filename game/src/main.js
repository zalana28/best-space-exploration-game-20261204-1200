// Starlight Survey — boot: wires the title screen, keyboard, mouse and the
// ?shot= staging hooks the screenshot run uses. The game itself needs no
// staging to play; the hooks only preset a state and let one frame render.

import { Game } from './game.js';

const canvas = document.getElementById('space');
const game = new Game(canvas);
window.__game = game;

const hud = document.getElementById('hud');
const logPanel = document.getElementById('log');
const title = document.getElementById('title');
const end = document.getElementById('end');

function showPlaying() {
  title.classList.add('hidden');
  end.classList.add('hidden');
  hud.classList.remove('hidden');
  logPanel.classList.remove('hidden');
}

function showEnd() {
  end.classList.remove('hidden');
}

document.getElementById('start-btn').addEventListener('click', () => {
  game.sfx.ensure();
  game.start();
  showPlaying();
});

document.getElementById('again-btn').addEventListener('click', () => {
  game.start();
  showPlaying();
});

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  game.onKeyDown(e.code);
});
window.addEventListener('keyup', (e) => game.onKeyUp(e.code));
canvas.addEventListener('click', (e) => game.onClick(e.clientX, e.clientY));

// Show the end overlay the moment the phase flips.
const phaseWatcher = setInterval(() => {
  if ((game.phase === 'won' || game.phase === 'lost') && end.classList.contains('hidden')) showEnd();
}, 120);

applyShot(new URLSearchParams(window.location.search).get('shot'));
game.run();

// ---- screenshot staging ----------------------------------------------------
// Each shot presets a real game state, then lets the normal loop render it.
// The title shot never starts the game; the others start it and stage the ship.

function applyShot(shot) {
  if (!shot) return;
  if (shot === 'title') return; // title screen as loaded
  game.start();
  showPlaying();
  const thalassa = game.system.planets.find((p) => p.id === 'thalassa');
  const pyrrhos = game.system.planets.find((p) => p.id === 'pyrrhos');
  const virelle = game.system.planets.find((p) => p.id === 'virelle');

  if (shot === 'explore') {
    // Mid-flight between the Gate and Thalassa, one beacon already charted.
    game.ship.x = 260;
    game.ship.y = -260;
    game.ship.angle = Math.PI * 0.12;
    game.ship.vx = 42;
    game.ship.vy = -14;
    game.target = { x: thalassa.x, y: thalassa.y, planetId: 'thalassa', label: 'Thalassa' };
    game.fuel = 73;
    game.missionSeconds = 252;
    chartBeacon(virelle, 'T+01:48');
    game.log('Course set for Thalassa — Ice Shelf in range soon.', false);
  }

  if (shot === 'discovery') {
    // Parked at Pyrrhos mid-scan, two beacons charted, the log mid-discovery.
    game.ship.x = pyrrhos.x - pyrrhos.radius - 46;
    game.ship.y = pyrrhos.y + 30;
    game.ship.angle = 0;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.target = { x: pyrrhos.x, y: pyrrhos.y, planetId: 'pyrrhos', label: 'Pyrrhos' };
    game.fuel = 58;
    game.missionSeconds = 431;
    chartBeacon(virelle, 'T+01:48');
    chartBeacon(thalassa, 'T+04:12');
    game.scan = { active: true, planet: pyrrhos, progress: 0.62, x: pyrrhos.x, y: pyrrhos.y, radius: pyrrhos.radius };
    game.log('Scanning Magma Vents… Helium-3 signature strong.', false);
  }

  if (shot === 'win') {
    // All five beacons charted: the win screen over a full cargo hold.
    game.missionSeconds = 862;
    const stamps = ['T+02:31', 'T+05:47', 'T+08:12', 'T+11:36', 'T+14:19'];
    game.system.planets.forEach((p, i) => chartBeacon(p, stamps[i]));
    game.fuel = 41;
    game.ship.x = 240;
    game.ship.y = 700;
    game.renderHud(); // refresh the HUD with the final values before the phase flips
    game.phase = 'won';
    game.renderEnd();
    showEnd();
  }
}

// Chart a beacon the way a real scan would, but with a fixed log timestamp so
// the staged shots are reproducible frame for frame.
function chartBeacon(planet, stamp) {
  const site = planet.site;
  game.charted.add(planet.id);
  game.cargo[site.resource] += site.amount;
  const reward = 120 + site.amount * 10;
  game.credits += reward;
  game.logEntries.push({
    t: stamp,
    text: `BEACON CHARTED — ${planet.name}: ${site.name}. +${site.amount} ${site.resource === 'ice' ? 'Water Ice' : site.resource === 'helium3' ? 'Helium-3' : 'Aetherium'}, +${reward} cr.`,
    found: true,
  });
  game.renderLog();
}
