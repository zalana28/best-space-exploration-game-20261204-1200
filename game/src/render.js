// Canvas rendering for Starlight Survey: starfield, the Kestrel star, planets
// with banded surfaces, the home station, the ship, and the nav line. The
// camera follows the ship; the world is far bigger than one screen.

export function drawWorld(ctx, view, system, ship, target, scan) {
  const W = 1280;
  const H = 720;
  ctx.clearRect(0, 0, W, H);

  // Deep-space backdrop.
  const bg = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 900);
  bg.addColorStop(0, '#0a1230');
  bg.addColorStop(0.55, '#060a1c');
  bg.addColorStop(1, '#03040c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const camX = ship.x - W / 2;
  const camY = ship.y - H / 2;
  const toScreen = (x, y) => [x - camX, y - camY];

  drawStars(ctx, system.stars, camX, camY, view.time);
  drawStar(ctx, toScreen, system.star, view.time);
  drawStation(ctx, toScreen, system.station, view.time);
  for (const planet of system.planets) drawPlanet(ctx, toScreen, planet, view, target);
  drawNavLine(ctx, toScreen, ship, target);
  drawTrail(ctx, toScreen, ship);
  drawShip(ctx, toScreen, ship, view.time);
  if (scan.active) drawScanRing(ctx, toScreen, scan);
}

function drawStars(ctx, stars, camX, camY, time) {
  for (const s of stars) {
    const x = (((s.x - camX * 0.25) % 2600) + 2600) % 2600 - 660;
    const y = (((s.y - camY * 0.25) % 1800) + 1800) % 1800 - 540;
    const a = 0.45 + 0.4 * Math.sin(time * 1.4 + s.tw);
    ctx.globalAlpha = a;
    ctx.fillStyle = s.warm ? '#ffe9b0' : '#dfe8ff';
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, toScreen, star, time) {
  const [x, y] = toScreen(star.x, star.y);
  if (x < -360 || x > 1640 || y < -360 || y > 1080) return; // off-screen: skip the glow
  const glow = ctx.createRadialGradient(x, y, 10, x, y, star.radius * 3.4);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.85)');
  glow.addColorStop(0.35, 'rgba(255, 170, 60, 0.28)');
  glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, star.radius * 3.4, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(x - 18, y - 18, 8, x, y, star.radius);
  body.addColorStop(0, '#fff3c9');
  body.addColorStop(0.6, '#ffc95e');
  body.addColorStop(1, '#ff9a2a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, star.radius, 0, Math.PI * 2);
  ctx.fill();
  // Slow solar flares.
  ctx.strokeStyle = 'rgba(255, 200, 100, 0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = time * 0.25 + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * star.radius * 0.9, y + Math.sin(a) * star.radius * 0.9);
    ctx.lineTo(x + Math.cos(a) * star.radius * 1.25, y + Math.sin(a) * star.radius * 1.25);
    ctx.stroke();
  }
  label(ctx, x, y + star.radius + 20, 'KESTREL · G-CLASS STAR', '#ffd27a');
}

function drawStation(ctx, toScreen, station, time) {
  const [x, y] = toScreen(station.x, station.y);
  if (x < -80 || x > 1360 || y < -80 || y > 800) return; // off-screen: skip
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.35);
  ctx.strokeStyle = '#7fe3c0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-station.radius - 12, 0);
  ctx.lineTo(station.radius + 12, 0);
  ctx.moveTo(0, -station.radius - 12);
  ctx.lineTo(0, station.radius + 12);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#7fe3c0';
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, x, y + station.radius + 22, 'KESTREL GATE · DOCK TO REFUEL', '#7fe3c0');
}

function drawPlanet(ctx, toScreen, planet, view, target) {
  const [x, y] = toScreen(planet.x, planet.y);
  const r = planet.radius;
  if (x < -r - 90 || x > 1280 + r + 90 || y < -r - 90 || y > 720 + r + 90) return; // off-screen: skip
  const [c0, c1, c2] = planet.colors;
  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  body.addColorStop(0, c2);
  body.addColorStop(0.55, c0);
  body.addColorStop(1, c1);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands and craters, fixed per planet so they never shimmer.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = c1;
  for (let i = 0; i < 4; i++) {
    const by = y - r + ((i + 0.5) * r * 2) / 4;
    ctx.fillRect(x - r, by - r * 0.09, r * 2, r * 0.18);
  }
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = '#000000';
  const craters = [[-0.3, 0.2, 0.16], [0.35, -0.25, 0.12], [0.1, 0.45, 0.1]];
  for (const [cx, cy, cr] of craters) {
    ctx.beginPath();
    ctx.arc(x + cx * r, y + cy * r, cr * r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Atmosphere rim.
  ctx.strokeStyle = 'rgba(200, 220, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
  ctx.stroke();

  const charted = view.charted.has(planet.id);
  label(ctx, x, y + r + 20, planet.name.toUpperCase(), '#ffffff');
  label(ctx, x, y + r + 38, charted ? '✓ BEACON CHARTED' : `◇ ${planet.site.name.toUpperCase()} — UNCHARTED`, charted ? '#7fe3c0' : '#ffd27a');
  if (target && target.planetId === planet.id) {
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(x, y, r + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawNavLine(ctx, toScreen, ship, target) {
  if (!target) return;
  const [x1, y1] = toScreen(ship.x, ship.y);
  const [x2, y2] = toScreen(target.x, target.y);
  ctx.strokeStyle = 'rgba(255, 210, 122, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  const d = Math.hypot(target.x - ship.x, target.y - ship.y);
  label(ctx, (x1 + x2) / 2, (y1 + y2) / 2 - 10, `${Math.round(d)} km`, '#ffd27a');
}

function drawTrail(ctx, toScreen, ship) {
  if (ship.trail.length < 2) return;
  ctx.strokeStyle = 'rgba(127, 227, 192, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ship.trail.forEach((p, i) => {
    const [x, y] = toScreen(p.x, p.y);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function drawShip(ctx, toScreen, ship, time) {
  const [x, y] = toScreen(ship.x, ship.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    flame.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#8fb8ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScanRing(ctx, toScreen, scan) {
  const [x, y] = toScreen(scan.x, scan.y);
  ctx.strokeStyle = `rgba(127, 227, 192, ${0.9 - scan.progress * 0.5})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, scan.radius + 8 + scan.progress * 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127, 227, 192, 0.5)';
  ctx.beginPath();
  ctx.arc(x, y, scan.radius * scan.progress, 0, Math.PI * 2);
  ctx.stroke();
}

function label(ctx, x, y, text, color) {
  ctx.font = '700 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(3, 5, 14, 0.7)';
  const w = ctx.measureText(text).width;
  ctx.fillRect(x - w / 2 - 5, y - 10, w + 10, 16);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 2);
}
