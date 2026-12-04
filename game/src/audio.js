// WebAudio synth bleeps for Starlight Survey — no audio files, everything is
// an oscillator shaped in code. M toggles sound; the first user gesture starts it.

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) {
      if (this.muted) void this.ctx.suspend();
      else void this.ctx.resume();
    }
    return this.muted;
  }

  blip(freq, dur, type, gainValue, slideTo) {
    if (this.muted) return;
    this.ensure();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(gainValue || 0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  thrust() { this.blip(70, 0.12, 'sawtooth', 0.03, 110); }
  scanTick() { this.blip(880, 0.08, 'square', 0.04); }
  discovered() {
    this.blip(523, 0.14, 'sine', 0.09);
    setTimeout(() => this.blip(784, 0.2, 'sine', 0.09), 120);
    setTimeout(() => this.blip(1046, 0.28, 'sine', 0.08), 260);
  }
  docked() { this.blip(392, 0.16, 'triangle', 0.08, 523); }
  warning() { this.blip(220, 0.25, 'square', 0.05, 165); }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.3, 'sine', 0.09), i * 150));
  }
  lose() {
    [330, 262, 196].forEach((f, i) => setTimeout(() => this.blip(f, 0.35, 'triangle', 0.08), i * 200));
  }
}
