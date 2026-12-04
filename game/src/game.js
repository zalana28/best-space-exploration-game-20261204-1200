// Starlight Survey — game state: flight, scanning, fuel, the discovery log,
// and the win / loss screens. One class owns the loop; the DOM is only a HUD.

import { Ship } from './ship.js';
import { SoundFX } from './audio.js';
import { buildSystem, BEACON_COUNT } from './system.js';
import { drawWorld } from './render.js';

const SCAN_TIME = 2.5;
const SCAN_RANGE_PAD = 70;
const DOCK_RANGE = 110;
const THRUST_FUEL_PER_SEC = 0.9;
const SCAN_FUEL_COST = 2;
const START_FUEL = 100;

export const RESOURCE_NAMES = { ice: 'Water Ice', helium3: 'Helium-3', aetherium: 'Aetherium' };

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.system = buildSystem();
    this.sfx = new SoundFX();
    this.reset();
    this.phase = 'title'; // title | flying | won | lost
    this.time = 0;
    this.lastTick = 0;
    this.bannerTimer = 0;
    this.scanTickTimer = 0;
    this.lowFuelWarned = false;
    this.strandedTimer = 0;
  }

  reset() {
    const s = this.system.station;
    this.ship = new Ship(s.x + 90, s.y + 60);
    this.fuel = START_FUEL;
    this.cargo = { ice: 0, helium3: 0, aetherium: 0 };
    this.credits = 0;
    this.charted = new Set();
    this.logEntries = [];
    this.target = null;
    this.scan = { active: false, planet: null, progress: 0, x: 0, y: 0, radius: 0 };
    this.missionSeconds = 0;
    this.keys = {};
    this.mouse = { x: 0, y: 0 };
    this.lowFuelWarned = false;
    this.strandedTimer = 0;
    this.bannerTimer = 0;
  }

  start() {
    this.reset();
    this.phase = 'flying';
    this.log('Survey launched from Kestrel Gate.', false);
    this.log('Chart all 5 beacons. Dock at the Gate to refuel.', false);
  }

  // ---- mission clock & log -------------------------------------------------

  clockText() {
    const total = Math.floor(this.missionSeconds);
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    return `T+${mm}:${ss}`;
  }

  log(text, found) {
    this.logEntries.push({ t: this.clockText(), text, found: !!found });
    if (this.logEntries.length > 40) this.logEntries.shift();
    this.renderLog();
  }

  // ---- input ---------------------------------------------------------------

  onKeyDown(code) {
    if (code === 'KeyM') {
      const muted = this.sfx.toggleMute();
      this.showBanner(muted ? 'SOUND OFF' : 'SOUND ON');
      return;
    }
    if (this.phase === 'flying') {
      this.keys[code] = true;
      if (code === 'KeyE') this.tryScan();
    }
  }

  onKeyUp(code) {
    this.keys[code] = false;
  }

  onClick(clientX, clientY) {
    if (this.phase !== 'flying') return;
    const rect = this.canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * 1280;
    const sy = ((clientY - rect.top) / rect.height) * 720;
    const wx = sx + this.ship.x - 640;
    const wy = sy + this.ship.y - 360;
    // Nearest planet within a generous click radius wins; otherwise a waypoint.
    let best = null;
    let bestD = 120;
    for (const p of this.system.planets) {
      const d = Math.hypot(p.x - wx, p.y - wy);
      if (d < bestD) { best = p; bestD = d; }
    }
    if (best) {
      this.target = { x: best.x, y: best.y, planetId: best.id, label: best.name };
      this.showBanner(`COURSE SET — ${best.name.toUpperCase()}`);
      this.sfx.blip(660, 0.07, 'sine', 0.05);
    } else {
      this.target = { x: wx, y: wy, planetId: null, label: 'Waypoint' };
    }
    this.scan.active = false;
    this.scan.progress = 0;
  }

  // ---- scanning ------------------------------------------------------------

  nearestPlanetInScanRange() {
    for (const p of this.system.planets) {
      const d = Math.hypot(p.x - this.ship.x, p.y - this.ship.y);
      if (d < p.radius + SCAN_RANGE_PAD) return p;
    }
    return null;
  }

  tryScan() {
    const planet = this.nearestPlanetInScanRange();
    if (!planet) {
      this.showBanner('NOTHING IN SCAN RANGE — FLY CLOSER');
      return;
    }
    if (this.charted.has(planet.id)) {
      this.showBanner(`${planet.name.toUpperCase()} ALREADY CHARTED`);
      return;
    }
    if (this.scan.active && this.scan.planet === planet) return;
    this.scan = { active: true, planet, progress: 0, x: planet.x, y: planet.y, radius: planet.radius };
    this.sfx.scanTick();
  }

  completeScan(planet) {
    const site = planet.site;
    this.charted.add(planet.id);
    this.cargo[site.resource] += site.amount;
    const reward = 120 + site.amount * 10;
    this.credits += reward;
    this.fuel = Math.max(0, this.fuel - SCAN_FUEL_COST);
    this.log(`BEACON CHARTED — ${planet.name}: ${site.name}. +${site.amount} ${RESOURCE_NAMES[site.resource]}, +${reward} cr.`, true);
    this.log(site.note, false);
    this.showBanner(`✦ DISCOVERED — ${planet.name.toUpperCase()} · ${site.name.toUpperCase()}`);
    this.sfx.discovered();
    if (this.charted.size === BEACON_COUNT) this.win();
  }

  // ---- docking & fuel ------------------------------------------------------

  dockedAtGate() {
    const g = this.system.station;
    return Math.hypot(g.x - this.ship.x, g.y - this.ship.y) < DOCK_RANGE;
  }

  // ---- win / loss ----------------------------------------------------------

  win() {
    this.phase = 'won';
    this.sfx.win();
  }

  lose() {
    this.phase = 'lost';
    this.sfx.lose();
  }

  // ---- per-frame update ----------------------------------------------------

  update(dt) {
    this.time += dt;
    if (this.phase !== 'flying') return;
    this.missionSeconds += dt;
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    const manual = this.keys.KeyW || this.keys.ArrowUp || this.keys.KeyA || this.keys.ArrowLeft
      || this.keys.KeyD || this.keys.ArrowRight || this.keys.KeyS || this.keys.ArrowDown;
    let burned = false;

    if (this.keys.KeyA || this.keys.ArrowLeft) this.ship.turn(-1, dt);
    if (this.keys.KeyD || this.keys.ArrowRight) this.ship.turn(1, dt);
    if (this.keys.KeyW || this.keys.ArrowUp) { this.ship.thrust(dt); burned = true; }
    if (this.keys.KeyS || this.keys.ArrowDown) this.ship.brake(dt);
    if (!manual && this.target && this.fuel > 0) {
      this.ship.steerToward(this.target.x, this.target.y, dt);
      if (this.ship.thrusting) burned = true;
    }
    if (burned && this.fuel > 0) {
      this.fuel = Math.max(0, this.fuel - THRUST_FUEL_PER_SEC * dt);
      if (Math.random() < dt * 8) this.sfx.thrust();
    }
    this.ship.step(dt);

    // Docking refuels.
    if (this.dockedAtGate()) {
      if (this.fuel < START_FUEL) {
        this.fuel = Math.min(START_FUEL, this.fuel + 12 * dt);
        if (!this.dockNoteShown) {
          this.dockNoteShown = true;
          this.log('Docked at Kestrel Gate — refuelling.', false);
          this.sfx.docked();
        }
      }
    } else {
      this.dockNoteShown = false;
    }

    // Scanning progresses only while the ship holds still enough, in range.
    if (this.scan.active) {
      const p = this.scan.planet;
      const d = Math.hypot(p.x - this.ship.x, p.y - this.ship.y);
      if (d > p.radius + SCAN_RANGE_PAD + 30) {
        this.scan.active = false;
        this.scan.progress = 0;
        this.showBanner('SCAN LOST — OUT OF RANGE');
      } else {
        this.scan.progress += dt / SCAN_TIME;
        this.scanTickTimer += dt;
        if (this.scanTickTimer > 0.4) { this.scanTickTimer = 0; this.sfx.scanTick(); }
        if (this.scan.progress >= 1) {
          this.scan.active = false;
          this.scan.progress = 0;
          this.completeScan(p);
        }
      }
    } else {
      // Auto-start a scan when parked in range of an uncharted target planet.
      const near = this.nearestPlanetInScanRange();
      if (near && !this.charted.has(near.id) && this.ship.speed() < 26) this.tryScan();
    }

    // Low-fuel warning, once per dip below 20.
    if (this.fuel < 20 && !this.lowFuelWarned) {
      this.lowFuelWarned = true;
      this.log('WARNING — fuel below 20. Return to Kestrel Gate.', false);
      this.showBanner('⚠ LOW FUEL — RETURN TO KESTREL GATE');
      this.sfx.warning();
    }
    if (this.fuel > 30) this.lowFuelWarned = false;

    // Stranded: no fuel and not docked — drift a little, then the mission ends.
    if (this.fuel <= 0 && !this.dockedAtGate()) {
      this.strandedTimer += dt;
      if (this.strandedTimer > 3) {
        this.log('Fuel exhausted. The Wayfarer drifts cold among the stars.', false);
        this.lose();
      }
    } else {
      this.strandedTimer = 0;
    }
  }

  // ---- HUD -----------------------------------------------------------------

  showBanner(text) {
    const el = document.getElementById('banner');
    el.textContent = text;
    el.classList.remove('hidden');
    this.bannerTimer = 3;
  }

  renderLog() {
    const list = document.getElementById('log-list');
    const tail = this.logEntries.slice(-5);
    list.innerHTML = tail.map((e) => `<li class="${e.found ? 'found' : ''}"><span class="t">${e.t}</span>${escapeHtml(e.text)}</li>`).join('');
  }

  renderHud() {
    document.getElementById('fuel-num').textContent = String(Math.round(this.fuel));
    const bar = document.getElementById('fuel-bar');
    bar.style.width = `${Math.max(0, Math.min(100, this.fuel))}%`;
    bar.classList.toggle('low', this.fuel < 25);
    document.getElementById('cargo-ice').textContent = `🧊 ICE ${this.cargo.ice}`;
    document.getElementById('cargo-he3').textContent = `He-3 ${this.cargo.helium3}`;
    document.getElementById('cargo-aeth').textContent = `AETH ${this.cargo.aetherium}`;
    document.getElementById('credits').textContent = `${this.credits} cr`;
    document.getElementById('beacons').textContent = `BEACONS ${this.charted.size} / ${BEACON_COUNT}`;
    document.getElementById('clock').textContent = this.clockText();
    const t = this.target;
    document.getElementById('target-name').textContent = t ? t.label : '— none —';
    let info = 'Click a planet or site to set a course.';
    if (t && t.planetId) {
      const p = this.system.planets.find((x) => x.id === t.planetId);
      const d = Math.round(Math.hypot(p.x - this.ship.x, p.y - this.ship.y));
      info = `${p.kind} · ${p.site.name} · ${d} km away${this.charted.has(p.id) ? ' · charted ✓' : ' · press E to scan when close'}`;
    } else if (t) {
      const d = Math.round(Math.hypot(t.x - this.ship.x, t.y - this.ship.y));
      info = `Waypoint · ${d} km away`;
    }
    document.getElementById('target-info').textContent = info;
    const scanRow = document.getElementById('scan-row');
    scanRow.classList.toggle('hidden', !this.scan.active);
    if (this.scan.active) {
      document.getElementById('scan-bar').style.width = `${Math.round(this.scan.progress * 100)}%`;
    }
    if (this.bannerTimer <= 0) document.getElementById('banner').classList.add('hidden');
  }

  renderEnd() {
    const won = this.phase === 'won';
    document.getElementById('end-kicker').textContent = won ? 'SURVEY COMPLETE' : 'MISSION LOST';
    document.getElementById('end-title').textContent = won ? 'THE REACH IS CHARTED' : 'ADRIFT AMONG THE STARS';
    document.getElementById('end-text').textContent = won
      ? 'All five beacons charted. The Kestrel Reach is on the maps now — and the Wayfarer is coming home rich.'
      : 'Fuel exhausted, far from the Gate. The Wayfarer drifts cold — but the log survives, and the next crew will fly further.';
    document.getElementById('end-stats').innerHTML =
      `<span>⏱ Mission time ${this.clockText()}</span>` +
      `<span>✦ Beacons charted ${this.charted.size} / ${BEACON_COUNT}</span>` +
      `<span>🧊 Ice ${this.cargo.ice} · He-3 ${this.cargo.helium3} · Aetherium ${this.cargo.aetherium}</span>` +
      `<span>💰 Credits earned ${this.credits} cr</span>`;
  }

  // ---- frame ---------------------------------------------------------------

  frame(now) {
    const dt = Math.min(0.05, (now - this.lastTick) / 1000 || 0.016);
    this.lastTick = now;
    this.update(dt);
    drawWorld(this.ctx, { time: this.time, charted: this.charted }, this.system, this.ship, this.target, this.scan);
    if (this.phase === 'flying') this.renderHud();
    if (this.phase === 'won' || this.phase === 'lost') this.renderEnd();
  }

  run() {
    const loop = (now) => {
      this.frame(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
