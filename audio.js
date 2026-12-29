// =========================================================================
// PROCEDURAL WEB AUDIO SFX ENGINE (No external files needed)
// =========================================================================
export const SFX = {
  ctx: null,
  muted: false,
  noiseBuf: null,
  _shotGain: null,

  init() {
    if (!this.ctx) {
      const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
      if (!AC) return;
      this.ctx = new AC();
      // Prebuild white noise buffer
      const len = this.ctx.sampleRate * 1.2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (!this.muted && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  },

  suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  },

  resume() {
    if (!this.muted && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  },

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.suspend();
    } else {
      this.resume();
    }
    return this.muted;
  },

  _tone(freq, freqEnd, dur, type = 'sine', vol = 0.14, delay = 0, dest = null) {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || this.ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  },

  _noise(dur, filterFreq, filterType = 'lowpass', vol = 0.18, delay = 0, q = 1, dest = null) {
    if (this.muted || !this.ctx || !this.noiseBuf) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(filterFreq, t);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest || this.ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  },

  shotgun() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Fade previous shot bus quickly to avoid muddy overlap on rapid 0.18s taps
    if (this._shotGain) {
      this._shotGain.gain.cancelScheduledValues(now);
      this._shotGain.gain.setValueAtTime(Math.max(0.0001, this._shotGain.gain.value), now);
      this._shotGain.gain.linearRampToValueAtTime(0.0001, now + 0.015);
    }
    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(1, now);
    bus.connect(this.ctx.destination);
    this._shotGain = bus;

    // Crisp single-shot timings fit cleanly inside 0.18s fire cooldown
    this._tone(135, 36, 0.13, 'sawtooth', 0.2, 0, bus);
    this._noise(0.12, 1350, 'lowpass', 0.26, 0, 0.8, bus);
    this._noise(0.035, 2200, 'bandpass', 0.1, 0.095, 2.5, bus);
    this._noise(0.04, 2900, 'bandpass', 0.11, 0.135, 3.0, bus);
  },

  reload() {
    this._noise(0.05, 1800, 'bandpass', 0.1, 0, 3);
    this._tone(620, 880, 0.06, 'triangle', 0.06, 0.03);
    this._noise(0.06, 2600, 'bandpass', 0.12, 0.12, 3.2);
  },

  dryClick() {
    this._noise(0.025, 2600, 'bandpass', 0.06, 0, 3.5);
    this._tone(920, 420, 0.028, 'triangle', 0.045, 0);
  },

  splash(big = false) {
    this._noise(big ? 0.55 : 0.24, big ? 900 : 1300, 'bandpass', big ? 0.26 : 0.12, 0, 0.7);
    if (big) this._tone(120, 42, 0.35, 'triangle', 0.18);
  },

  snap() {
    this._tone(1400, 260, 0.09, 'sawtooth', 0.16);
    this._noise(0.08, 3500, 'highpass', 0.15);
  },

  hit() {
    this._tone(280, 120, 0.07, 'square', 0.07);
  },

  fishDie() {
    this._tone(420, 140, 0.14, 'triangle', 0.1);
    this._noise(0.12, 1600, 'bandpass', 0.1, 0.02, 1.2);
  },

  hurt() {
    this._tone(160, 55, 0.28, 'sawtooth', 0.2);
    this._noise(0.22, 700, 'lowpass', 0.22);
  },

  dash() {
    this._noise(0.22, 1600, 'bandpass', 0.15, 0, 0.9);
    this._tone(220, 520, 0.15, 'sine', 0.08);
  },

  shieldWave() {
    this._noise(0.28, 1450, 'bandpass', 0.17, 0, 0.85);
    this._tone(180, 460, 0.18, 'sine', 0.11, 0);
    this._tone(520, 260, 0.26, 'triangle', 0.12, 0.03);
    this._tone(110, 68, 0.24, 'sine', 0.14, 0);
  },

  pickup() {
    this._tone(520, 780, 0.1, 'triangle', 0.13);
    this._tone(780, 1040, 0.16, 'triangle', 0.13, 0.08);
  },

  armorPickup() {
    this._tone(660, 880, 0.09, 'sine', 0.11, 0);
    this._tone(990, 1320, 0.11, 'triangle', 0.11, 0.06);
    this._tone(1320, 1560, 0.14, 'sine', 0.09, 0.12);
  },

  armorHit() {
    this._tone(420, 180, 0.16, 'triangle', 0.17, 0);
    this._tone(780, 310, 0.12, 'sine', 0.11, 0.01);
    this._noise(0.11, 1400, 'bandpass', 0.14, 0, 2.2);
  },

  specialPickup() {
    this._noise(0.14, 1500, 'bandpass', 0.09, 0, 0.9);
    this._tone(587, 740, 0.09, 'triangle', 0.12, 0);
    this._tone(880, 1040, 0.11, 'triangle', 0.13, 0.06);
    this._tone(1175, 1320, 0.18, 'triangle', 0.12, 0.12);
  },

  specialReady() {
    this._tone(660, 680, 0.12, 'triangle', 0.14, 0);
    this._tone(990, 1040, 0.22, 'triangle', 0.16, 0.09);
    this._tone(1320, 1380, 0.18, 'sine', 0.09, 0.12);
  },

  specialActivate() {
    // Shotgun bolt-rack double clack + deep bass punch
    this._noise(0.05, 1950, 'bandpass', 0.16, 0, 2.8);
    this._noise(0.06, 2750, 'bandpass', 0.18, 0.06, 3.0);
    this._tone(140, 42, 0.24, 'sawtooth', 0.22, 0.02);
    this._tone(330, 520, 0.14, 'triangle', 0.1, 0.08);
  },

  buckshotFire() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Fade previous shot bus quickly to avoid muddy overlap on rapid 0.24s blasts
    if (this._shotGain) {
      this._shotGain.gain.cancelScheduledValues(now);
      this._shotGain.gain.setValueAtTime(Math.max(0.0001, this._shotGain.gain.value), now);
      this._shotGain.gain.linearRampToValueAtTime(0.0001, now + 0.015);
    }
    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(1, now);
    bus.connect(this.ctx.destination);
    this._shotGain = bus;

    this._tone(160, 32, 0.18, 'sawtooth', 0.26, 0, bus);
    this._noise(0.16, 1850, 'lowpass', 0.28, 0, 0.75, bus);
    this._noise(0.11, 950, 'bandpass', 0.2, 0.01, 1.1, bus);
    this._noise(0.04, 2300, 'bandpass', 0.12, 0.12, 2.6, bus);
    this._noise(0.045, 2950, 'bandpass', 0.13, 0.175, 3.0, bus);
  },

  roar() {
    this._tone(150, 52, 0.55, 'sawtooth', 0.22);
    this._tone(112, 46, 0.6, 'triangle', 0.16);
    this._noise(0.5, 550, 'lowpass', 0.2);
  },

  victory() {
    [523, 659, 784, 1046].forEach((f, i) => {
      this._tone(f, f * 1.02, 0.28, 'triangle', 0.14, i * 0.11);
    });
  },

  gameOver() {
    [330, 294, 247, 196].forEach((f, i) => {
      this._tone(f, f * 0.92, 0.3, 'sawtooth', 0.09, i * 0.14);
    });
  }
};
