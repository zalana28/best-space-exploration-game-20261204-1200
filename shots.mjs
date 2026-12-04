// Screenshot + playtest driver for Starlight Survey (dev helper, not part of
// the submitted game). Serves game/ on a scratch port, opens it in headless
// Playwright Chromium at 1280x720, takes the four staged screenshots as JPEGs
// (each must stay under 256 KiB), then playtests the real flow: start the game,
// fly with keys, click a planet to set a course, and confirm the log updates.
// Usage: node shots.mjs [--port 8901]   (exits non-zero on any failure)

import { spawn } from 'node:child_process';
import { existsSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/.dev-browser/node_modules/playwright');

const here = fileURLToPath(new URL('.', import.meta.url));
const entryDir = here;
const port = Number(process.argv.find((a) => a.startsWith('--port='))?.slice(7) ?? 8901);
const base = `http://localhost:${port}`;

const SHOTS = [
  { name: '1-title.jpg', shot: 'title' },
  { name: '2-explore.jpg', shot: 'explore' },
  { name: '3-discovery.jpg', shot: 'discovery' },
  { name: '4-win.jpg', shot: 'win' },
];

const errors = [];
const failedRequests = [];

async function main() {
  const server = spawn(process.execPath, [join(entryDir, 'serve.ts'), String(port)], {
    cwd: entryDir,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverOut = '';
  server.stdout.on('data', (d) => { serverOut += d; });
  server.stderr.on('data', (d) => { serverOut += d; });
  try {
    await waitForServer();
    const browser = await chromium.launch({
      executablePath: '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell',
    });
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      page.on('requestfailed', (r) => failedRequests.push(`${r.url()} :: ${r.failure()?.errorText}`));

      for (const s of SHOTS) {
        await page.goto(`${base}/?shot=${s.shot}`, { waitUntil: 'load' });
        await page.waitForTimeout(900);
        const buf = await page.screenshot({ type: 'jpeg', quality: 82 });
        writeFileSync(join(entryDir, 'screenshots', s.name), buf);
        const size = statSync(join(entryDir, 'screenshots', s.name)).size;
        console.log(`${s.name}: ${size} bytes${size > 262144 ? '  *** OVER 256 KiB ***' : ''}`);
        if (size > 262144) errors.push(`${s.name} over 256 KiB (${size})`);
      }

      await playtest(page);
    } finally {
      await browser.close();
    }
  } finally {
    server.kill();
  }

  console.log(`console errors: ${errors.length}`, errors);
  console.log(`failed requests: ${failedRequests.length}`, failedRequests);
  if (errors.length || failedRequests.length) process.exitCode = 1;
  else console.log('SHOTS + PLAYTEST OK');
}

async function waitForServer() {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/index.html`);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('server did not come up');
}

async function playtest(page) {
  await page.goto(`${base}/`, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  // Title screen visible; start the game with a real click.
  const titleVisible = await page.isVisible('#title');
  console.log('playtest: title visible =', titleVisible);
  if (!titleVisible) throw new Error('title screen not visible');
  await page.click('#start-btn');
  await page.waitForTimeout(600);
  // #hud itself is a zero-size wrapper (its panels are absolutely positioned),
  // so visibility is checked on a child panel, not the wrapper.
  const hudVisible = await page.isVisible('#panel-ship');
  console.log('playtest: HUD visible after start =', hudVisible);
  if (!hudVisible) throw new Error('HUD not visible after start');

  // Fly with the keyboard: thrust forward for 2 seconds.
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(2000);
  await page.keyboard.up('KeyW');
  const fuelAfterThrust = await page.textContent('#fuel-num');
  console.log('playtest: fuel after thrust =', fuelAfterThrust);

  // Click Thalassa on the map to set a course (screen coords: the ship starts
  // near the Gate; Thalassa sits up-right of the ship at this zoom).
  const state1 = await page.evaluate(() => {
    const g = window.__game;
    return { x: g.ship.x, y: g.ship.y, fuel: g.fuel, phase: g.phase };
  });
  console.log('playtest: ship state after thrust =', JSON.stringify(state1));
  if (state1.phase !== 'flying') throw new Error('phase is not flying after start');

  // Thalassa starts off-screen, so first set a waypoint in its direction.
  // Screen (950,180) is free of HUD panels and points up-right toward
  // Thalassa; from there the planet itself is on screen and clickable.
  await page.mouse.click(950, 180);
  await page.waitForTimeout(400);
  const waypointName = await page.textContent('#target-name');
  console.log('playtest: nav target after waypoint click =', waypointName);
  if (waypointName !== 'Waypoint') throw new Error(`waypoint click failed (got ${waypointName})`);
  await page.waitForFunction(() => {
    const g = window.__game;
    return g.target && Math.hypot(g.target.x - g.ship.x, g.target.y - g.ship.y) < 80;
  }, undefined, { timeout: 45000 });
  console.log('playtest: reached waypoint');

  // Now Thalassa is on screen: click it to set a course.
  const target = await page.evaluate(() => {
    const g = window.__game;
    const p = g.system.planets.find((x) => x.id === 'thalassa');
    return { sx: p.x - g.ship.x + 640, sy: p.y - g.ship.y + 360 };
  });
  await page.mouse.click(target.sx, target.sy);
  await page.waitForTimeout(400);
  const navName = await page.textContent('#target-name');
  console.log('playtest: nav target after click =', navName);
  if (navName !== 'Thalassa') throw new Error(`click did not target Thalassa (got ${navName})`);

  // Let the autopilot fly toward Thalassa; the scan should trigger in range
  // and the log must gain a BEACON CHARTED entry.
  await page.waitForFunction(() => {
    const g = window.__game;
    return g.charted.has('thalassa');
  }, undefined, { timeout: 60000 });
  const state2 = await page.evaluate(() => {
    const g = window.__game;
    return {
      charted: [...g.charted],
      log: g.logEntries.map((e) => e.text),
      fuel: Math.round(g.fuel),
      phase: g.phase,
    };
  });
  console.log('playtest: after autopilot =', JSON.stringify(state2));
  if (!state2.log.some((t) => t.includes('BEACON CHARTED'))) {
    throw new Error('discovery log has no BEACON CHARTED entry');
  }
  console.log('playtest: live click + fly + scan + log — OK');
}

main().catch((e) => {
  console.error('shots driver failed:', e);
  process.exitCode = 1;
});
