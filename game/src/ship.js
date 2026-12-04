// The survey ship: Newtonian drift with a gentle hand. Thrust costs fuel;
// turning is free. The autopilot steers toward a clicked nav target until the
// pilot takes the stick again.

export class Ship {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.thrusting = false;
    this.trail = [];
  }

  turn(dir, dt) {
    this.angle += dir * 2.6 * dt;
  }

  thrust(dt) {
    const accel = 190;
    this.vx += Math.cos(this.angle) * accel * dt;
    this.vy += Math.sin(this.angle) * accel * dt;
    this.thrusting = true;
  }

  brake(dt) {
    const damp = Math.pow(0.12, dt);
    this.vx *= damp;
    this.vy *= damp;
  }

  // Gentle autopilot: turn toward the target and hold a speed that fits the
  // distance (fast far away, slow up close), braking whenever the ship is
  // moving too fast to stop near the target. That keeps it from circling
  // the target at full speed instead of settling in scan range.
  steerToward(tx, ty, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 26) return true;
    const want = Math.atan2(dy, dx);
    let diff = want - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = Math.max(-1, Math.min(1, diff * 2.4));
    this.angle += turn * 2.6 * dt;
    if (this.angle > Math.PI) this.angle -= Math.PI * 2;
    if (this.angle < -Math.PI) this.angle += Math.PI * 2;
    const speed = this.speed();
    const capSpeed = Math.max(30, dist * 0.9);
    if (speed > capSpeed) {
      this.brake(dt);
    } else if (dist > 60 && Math.abs(diff) < 0.7) {
      this.thrust(dt);
    } else if (speed < 8 && dist > 26 && Math.abs(diff) < 0.7) {
      this.thrust(dt); // creep the last stretch instead of stalling
    } else {
      this.brake(dt);
    }
    return false;
  }

  step(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Space drag is faint but real: the ship never quite stops on its own.
    this.vx *= Math.pow(0.995, dt * 60);
    this.vy *= Math.pow(0.995, dt * 60);
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 26) this.trail.shift();
    this.thrusting = false;
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }
}
