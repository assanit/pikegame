// =========================================================================
// MEGA-PIKE 3/4 HORIZONTAL BOSS DEMO (demo34) — Standalone ES Module
// =========================================================================

const W = 960;
const H = 540;
const MAX_DPR = 2;
const MAX_DT = 0.05;

// River channel bounds matching demo34/assets/bg_river.jpg in 960x540 space
function getRiverTopY(x) {
  const t = Math.max(0, Math.min(1, x / W));
  // Steeply clears willow roots/boulder on left, opens up toward upper-right waterfall
  if (t < 0.42) {
    const k = t / 0.42;
    return 282 - k * 90;
  }
  const k = (t - 0.42) / 0.58;
  return 192 - k * 28;
}

function getRiverBottomY(x) {
  const t = Math.max(0, Math.min(1, x / W));
  if (t <= 0.6) return 510;
  const k = (t - 0.6) / 0.4;
  return 510 - k * 102;
}

const BOAT_CFG = {
  maxHp: 5,
  maxArmor: 2,
  drawW: 162,
  drawH: 105,
  muzzleNormX: 0.97,
  muzzleNormY: 0.26,
  minX: 88,
  maxX: 525,
  speed: 310,
  accelLerp: 12,
  dragLerp: 13,
  dragVelScale: 11,
  hurtInvuln: 1.25,
  hitRadiusEnemy: 28,
  hitRadiusProj: 24,
  hitRadiusObstacle: 26,
  pickupRadius: 36,
  startX: 195,
  startY: 365
};

const DASH = {
  speedMult: 2.0,
  boostDur: 0.38,
  invulnDur: 0.55,
  cooldown: 2.2,
  waveRadius: 145,
  wavePushPx: 85,
  waveVisualDur: 0.36
};

const WEAPON = {
  magSize: 8,
  bulletDamage: 10,
  pelletsPerShot: 1,
  fireCooldown: 0.18,
  fireBufferDur: 0.12,
  dryClickCd: 0.22,
  reloadDur: 0.9,
  smallEnemyKnockback: 28,
  pelletSpeed: 740,
  pelletRadius: 4.5,
  pelletLife: 1.25,
  muzzleTimer: 0.085,
  shake: 3.8
};

const SPECIAL = {
  maxCharge: 100,
  specialMagSize: 8,
  chargePerKill: {
    perch: 8,
    pike: 12,
    torpedo: 14,
    spitter: 18
  },
  chargePerBossHit: 1.5,
  pickupCharge: 30,
  pickupSpawnMin: 6.5,
  pickupSpawnMax: 9.5,
  pickupMaxOnScreen: 2,
  pickupSpeed: 108,
  buckshot: {
    pelletsPerShot: 6,
    pelletDamage: 6,
    spreadRad: 0.38,
    fireCooldown: 0.24,
    pelletSpeed: 800,
    pelletRadius: 5.2,
    pelletLife: 1.05,
    knockbackMult: 2.5,
    bossNudgePx: 14,
    shake: 5.5
  }
};

const BOSS_CFG = {
  maxHp: 580,
  phase2Threshold: 0.66,
  phase3Threshold: 0.33,
  stunDur: 1.45,
  stunDmgMult: 1.25,
  minHitDmg: 2,
  killScore: 1000,
  drawW: 214,
  hitRadius: 58,
  hitRadiusStunned: 66,
  bumpRadius: 52,
  homeX: 775,
  homeY: 292,
  minX: 545,
  maxX: 878,
  attackCdBase: 2.45,
  attackCdPhaseStep: 0.42,
  attackCdMin: 1.35,
  diveDur: 0.62,
  ambushTrackDur: 1.35,
  ambushTrackDurP3: 1.05,
  ambushLockDur: 0.6,
  breachDur: 0.58,
  breachHitRadius: 78,
  lungeWarnDur: 0.8,
  lungeWarnDurP3: 0.64,
  lungeSpeedBase: 580,
  lungeSpeedPhaseStep: 65,
  summonTriggerT: 0.24,
  summonDur: 1.05
};

const ENEMY_CFG = {
  perch: { hp: 20, score: 35, r: 22, drawW: 66, speed: 150, flipX: false },
  pike: { hp: 30, score: 50, r: 24, drawW: 104, speed: 132, flipX: false },
  spitter: { hp: 40, score: 75, r: 26, drawW: 78, speed: 96, fireCd: 2.25, spitSpeed: 265, flipX: false },
  torpedo: { hp: 20, score: 65, r: 22, drawW: 112, speed: 345, warnT: 0.72, flipX: false }
};

const OBSTACLE_CFG = {
  log: { r: 24, drawW: 116, hp: 35, score: 20, destructible: true },
  rock: { r: 24, drawW: 82, hp: 999, score: 0, destructible: false },
  speed: 98
};

const PICKUP_CFG = {
  r: 22,
  drawW: 54,
  speed: 108,
  healChanceWhenHurt: 0.6,
  armorChanceWhenFullHp: 0.45
};

// =========================================================================
// ASSET LOADER (exact lowercase paths for GitHub Pages Linux)
// =========================================================================
const ASSET_PATHS = {
  bgRiver: './assets/bg_river.jpg',
  boat: './assets/boat.png',
  bossSmug: './assets/boss_pike_smug.png',
  bossAttack: './assets/boss_pike_attack.png',
  enemyPerch: './assets/enemy_perch.png',
  enemyPike: './assets/enemy_pike.png',
  enemySpitter: './assets/enemy_spitter.png',
  enemyTorpedo: './assets/enemy_torpedo.png',
  obstacleLog: './assets/obstacle_log.png',
  obstacleRock: './assets/obstacle_rock.png',
  pickupHeal: './assets/pickup_heal.png',
  pickupSpecial: './assets/pickup_special.png'
};

const assets = {};
const silhouetteCache = {};

function makeSilhouetteCanvas(img, color, outlineExpand = 0) {
  const pad = outlineExpand;
  const c = document.createElement('canvas');
  c.width = img.naturalWidth + pad * 2;
  c.height = img.naturalHeight + pad * 2;
  const g = c.getContext('2d');
  if (pad > 0) {
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      g.drawImage(img, pad + Math.cos(a) * pad, pad + Math.sin(a) * pad);
    }
  } else {
    g.drawImage(img, 0, 0);
  }
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  return c;
}

function loadAssets() {
  for (const [key, src] of Object.entries(ASSET_PATHS)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (key === 'boat') {
        silhouetteCache.boatArmor = makeSilhouetteCanvas(img, '#22d3ee', 8);
      } else if (key === 'bossSmug' || key === 'bossAttack') {
        silhouetteCache[key + 'Flash'] = makeSilhouetteCanvas(img, '#ffffff', 0);
      } else if (key.startsWith('enemy')) {
        silhouetteCache[key + 'Flash'] = makeSilhouetteCanvas(img, '#ffffff', 0);
      }
    };
    img.src = src;
    assets[key] = img;
  }
}

function isImgReady(key) {
  const im = assets[key];
  return Boolean(im && im.complete && im.naturalWidth > 0);
}

// =========================================================================
// PROCEDURAL WEB AUDIO SFX ENGINE
// =========================================================================
const SFX = {
  ctx: null,
  muted: false,
  noiseBuf: null,
  _shotGain: null,

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const len = Math.floor(this.ctx.sampleRate * 1.2);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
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
    if (this.muted) this.suspend();
    else this.resume();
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

  _newShotBus() {
    const now = this.ctx.currentTime;
    if (this._shotGain) {
      this._shotGain.gain.cancelScheduledValues(now);
      this._shotGain.gain.setValueAtTime(Math.max(0.0001, this._shotGain.gain.value), now);
      this._shotGain.gain.linearRampToValueAtTime(0.0001, now + 0.015);
    }
    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(1, now);
    bus.connect(this.ctx.destination);
    this._shotGain = bus;
    return bus;
  },

  shotgun() {
    if (this.muted || !this.ctx) return;
    const bus = this._newShotBus();
    this._tone(135, 36, 0.13, 'sawtooth', 0.2, 0, bus);
    this._noise(0.12, 1350, 'lowpass', 0.25, 0, 0.8, bus);
    this._noise(0.035, 2200, 'bandpass', 0.1, 0.095, 2.5, bus);
    this._noise(0.04, 2900, 'bandpass', 0.11, 0.135, 3.0, bus);
  },

  buckshotFire() {
    if (this.muted || !this.ctx) return;
    const bus = this._newShotBus();
    this._tone(160, 32, 0.18, 'sawtooth', 0.26, 0, bus);
    this._noise(0.16, 1850, 'lowpass', 0.28, 0, 0.75, bus);
    this._noise(0.11, 950, 'bandpass', 0.2, 0.01, 1.1, bus);
    this._noise(0.04, 2300, 'bandpass', 0.12, 0.12, 2.6, bus);
    this._noise(0.045, 2950, 'bandpass', 0.13, 0.175, 3.0, bus);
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

  shieldWave() {
    this._noise(0.28, 1450, 'bandpass', 0.17, 0, 0.85);
    this._tone(180, 460, 0.18, 'sine', 0.11, 0);
    this._tone(520, 260, 0.26, 'triangle', 0.12, 0.03);
    this._tone(110, 68, 0.24, 'sine', 0.14, 0);
  },

  hit() {
    this._tone(280, 120, 0.07, 'square', 0.065);
  },

  fishDie() {
    this._tone(420, 140, 0.14, 'triangle', 0.1);
    this._noise(0.12, 1600, 'bandpass', 0.1, 0.02, 1.2);
  },

  hurt() {
    this._tone(160, 55, 0.26, 'sawtooth', 0.2);
    this._noise(0.22, 700, 'lowpass', 0.22);
  },

  armorHit() {
    this._tone(420, 180, 0.16, 'triangle', 0.17, 0);
    this._tone(780, 310, 0.12, 'sine', 0.11, 0.01);
    this._noise(0.11, 1400, 'bandpass', 0.14, 0, 2.2);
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
    this._noise(0.05, 1950, 'bandpass', 0.16, 0, 2.8);
    this._noise(0.06, 2750, 'bandpass', 0.18, 0.06, 3.0);
    this._tone(140, 42, 0.24, 'sawtooth', 0.22, 0.02);
    this._tone(330, 520, 0.14, 'triangle', 0.1, 0.08);
  },

  splash(big = false) {
    this._noise(big ? 0.5 : 0.22, big ? 900 : 1300, 'bandpass', big ? 0.24 : 0.11, 0, 0.7);
    if (big) this._tone(120, 42, 0.32, 'triangle', 0.16);
  },

  roar() {
    this._tone(150, 52, 0.52, 'sawtooth', 0.21);
    this._tone(112, 46, 0.56, 'triangle', 0.15);
    this._noise(0.46, 550, 'lowpass', 0.19);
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

// =========================================================================
// DOM REFS
// =========================================================================
const canvas = document.getElementById('demoCanvas');
const ctx = canvas.getContext('2d');
const hpBar = document.getElementById('hpBar');
const armorBar = document.getElementById('armorBar');
const ammoBar = document.getElementById('ammoBar');
const specialHudBar = document.getElementById('specialHudBar');
const specialHudText = document.getElementById('specialHudText');
const bossPhaseTag = document.getElementById('bossPhaseTag');
const bossHpFill = document.getElementById('bossHpFill');
const scoreText = document.getElementById('scoreText');
const btnRestartQuick = document.getElementById('btnRestartQuick');
const btnFullscreen = document.getElementById('btnFullscreen');
const btnMute = document.getElementById('btnMute');
const btnPause = document.getElementById('btnPause');
const bottomControls = document.getElementById('bottomControls');
const fireZone = document.getElementById('fireZone');
const btnReload = document.getElementById('btnReload');
const btnDash = document.getElementById('btnDash');
const dashLabel = document.getElementById('dashLabel');
const btnSpecial = document.getElementById('btnSpecial');
const specialLabel = document.getElementById('specialLabel');
const specialSub = document.getElementById('specialSub');
const btnFire = document.getElementById('btnFire');
const banner = document.getElementById('banner');
const bannerText = document.getElementById('bannerText');
const startOverlay = document.getElementById('startOverlay');
const btnStart = document.getElementById('btnStart');
const pauseOverlay = document.getElementById('pauseOverlay');
const btnResume = document.getElementById('btnResume');
const btnRestartPause = document.getElementById('btnRestartPause');
const endOverlay = document.getElementById('endOverlay');
const endEmoji = document.getElementById('endEmoji');
const endTitle = document.getElementById('endTitle');
const endSubtitle = document.getElementById('endSubtitle');
const endScore = document.getElementById('endScore');
const endKills = document.getElementById('endKills');
const btnRestartEnd = document.getElementById('btnRestartEnd');

// Fullscreen icons
const FS_EXPAND_SVG =
  '<svg class="btn-fullscreen-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
const FS_EXIT_SVG =
  '<svg class="btn-fullscreen-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';

function isFsSupported() {
  return Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
}
function isFsActive() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}
function syncFullscreenBtn() {
  if (!isFsSupported()) {
    btnFullscreen.classList.add('hidden');
    return;
  }
  btnFullscreen.classList.remove('hidden');
  const active = isFsActive();
  btnFullscreen.innerHTML = active ? FS_EXIT_SVG : FS_EXPAND_SVG;
  const label = active ? 'Вийти з повного екрана' : 'На весь екран';
  btnFullscreen.title = label;
  btnFullscreen.setAttribute('aria-label', label);
  btnFullscreen.setAttribute('aria-pressed', active ? 'true' : 'false');
}
function toggleFullscreen() {
  if (!isFsSupported()) return;
  if (isFsActive()) {
    const p = document.exitFullscreen?.() || document.webkitExitFullscreen?.();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } else {
    const el = document.documentElement;
    const p = el.requestFullscreen?.() || el.webkitRequestFullscreen?.();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }
}

// =========================================================================
// HiDPI CANVAS SETUP
// =========================================================================
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// =========================================================================
// GAME STATE
// =========================================================================
const keys = {};
const pointer = {
  x: W * 0.72,
  y: H * 0.5,
  down: false,
  downId: null,
  draggingBoat: false,
  boatPointerId: null,
  dragOffsetX: 0,
  dragOffsetY: 0,
  dashPointerId: null,
  fireBtnDown: false,
  firePointerId: null,
  moved: false,
  active: false
};

const flowStreaks = Array.from({ length: 22 }, (_, i) => ({
  x: Math.random() * W,
  laneT: (i + 0.5) / 22,
  len: 46 + Math.random() * 68,
  speed: 85 + Math.random() * 75,
  phase: Math.random() * Math.PI * 2
}));

let nextShotId = 0;

function createBoat() {
  return {
    x: BOAT_CFG.startX,
    y: BOAT_CFG.startY,
    vx: 0,
    vy: 0,
    tilt: 0,
    hp: BOAT_CFG.maxHp,
    maxHp: BOAT_CFG.maxHp,
    armor: 0,
    maxArmor: BOAT_CFG.maxArmor,
    invuln: 0,
    ammo: WEAPON.magSize,
    reloading: false,
    reloadTimer: 0,
    fireCd: 0,
    fireBufferTimer: 0,
    fireBufferAngle: null,
    dryClickCd: 0,
    recoil: 0,
    muzzleTimer: 0,
    aimAngle: 0,
    dashTimer: 0,
    dashCd: 0,
    shieldInvulnTimer: 0
  };
}

function createBoss() {
  return {
    active: true,
    x: BOSS_CFG.homeX,
    y: BOSS_CFG.homeY,
    hp: BOSS_CFG.maxHp,
    maxHp: BOSS_CFG.maxHp,
    phase: 1,
    state: 'swim', // swim | wave | lunge_warn | lunge | dive | ambush_track | ambush_lock | breach | stunned | summon
    stateT: 0,
    didSummon: false,
    attackCd: 1.8,
    hurtFlash: 0,
    depth: 0,
    scale: 1,
    waveCount: 0,
    laneY: BOSS_CFG.homeY,
    warnX: BOAT_CFG.startX + 40,
    warnY: BOAT_CFG.startY,
    pose: 'smug',
    _lastNudgeShotId: null
  };
}

const isCoarsePointer = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)').matches : false;

const state = {
  mode: 'title', // title | boss | victory | gameover
  paused: false,
  isTouch: isCoarsePointer,
  time: 0,
  score: 0,
  kills: 0,
  shake: 0,
  hitStop: 0,
  flashAlpha: 0,
  bannerTimer: 0,
  specialCharge: 0,
  specialActive: false,
  specialAmmo: 0,
  specialWasReady: false,
  enemySpawnTimer: 2.2,
  obstacleSpawnTimer: 3.1,
  healSpawnTimer: 4.5,
  specialSpawnTimer: 5.5,
  boat: createBoat(),
  boss: createBoss(),
  bullets: [],
  enemyBullets: [],
  enemies: [],
  obstacles: [],
  pickups: [],
  particles: [],
  ripples: [],
  shieldWaves: [],
  shells: [],
  popups: []
};

function resetInput() {
  for (const k of Object.keys(keys)) delete keys[k];
  pointer.down = false;
  pointer.downId = null;
  pointer.draggingBoat = false;
  pointer.boatPointerId = null;
  pointer.dashPointerId = null;
  pointer.fireBtnDown = false;
  pointer.firePointerId = null;
  state.boat.fireBufferTimer = 0;
  state.boat.fireBufferAngle = null;
}

function clearButtonStates() {
  btnDash.classList.remove('is-pressed', 'is-active-dash', 'is-cooldown');
  btnFire.classList.remove('is-pressed', 'is-special-mode');
  btnSpecial.classList.remove('is-pressed', 'is-ready', 'is-active-special');
  btnSpecial.classList.add('is-charging');
  btnSpecial.disabled = true;
  btnReload.classList.remove('is-locked');
  btnReload.disabled = false;
}

function showBanner(text, dur = 2.2) {
  bannerText.textContent = text;
  banner.classList.remove('hidden');
  state.bannerTimer = dur;
}

function hideBanner() {
  state.bannerTimer = 0;
  bannerText.textContent = '';
  banner.classList.add('hidden');
}

function resetMatch(mode = 'boss') {
  state.mode = mode;
  state.paused = false;
  state.score = 0;
  state.kills = 0;
  state.shake = 0;
  state.hitStop = 0;
  state.flashAlpha = 0;
  state.specialCharge = 0;
  state.specialActive = false;
  state.specialAmmo = 0;
  state.specialWasReady = false;
  state.enemySpawnTimer = 2.0;
  state.obstacleSpawnTimer = 3.2;
  state.healSpawnTimer = 4.8;
  state.specialSpawnTimer = 5.4;
  state.boat = createBoat();
  state.boss = createBoss();
  state.bullets = [];
  state.enemyBullets = [];
  state.enemies = [];
  state.obstacles = [];
  state.pickups = [];
  state.particles = [];
  state.ripples = [];
  state.shieldWaves = [];
  state.shells = [];
  state.popups = [];
  hideBanner();
  resetInput();
  clearButtonStates();
  syncUI();
  updateHUD();
}

function startBattle() {
  SFX.init();
  resetMatch('boss');
  SFX.roar();
  spawnSplash(state.boss.x, state.boss.y + 42, 24, 180, '#dcf7ff', 5.5);
  showBanner('БІЙ З МЕГАЩУКОЮ! 580 HP', 2.2);
}

function endBattle(victory) {
  state.mode = victory ? 'victory' : 'gameover';
  hideBanner();
  resetInput();
  clearButtonStates();
  syncUI();
  endScore.textContent = `${state.score}`;
  endKills.textContent = `${state.kills}`;
  if (victory) {
    endEmoji.textContent = '🏆';
    endTitle.textContent = 'ЩУКУ ПЕРЕМОЖЕНО!';
    endTitle.className = 'end-title end-title-victory';
    endSubtitle.textContent = 'Оце так улов! Юшка буде королівською!';
    SFX.victory();
  } else {
    endEmoji.textContent = '🛶';
    endTitle.textContent = 'ЧОВЕН ПЕРЕКИНУТО';
    endTitle.className = 'end-title end-title-gameover';
    endSubtitle.textContent = 'Зубата виявилася сильнішою… Спробуєш ще?';
    SFX.gameOver();
  }
}

// =========================================================================
// SHARED VFX HELPERS
// =========================================================================
function spawnPopup(x, y, text, color = '#fff', size = 16) {
  state.popups.push({ x, y, text, color, size, vy: -48, life: 0.78, maxLife: 0.78 });
}

function spawnRipple(x, y, r = 10, maxR = 46, color = 'rgba(255,255,255,0.55)', lineW = 2) {
  state.ripples.push({ x, y, r, maxR, color, lineW, life: 0, dur: 0.62 });
}

function spawnSplash(x, y, count = 12, speed = 135, color = '#e0f7ff', size = 4) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.3 + Math.random() * 0.9) * speed;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 28,
      r: size * (0.5 + Math.random() * 0.85),
      color,
      life: 0,
      dur: 0.32 + Math.random() * 0.32,
      gravity: 190
    });
  }
}

function addSpecialCharge(amount) {
  if (state.specialActive || state.specialAmmo > 0 || amount <= 0) return false;
  state.specialCharge = Math.max(0, Math.min(SPECIAL.maxCharge, state.specialCharge + amount));
  if (state.specialCharge >= SPECIAL.maxCharge && !state.specialWasReady) {
    state.specialWasReady = true;
    return true;
  }
  return false;
}

// =========================================================================
// HUD & UI SYNC
// =========================================================================
function updateFireVisibility() {
  const playing = state.mode === 'boss';
  const showTouch = playing && state.isTouch;
  btnFire.classList.toggle('hidden', !showTouch);
  fireZone.classList.toggle('hidden', !showTouch);
  if (!showTouch) {
    pointer.fireBtnDown = false;
    pointer.firePointerId = null;
    btnFire.classList.remove('is-pressed');
  }
}

function syncUI() {
  const playing = state.mode === 'boss';
  startOverlay.classList.toggle('hidden', state.mode !== 'title');
  pauseOverlay.classList.toggle('hidden', !state.paused);
  endOverlay.classList.toggle('hidden', state.mode !== 'victory' && state.mode !== 'gameover');
  bottomControls.classList.toggle('hidden', !playing);
  btnPause.classList.toggle('hidden', !playing);
  updateFireVisibility();
}

function updateHUD() {
  const b = state.boat;

  let hpHtml = '';
  for (let i = 0; i < b.maxHp; i++) {
    hpHtml += `<span class="hp-heart${i < b.hp ? '' : ' hp-heart-empty'}">❤️</span>`;
  }
  hpBar.innerHTML = hpHtml;

  let armorHtml = '<span class="armor-plus">+</span>';
  for (let i = 0; i < b.maxArmor; i++) {
    armorHtml += `<span class="armor-heart${i < b.armor ? '' : ' armor-heart-empty'}">💙</span>`;
  }
  armorBar.innerHTML = armorHtml;

  let ammoHtml = '';
  if (state.specialActive) {
    for (let i = 0; i < SPECIAL.specialMagSize; i++) {
      ammoHtml += `<span class="ammo-shell${i < state.specialAmmo ? ' ammo-shell-special' : ''}"></span>`;
    }
  } else if (b.reloading) {
    ammoHtml = '<span class="ammo-reloading">ПЕРЕЗАРЯД...</span>';
  } else {
    for (let i = 0; i < WEAPON.magSize; i++) {
      ammoHtml += `<span class="ammo-shell${i < b.ammo ? ' ammo-shell-full' : ''}"></span>`;
    }
  }
  ammoBar.innerHTML = ammoHtml;

  const pct = state.specialActive
    ? Math.round((state.specialAmmo / SPECIAL.specialMagSize) * 100)
    : Math.round((state.specialCharge / SPECIAL.maxCharge) * 100);
  btnSpecial.style.setProperty('--special-pct', `${pct}%`);
  specialHudBar.style.setProperty('--special-hud-pct', `${pct}%`);

  if (state.specialActive) {
    btnSpecial.disabled = true;
    btnSpecial.classList.add('is-active-special');
    btnSpecial.classList.remove('is-ready', 'is-charging');
    specialLabel.textContent = 'КАРТЕЧ';
    specialSub.textContent = `${state.specialAmmo}/${SPECIAL.specialMagSize}`;
    specialHudBar.classList.add('is-active');
    specialHudBar.classList.remove('is-ready');
    specialHudText.textContent = `КАРТЕЧ ${state.specialAmmo}/${SPECIAL.specialMagSize}`;
  } else if (state.specialCharge >= SPECIAL.maxCharge) {
    btnSpecial.disabled = false;
    btnSpecial.classList.add('is-ready');
    btnSpecial.classList.remove('is-charging', 'is-active-special');
    specialLabel.textContent = 'СПЕЦ';
    specialSub.textContent = state.isTouch ? '100%' : '[E]';
    specialHudBar.classList.add('is-ready');
    specialHudBar.classList.remove('is-active');
    specialHudText.textContent = state.isTouch ? 'СПЕЦ 100%' : 'СПЕЦ [E]';
  } else {
    btnSpecial.disabled = true;
    btnSpecial.classList.add('is-charging');
    btnSpecial.classList.remove('is-ready', 'is-active-special');
    specialLabel.textContent = 'СПЕЦ';
    specialSub.textContent = state.isTouch ? `${pct}%` : `${pct}% [E]`;
    specialHudBar.classList.remove('is-ready', 'is-active');
    specialHudText.textContent = `СПЕЦ ${pct}%`;
  }

  btnFire.classList.toggle('is-special-mode', state.specialActive);
  btnReload.classList.toggle('is-locked', state.specialActive);
  btnReload.disabled = state.specialActive;

  btnDash.classList.toggle('is-active-dash', b.dashTimer > 0 || b.shieldInvulnTimer > 0);
  if (b.dashCd > 0) {
    dashLabel.textContent = `${b.dashCd.toFixed(1)}с`;
    btnDash.classList.add('is-cooldown');
  } else {
    dashLabel.textContent = 'РИВОК!';
    btnDash.classList.remove('is-cooldown');
  }

  const hpPct = Math.max(0, (state.boss.hp / state.boss.maxHp) * 100);
  bossHpFill.style.width = `${hpPct}%`;
  bossPhaseTag.textContent = `ФАЗА ${state.boss.phase}`;
  scoreText.textContent = `${state.score}`;
}

// =========================================================================
// COMBAT ACTIONS (v2.1d mechanics)
// =========================================================================
function getMuzzleWorld() {
  const b = state.boat;
  const rx = -b.recoil * 7;
  const ox = (BOAT_CFG.muzzleNormX - 0.5) * BOAT_CFG.drawW + rx;
  const oy = (BOAT_CFG.muzzleNormY - 0.5) * BOAT_CFG.drawH;
  return {
    x: b.x + ox * Math.cos(b.tilt) - oy * Math.sin(b.tilt),
    y: b.y + ox * Math.sin(b.tilt) + oy * Math.cos(b.tilt) + Math.sin(state.time * 2.8) * 3.5
  };
}

function getAutoAimAngle() {
  const m = getMuzzleWorld();
  let best = null;
  let bestDist = Infinity;

  for (const e of state.enemies) {
    if (e.x < m.x - 10 || e.x > W + 10) continue;
    const d = Math.hypot(e.x - m.x, e.y - m.y);
    if (d < bestDist && d < 640) {
      bestDist = d;
      best = { x: e.x, y: e.y };
    }
  }

  const boss = state.boss;
  if (boss.active && boss.depth < 0.45 && boss.x > m.x - 20) {
    const bd = Math.hypot(boss.x - m.x, boss.y - m.y);
    if (!best || bestDist > 260 || bd < 300) {
      best = { x: boss.x - 12, y: boss.y - 6 };
    }
  }

  if (best) {
    const raw = Math.atan2(best.y - m.y, best.x - m.x);
    return Math.max(-0.82, Math.min(0.82, raw));
  }
  return 0;
}

function startReload(force = false) {
  const b = state.boat;
  if (!force && state.specialActive) return false;
  if (b.reloading || (!force && b.ammo >= WEAPON.magSize)) return false;
  b.reloading = true;
  b.reloadTimer = WEAPON.reloadDur;
  SFX.reload();
  spawnPopup(b.x, b.y - 52, 'ЗАРЯД...', '#fde68a', 14);
  updateHUD();
  return true;
}

function activateSpecial() {
  if (state.mode !== 'boss' || state.paused || state.specialActive || state.specialCharge < SPECIAL.maxCharge) {
    return false;
  }
  const b = state.boat;
  b.reloading = false;
  b.reloadTimer = 0;
  b.fireCd = 0;
  b.fireBufferTimer = 0;
  b.fireBufferAngle = null;

  state.specialActive = true;
  state.specialAmmo = SPECIAL.specialMagSize;
  state.specialCharge = 0;
  state.specialWasReady = false;
  state.shake = Math.max(state.shake, SPECIAL.buckshot.shake);

  SFX.specialActivate();
  spawnRipple(b.x, b.y, 18, 84, 'rgba(251, 191, 36, 0.9)', 3.5);
  spawnSplash(b.x + 28, b.y - 6, 14, 150, '#fde047', 4.5);
  spawnPopup(b.x, b.y - 58, `КАРТЕЧ ×${SPECIAL.specialMagSize}! 🔥`, '#fde047', 17);
  updateHUD();
  return true;
}

function fireShotgun(forceAngle = null) {
  const b = state.boat;
  if (b.fireCd > 0 || b.reloading) return false;

  const angle = forceAngle !== null ? forceAngle : b.aimAngle;
  const m = getMuzzleWorld();

  if (state.specialActive && state.specialAmmo > 0) {
    const cfg = SPECIAL.buckshot;
    const shotId = ++nextShotId;
    for (let i = 0; i < cfg.pelletsPerShot; i++) {
      const t = i / (cfg.pelletsPerShot - 1) - 0.5;
      const a = angle + t * cfg.spreadRad + (Math.random() - 0.5) * 0.03;
      state.bullets.push({
        x: m.x,
        y: m.y,
        vx: Math.cos(a) * cfg.pelletSpeed,
        vy: Math.sin(a) * cfg.pelletSpeed,
        r: cfg.pelletRadius,
        dmg: cfg.pelletDamage,
        life: cfg.pelletLife,
        buckshot: true,
        shotId
      });
    }
    state.shells.push({
      x: m.x - 42,
      y: m.y + 4,
      vx: -65 - Math.random() * 45,
      vy: -95 - Math.random() * 40,
      rot: Math.random() * 6,
      vrot: -14,
      life: 0.55,
      special: true
    });
    for (let i = 0; i < 6; i++) {
      const a = angle + (Math.random() - 0.5) * 0.85;
      state.particles.push({
        x: m.x,
        y: m.y,
        vx: Math.cos(a) * (45 + Math.random() * 85),
        vy: Math.sin(a) * (45 + Math.random() * 85),
        r: 5 + Math.random() * 5,
        color: i % 2 === 0 ? '#fde047' : 'rgba(251, 146, 60, 0.85)',
        life: 0,
        dur: 0.24 + Math.random() * 0.14,
        gravity: -30
      });
    }
    state.specialAmmo -= 1;
    b.fireCd = cfg.fireCooldown;
    b.recoil = 1;
    b.muzzleTimer = WEAPON.muzzleTimer;
    state.shake = Math.max(state.shake, cfg.shake);
    SFX.buckshotFire();

    if (state.specialAmmo <= 0) {
      state.specialActive = false;
      state.specialAmmo = 0;
      state.specialCharge = 0;
      state.specialWasReady = false;
      startReload(true);
    } else {
      updateHUD();
    }
    return true;
  }

  if (b.ammo <= 0) {
    startReload();
    return false;
  }

  state.bullets.push({
    x: m.x,
    y: m.y,
    vx: Math.cos(angle) * WEAPON.pelletSpeed,
    vy: Math.sin(angle) * WEAPON.pelletSpeed,
    r: WEAPON.pelletRadius,
    dmg: WEAPON.bulletDamage,
    life: WEAPON.pelletLife,
    buckshot: false
  });
  state.shells.push({
    x: m.x - 40,
    y: m.y + 4,
    vx: -60 - Math.random() * 40,
    vy: -88 - Math.random() * 35,
    rot: Math.random() * 6,
    vrot: -13,
    life: 0.5,
    special: false
  });
  for (let i = 0; i < 4; i++) {
    const a = angle + (Math.random() - 0.5) * 0.65;
    state.particles.push({
      x: m.x,
      y: m.y,
      vx: Math.cos(a) * (35 + Math.random() * 55),
      vy: Math.sin(a) * (35 + Math.random() * 55),
      r: 4.5 + Math.random() * 4.5,
      color: 'rgba(240, 248, 255, 0.8)',
      life: 0,
      dur: 0.22 + Math.random() * 0.14,
      gravity: -25
    });
  }

  b.ammo -= 1;
  b.fireCd = WEAPON.fireCooldown;
  b.recoil = 1;
  b.muzzleTimer = WEAPON.muzzleTimer;
  state.shake = Math.max(state.shake, WEAPON.shake);
  SFX.shotgun();

  if (b.ammo <= 0) startReload();
  else updateHUD();
  return true;
}

function requestFireShot(forceAngle = null) {
  if (state.paused || state.mode !== 'boss') return false;
  const b = state.boat;
  if (fireShotgun(forceAngle)) {
    b.fireBufferTimer = 0;
    b.fireBufferAngle = null;
    return true;
  }
  if (b.reloading) {
    if (b.reloadTimer <= WEAPON.fireBufferDur) {
      b.fireBufferTimer = WEAPON.fireBufferDur;
      b.fireBufferAngle = forceAngle;
    } else if (b.dryClickCd <= 0) {
      b.dryClickCd = WEAPON.dryClickCd;
      SFX.dryClick();
    }
  } else if (b.fireCd > 0) {
    b.fireBufferTimer = WEAPON.fireBufferDur;
    b.fireBufferAngle = forceAngle;
  }
  return false;
}

function handleFirePress(pointerId, angle = null) {
  if (pointerId !== null && pointerId === pointer.boatPointerId) return false;
  pointer.fireBtnDown = true;
  pointer.firePointerId = pointerId;
  return requestFireShot(angle);
}

function releaseFirePointer(pointerId) {
  if (pointer.firePointerId === pointerId) {
    pointer.fireBtnDown = false;
    pointer.firePointerId = null;
    return true;
  }
  return false;
}

function triggerDash() {
  const b = state.boat;
  if (b.dashCd > 0 || b.dashTimer > 0) return false;
  b.dashTimer = DASH.boostDur;
  b.dashCd = DASH.cooldown;
  b.invuln = Math.max(b.invuln, DASH.invulnDur);
  b.shieldInvulnTimer = DASH.invulnDur;

  const waveR = DASH.waveRadius;
  state.shieldWaves.push({ x: b.x, y: b.y, r: 24, maxR: waveR, life: 0, dur: DASH.waveVisualDur });

  let cleared = 0;
  for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
    const eb = state.enemyBullets[i];
    if (Math.hypot(eb.x - b.x, eb.y - b.y) <= waveR + (eb.r || 0)) {
      spawnSplash(eb.x, eb.y, 6, 100, '#67e8f9', 3.2);
      state.enemyBullets.splice(i, 1);
      cleared += 1;
    }
  }

  for (const e of state.enemies) {
    const dx = e.x - b.x;
    const dy = e.y - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= waveR + e.r) {
      const nx = dist < 0.001 ? 1 : dx / dist;
      const ny = dist < 0.001 ? 0 : dy / dist;
      e.x += nx * DASH.wavePushPx;
      e.y += ny * DASH.wavePushPx;
      e.x = Math.max(40, Math.min(W - 24, e.x));
      e.y = Math.max(getRiverTopY(e.x) + 12, Math.min(getRiverBottomY(e.x) - 18, e.y));
      spawnSplash(e.x, e.y, 6, 110, '#67e8f9', 3.4);
    }
  }

  if (state.boss.active && state.boss.depth < 0.45) {
    const br = (state.boss.state === 'stunned' ? BOSS_CFG.hitRadiusStunned : BOSS_CFG.hitRadius) * state.boss.scale;
    if (Math.hypot(state.boss.x - b.x, state.boss.y - b.y) <= waveR + br) {
      spawnSplash(state.boss.x, state.boss.y, 8, 120, '#67e8f9', 3.6);
    }
  }
  for (const o of state.obstacles) {
    if (Math.hypot(o.x - b.x, o.y - b.y) <= waveR + o.r) {
      spawnSplash(o.x, o.y, 5, 95, '#bae6fd', 3.0);
    }
  }

  SFX.shieldWave();
  spawnSplash(b.x - 42, b.y + 18, 16, 160, '#bae6fd', 4.5);
  spawnRipple(b.x, b.y, 18, waveR, 'rgba(103, 232, 249, 0.85)', 3.5);
  spawnPopup(b.x, b.y - 54, cleared > 0 ? 'ЩИТ-ХВИЛЯ!' : 'РИВОК!', '#67e8f9', 15);
  updateHUD();
  return true;
}

function damageBoat(amount = 1, label = '') {
  const b = state.boat;
  if (b.invuln > 0 || state.mode !== 'boss') return;
  if (b.armor > 0) {
    b.armor = Math.max(0, b.armor - 1);
    b.invuln = BOAT_CFG.hurtInvuln;
    state.shake = Math.max(state.shake, 8);
    state.flashAlpha = 0.22;
    SFX.armorHit();
    spawnSplash(b.x, b.y, 16, 165, '#22d3ee', 4.5);
    spawnRipple(b.x, b.y, 14, 66, 'rgba(34, 211, 238, 0.9)', 3);
    spawnPopup(b.x, b.y - 54, 'БРОНЯ!', '#22d3ee', 18);
    updateHUD();
    return;
  }
  b.hp = Math.max(0, b.hp - amount);
  b.invuln = BOAT_CFG.hurtInvuln;
  state.shake = Math.max(state.shake, 11);
  state.flashAlpha = 0.36;
  SFX.hurt();
  spawnSplash(b.x, b.y, 18, 170, '#fca5a5', 5);
  spawnPopup(b.x, b.y - 54, label || `-${amount} ❤️`, '#fda4af', 18);
  updateHUD();
  if (b.hp <= 0) endBattle(false);
}

// =========================================================================
// SPAWNERS
// =========================================================================
function spawnEnemy(type, yOverride = null, xOverride = null) {
  const cfg = ENEMY_CFG[type];
  const sx = xOverride !== null ? xOverride : W + 62;
  const topY = getRiverTopY(W - 40) + 28;
  const botY = getRiverBottomY(W - 40) - 28;
  const sy = yOverride !== null ? yOverride : topY + Math.random() * Math.max(40, botY - topY);

  const base = {
    type,
    x: sx,
    y: sy,
    vx: -cfg.speed,
    vy: 0,
    r: cfg.r,
    drawW: cfg.drawW,
    hp: cfg.hp,
    maxHp: cfg.hp,
    score: cfg.score,
    phase: Math.random() * Math.PI * 2,
    hurt: 0,
    fireCd: type === 'spitter' ? 1.1 + Math.random() * 0.6 : 0,
    warnT: type === 'torpedo' ? cfg.warnT : 0,
    targetX: type === 'spitter' ? 560 + Math.random() * 190 : 0,
    _lastKbShotId: null
  };
  state.enemies.push(base);
}

function spawnObstacle() {
  const type = Math.random() < 0.52 ? 'log' : 'rock';
  const cfg = OBSTACLE_CFG[type];
  const topY = getRiverTopY(W - 40) + 32;
  const botY = getRiverBottomY(W - 40) - 32;
  state.obstacles.push({
    type,
    x: W + 70,
    y: topY + Math.random() * Math.max(40, botY - topY),
    r: cfg.r,
    drawW: cfg.drawW,
    hp: cfg.hp,
    score: cfg.score,
    destructible: cfg.destructible,
    bob: Math.random() * 6
  });
}

function spawnHealPickup() {
  const b = state.boat;
  const needsHp = b.hp < b.maxHp;
  const needsArmor = b.armor < b.maxArmor;
  if (!needsHp && !needsArmor) return;
  const chance = needsHp ? PICKUP_CFG.healChanceWhenHurt : PICKUP_CFG.armorChanceWhenFullHp;
  if (Math.random() >= chance) return;
  const topY = getRiverTopY(W - 40) + 38;
  const botY = getRiverBottomY(W - 40) - 34;
  state.pickups.push({
    type: 'heal',
    x: W + 52,
    y: topY + Math.random() * Math.max(40, botY - topY),
    r: PICKUP_CFG.r,
    drawW: PICKUP_CFG.drawW,
    bob: Math.random() * 6
  });
}

function spawnSpecialPickup() {
  const specialCount = state.pickups.filter((p) => p.type === 'special').length;
  if (specialCount >= SPECIAL.pickupMaxOnScreen) return;
  const topY = getRiverTopY(W - 40) + 38;
  const botY = getRiverBottomY(W - 40) - 34;
  state.pickups.push({
    type: 'special',
    x: W + 52,
    y: topY + Math.random() * Math.max(40, botY - topY),
    r: PICKUP_CFG.r,
    drawW: PICKUP_CFG.drawW,
    bob: Math.random() * 6
  });
}

// =========================================================================
// UPDATES
// =========================================================================
function updateWaterFlow(dt) {
  for (const s of flowStreaks) {
    s.x -= s.speed * dt;
    if (s.x + s.len < -20) {
      s.x = W + 20 + Math.random() * 60;
      s.laneT = 0.08 + Math.random() * 0.84;
      s.len = 46 + Math.random() * 68;
      s.speed = 85 + Math.random() * 75;
    }
  }
}

function updateBoat(dt) {
  const b = state.boat;
  const readyIn = b.reloading ? b.reloadTimer : b.fireCd;
  const bufferBefore = b.fireBufferTimer;

  if (b.invuln > 0) b.invuln = Math.max(0, b.invuln - dt);
  if (b.shieldInvulnTimer > 0) b.shieldInvulnTimer = Math.max(0, b.shieldInvulnTimer - dt);
  if (b.fireCd > 0) b.fireCd = Math.max(0, b.fireCd - dt);
  if (b.dryClickCd > 0) b.dryClickCd = Math.max(0, b.dryClickCd - dt);
  if (b.fireBufferTimer > 0) b.fireBufferTimer = Math.max(0, b.fireBufferTimer - dt);
  if (b.recoil > 0) b.recoil = Math.max(0, b.recoil - dt * 7);
  if (b.muzzleTimer > 0) b.muzzleTimer = Math.max(0, b.muzzleTimer - dt);
  if (b.dashCd > 0) b.dashCd = Math.max(0, b.dashCd - dt);

  if (b.reloading) {
    b.reloadTimer -= dt;
    if (b.reloadTimer <= 0) {
      b.reloading = false;
      b.reloadTimer = 0;
      b.ammo = WEAPON.magSize;
      SFX.reload();
      updateHUD();
    }
  }

  const isDashing = b.dashTimer > 0;
  if (b.dashTimer > 0) b.dashTimer = Math.max(0, b.dashTimer - dt);
  const speedMult = isDashing ? DASH.speedMult : 1;

  if (pointer.draggingBoat) {
    const tx = pointer.x + pointer.dragOffsetX;
    const ty = pointer.y + pointer.dragOffsetY;
    const lerp = Math.min(1, dt * BOAT_CFG.dragLerp * speedMult);
    b.vx = (tx - b.x) * BOAT_CFG.dragVelScale * speedMult;
    b.vy = (ty - b.y) * BOAT_CFG.dragVelScale * speedMult;
    b.x += (tx - b.x) * lerp;
    b.y += (ty - b.y) * lerp;
  } else {
    let mx = 0;
    let my = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) mx -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) mx += 1;
    if (keys['ArrowUp'] || keys['KeyW']) my -= 1;
    if (keys['ArrowDown'] || keys['KeyS']) my += 1;
    if (mx !== 0 && my !== 0) {
      mx *= 0.707;
      my *= 0.707;
    }
    const moveSpd = BOAT_CFG.speed * speedMult;
    const accel = BOAT_CFG.accelLerp * (isDashing ? DASH.speedMult : 1);
    b.vx += (mx * moveSpd - b.vx) * Math.min(1, dt * accel);
    b.vy += (my * moveSpd - b.vy) * Math.min(1, dt * accel);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }

  // Clamp boat inside left river channel
  b.x = Math.max(BOAT_CFG.minX, Math.min(BOAT_CFG.maxX, b.x));
  const minY = getRiverTopY(b.x) + 18;
  const maxY = getRiverBottomY(b.x) - 24;
  b.y = Math.max(minY, Math.min(maxY, b.y));

  // Tilt smoothly with vertical motion
  const targetTilt = Math.max(-0.14, Math.min(0.14, b.vy * 0.00045));
  b.tilt += (targetTilt - b.tilt) * Math.min(1, dt * 10);

  // Stern spray & ripples
  const wakeRate = isDashing ? 28 : 11;
  if (Math.random() < dt * wakeRate) {
    spawnRipple(b.x - 56, b.y + 18 + (Math.random() - 0.5) * 14, 5, isDashing ? 34 : 24, isDashing ? 'rgba(186,230,253,0.72)' : 'rgba(255,255,255,0.42)', 1.8);
  }
  if (isDashing && Math.random() < dt * 24) {
    spawnSplash(b.x - 52, b.y + 20 + (Math.random() - 0.5) * 10, 2, 95, '#e0f7ff', 3.2);
  }

  // Aiming
  if (!state.isTouch && pointer.active && !pointer.draggingBoat && pointer.moved) {
    const m = getMuzzleWorld();
    const raw = Math.atan2(pointer.y - m.y, pointer.x - m.x);
    b.aimAngle = Math.max(-0.95, Math.min(0.95, raw));
  } else {
    b.aimAngle = getAutoAimAngle();
  }

  // Consume buffered tap on first ready frame
  if (bufferBefore > 0 && bufferBefore + 1e-6 >= readyIn && !state.paused && state.mode === 'boss' && b.fireCd <= 0 && !b.reloading) {
    const angle = b.fireBufferAngle !== null ? b.fireBufferAngle : state.isTouch ? getAutoAimAngle() : b.aimAngle;
    b.fireBufferTimer = 0;
    b.fireBufferAngle = null;
    fireShotgun(angle);
  } else if (b.fireBufferTimer <= 0) {
    b.fireBufferAngle = null;
  }

  // Hold-to-fire ONLY during active "Картеч"
  if (state.specialActive && state.specialAmmo > 0 && state.mode === 'boss') {
    if (pointer.fireBtnDown) fireShotgun(getAutoAimAngle());
    else if (!state.isTouch && pointer.down && !pointer.draggingBoat) fireShotgun(b.aimAngle);
  }
}

function updateBoss(dt) {
  const boss = state.boss;
  const b = state.boat;
  if (!boss.active) return;

  boss.stateT += dt;
  if (boss.hurtFlash > 0) boss.hurtFlash = Math.max(0, boss.hurtFlash - dt);

  if (boss.depth < 0.4 && Math.hypot(boss.x - b.x, boss.y - b.y) < (BOSS_CFG.bumpRadius * boss.scale + 18)) {
    damageBoat(1, 'ТАРАН ЩУКИ!');
  }

  const pSpeed = 1 + (boss.phase - 1) * 0.22;

  if (boss.state === 'swim') {
    boss.pose = 'smug';
    boss.depth += (0 - boss.depth) * Math.min(1, dt * 4);
    boss.scale += (1 - boss.scale) * Math.min(1, dt * 5);

    const tx = BOSS_CFG.homeX + Math.sin(state.time * 1.15 * pSpeed) * 54;
    const ty = 278 + Math.sin(state.time * 1.65) * 76;
    boss.x += (tx - boss.x) * Math.min(1, dt * 3.2);
    boss.y += (ty - boss.y) * Math.min(1, dt * 3.2);

    boss.attackCd -= dt;
    if (boss.attackCd <= 0) {
      const r = Math.random();
      if (r < 0.30) {
        boss.state = 'wave';
        boss.stateT = 0;
        boss.waveCount = 0;
        boss.pose = 'attack';
        spawnPopup(boss.x, boss.y - 76, 'ХВИЛІ!', '#bae6fd', 17);
      } else if (r < 0.56) {
        boss.state = 'lunge_warn';
        boss.stateT = 0;
        boss.laneY = Math.max(getRiverTopY(boss.x) + 34, Math.min(getRiverBottomY(boss.x) - 36, b.y));
        boss.pose = 'smug';
        spawnPopup(boss.x, boss.y - 76, 'ТАРАН!', '#fda4af', 18);
      } else if (r < 0.80) {
        boss.state = 'dive';
        boss.stateT = 0;
        boss.pose = 'smug';
        SFX.splash(true);
        spawnSplash(boss.x, boss.y + 38, 22, 165, '#bae6fd', 5);
        spawnPopup(boss.x, boss.y - 76, 'ПІРНАЄ!', '#7dd3fc', 17);
      } else {
        boss.state = 'summon';
        boss.stateT = 0;
        boss.didSummon = false;
        boss.pose = 'attack';
        SFX.roar();
        spawnRipple(boss.x, boss.y + 18, 16, 120, 'rgba(251, 191, 36, 0.88)', 4);
        spawnPopup(boss.x, boss.y - 76, 'ДО МЕНЕ, ЗГРАЯ!', '#fde047', 17);
      }
      boss.attackCd = Math.max(BOSS_CFG.attackCdMin, BOSS_CFG.attackCdBase - (boss.phase - 1) * BOSS_CFG.attackCdPhaseStep);
    }
  } else if (boss.state === 'wave') {
    boss.pose = 'attack';
    const interval = boss.phase === 3 ? 0.36 : 0.48;
    const maxVolleys = boss.phase === 1 ? 2 : 3;
    if (boss.stateT >= boss.waveCount * interval && boss.waveCount < maxVolleys) {
      boss.waveCount += 1;
      const baseAngle = Math.atan2(b.y - boss.y, b.x - (boss.x - 52));
      const count = boss.phase === 1 ? 4 : boss.phase === 2 ? 5 : 6;
      const spread = boss.phase === 1 ? 0.82 : 1.08;
      const spd = 250 + boss.phase * 22;
      for (let i = 0; i < count; i++) {
        const a = baseAngle + (i / (count - 1) - 0.5) * spread;
        state.enemyBullets.push({
          type: 'wave',
          x: boss.x - 62,
          y: boss.y + 2,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 14,
          life: 4.5
        });
      }
      SFX.splash(false);
      spawnSplash(boss.x - 62, boss.y + 4, 12, 130, '#e0f7ff', 4);
    }
    if (boss.waveCount >= maxVolleys && boss.stateT >= maxVolleys * interval + 0.45) {
      boss.state = 'swim';
      boss.stateT = 0;
    }
  } else if (boss.state === 'lunge_warn') {
    boss.pose = 'smug';
    boss.y += (boss.laneY - boss.y) * Math.min(1, dt * 6);
    const dur = boss.phase === 3 ? BOSS_CFG.lungeWarnDurP3 : BOSS_CFG.lungeWarnDur;
    if (boss.stateT >= dur) {
      boss.state = 'lunge';
      boss.stateT = 0;
      boss.pose = 'attack';
      SFX.roar();
      spawnSplash(boss.x, boss.y + 30, 18, 175, '#e0f7ff', 5);
    }
  } else if (boss.state === 'lunge') {
    boss.pose = 'attack';
    const spd = BOSS_CFG.lungeSpeedBase + boss.phase * BOSS_CFG.lungeSpeedPhaseStep;
    boss.x -= spd * dt;
    if (Math.random() < 0.7) spawnSplash(boss.x + 28, boss.y + 34, 2, 110, '#e0f7ff', 3.6);
    if (boss.x < -180) {
      boss.x = W + 160;
      boss.y = 285 + (Math.random() - 0.5) * 90;
      boss.state = 'swim';
      boss.stateT = 0;
    }
  } else if (boss.state === 'dive') {
    boss.pose = 'smug';
    boss.depth = Math.min(1, boss.depth + dt * 2.2);
    if (Math.random() < dt * 16) spawnRipple(boss.x, boss.y + 20, 8, 42, 'rgba(255,255,255,0.55)', 2);
    if (boss.stateT >= BOSS_CFG.diveDur) {
      boss.state = 'ambush_track';
      boss.stateT = 0;
    }
  } else if (boss.state === 'ambush_track') {
    boss.pose = 'smug';
    boss.x += (b.x - boss.x) * Math.min(1, dt * 3.8 * pSpeed);
    boss.y += (b.y - boss.y) * Math.min(1, dt * 3.8 * pSpeed);
    boss.warnX = boss.x;
    boss.warnY = boss.y;
    if (Math.random() < dt * 12) spawnRipple(boss.x, boss.y, 8, 34, 'rgba(248,113,113,0.55)', 2);
    const dur = boss.phase === 3 ? BOSS_CFG.ambushTrackDurP3 : BOSS_CFG.ambushTrackDur;
    if (boss.stateT >= dur) {
      boss.state = 'ambush_lock';
      boss.stateT = 0;
    }
  } else if (boss.state === 'ambush_lock') {
    if (boss.stateT >= BOSS_CFG.ambushLockDur) {
      boss.state = 'breach';
      boss.stateT = 0;
      boss.depth = 0;
      boss.scale = 1.24;
      boss.pose = 'attack';
      state.shake = 15;
      SFX.roar();
      SFX.splash(true);
      spawnSplash(boss.warnX, boss.warnY + 24, 34, 230, '#e0f7ff', 6);
      spawnRipple(boss.warnX, boss.warnY + 20, 18, 124, 'rgba(255,255,255,0.9)', 5);
      if (Math.hypot(b.x - boss.warnX, b.y - boss.warnY) < BOSS_CFG.breachHitRadius) {
        damageBoat(1, 'СТРИБОК З-ПІД ВОДИ!');
      }
      if (boss.phase >= 2) {
        const cnt = boss.phase === 3 ? 8 : 6;
        for (let i = 0; i < cnt; i++) {
          const a = (i / cnt) * Math.PI * 2;
          state.enemyBullets.push({
            type: 'wave',
            x: boss.warnX,
            y: boss.warnY,
            vx: Math.cos(a) * 215,
            vy: Math.sin(a) * 195,
            r: 13,
            life: 3.5
          });
        }
      }
    }
  } else if (boss.state === 'breach') {
    boss.pose = 'attack';
    boss.scale = 1 + Math.max(0, 0.24 * (1 - boss.stateT / BOSS_CFG.breachDur));
    if (boss.stateT >= BOSS_CFG.breachDur) {
      boss.state = 'stunned';
      boss.stateT = 0;
      boss.scale = 1;
      boss.pose = 'smug';
      spawnPopup(boss.x, boss.y - 72, 'ВІДКРИТА! СТРІЛЯЙ!', '#86efac', 16);
    }
  } else if (boss.state === 'stunned') {
    boss.pose = 'smug';
    if (boss.stateT >= BOSS_CFG.stunDur) {
      boss.state = 'swim';
      boss.stateT = 0;
    }
  } else if (boss.state === 'summon') {
    boss.pose = 'attack';
    if (!boss.didSummon && boss.stateT >= BOSS_CFG.summonTriggerT) {
      boss.didSummon = true;
      if (boss.phase === 1) {
        spawnEnemy('pike', 225, W + 45);
        spawnEnemy('perch', 355, W + 70);
        spawnEnemy('spitter', 290, W + 100);
      } else if (boss.phase === 2) {
        spawnEnemy('perch', 215, W + 40);
        spawnEnemy('perch', 370, W + 75);
        spawnEnemy('spitter', 295, W + 105);
        spawnEnemy('torpedo', 315, W + 55);
      } else {
        spawnEnemy('pike', 220, W + 40);
        spawnEnemy('pike', 360, W + 80);
        spawnEnemy('spitter', 290, W + 110);
        spawnEnemy('torpedo', 250, W + 45);
        spawnEnemy('torpedo', 345, W + 90);
      }
    }
    if (boss.stateT >= BOSS_CFG.summonDur) {
      boss.state = 'swim';
      boss.stateT = 0;
      boss.didSummon = false;
    }
  }

  // Clamp boss lightly inside river vertically while swimming
  if (boss.state === 'swim') {
    boss.y = Math.max(getRiverTopY(boss.x) + 16, Math.min(getRiverBottomY(boss.x) - 24, boss.y));
  }
}

function updateEnemies(dt) {
  const b = state.boat;
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    e.phase += dt * 5.8;
    if (e.hurt > 0) e.hurt = Math.max(0, e.hurt - dt);

    if (e.type === 'perch') {
      const toBoat = Math.atan2(b.y - e.y, b.x - e.x);
      const spd = ENEMY_CFG.perch.speed;
      e.vx += (Math.min(-60, Math.cos(toBoat) * spd) - e.vx) * Math.min(1, dt * 2.2);
      e.vy += (Math.sin(toBoat) * spd * 0.72 - e.vy) * Math.min(1, dt * 2.2);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    } else if (e.type === 'pike') {
      const toBoat = Math.atan2(b.y - e.y, b.x - e.x);
      const spd = ENEMY_CFG.pike.speed;
      e.vx += (Math.min(-75, Math.cos(toBoat) * spd) - e.vx) * Math.min(1, dt * 2.5);
      e.vy += (Math.sin(toBoat) * spd * 0.65 - e.vy) * Math.min(1, dt * 2.4);
      e.x += e.vx * dt;
      e.y += e.vy * dt + Math.sin(e.phase) * 18 * dt;
    } else if (e.type === 'spitter') {
      if (e.x > e.targetX) {
        e.x -= ENEMY_CFG.spitter.speed * dt;
      } else {
        e.x -= 18 * dt;
        e.y += Math.sin(e.phase * 0.5) * 44 * dt;
      }
      e.fireCd -= dt;
      if (e.fireCd <= 0 && e.x > 160 && e.x < W - 20) {
        const a = Math.atan2(b.y - e.y, b.x - (e.x - 24));
        state.enemyBullets.push({
          type: 'spit',
          x: e.x - 28,
          y: e.y + 2,
          vx: Math.cos(a) * ENEMY_CFG.spitter.spitSpeed,
          vy: Math.sin(a) * ENEMY_CFG.spitter.spitSpeed,
          r: 9,
          life: 4.0
        });
        spawnRipple(e.x - 28, e.y + 2, 4, 22, 'rgba(34, 211, 238, 0.78)', 2);
        e.fireCd = ENEMY_CFG.spitter.fireCd;
      }
    } else if (e.type === 'torpedo') {
      if (e.warnT > 0) {
        e.warnT -= dt;
      } else {
        e.x += e.vx * dt;
        if (Math.random() < 0.4) spawnRipple(e.x + 30, e.y + 8, 3, 18, 'rgba(255,255,255,0.45)', 1.5);
      }
    }

    if (e.type !== 'torpedo' || e.warnT <= 0) {
      e.y = Math.max(getRiverTopY(e.x) + 14, Math.min(getRiverBottomY(e.x) - 18, e.y));
    }

    if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + BOAT_CFG.hitRadiusEnemy) {
      damageBoat(1, 'УКУС!');
      spawnSplash(e.x, e.y, 12, 130, '#e0f7ff', 4);
      state.enemies.splice(i, 1);
      continue;
    }

    if (e.x < -120) state.enemies.splice(i, 1);
  }
}

function updateBullets(dt) {
  const pendingKnockbacks = [];
  let pendingBossNudge = null;

  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const bul = state.bullets[i];
    bul.x += bul.vx * dt;
    bul.y += bul.vy * dt;
    bul.life -= dt;
    let remove = bul.life <= 0 || bul.x < -40 || bul.x > W + 40 || bul.y < -40 || bul.y > H + 40;

    // Enemies (pickups are intentionally ignored by all projectiles)
    if (!remove) {
      for (let j = state.enemies.length - 1; j >= 0; j--) {
        const e = state.enemies[j];
        if (Math.hypot(bul.x - e.x, bul.y - e.y) < e.r + bul.r + 4) {
          e.hp -= bul.dmg;
          e.hurt = 0.14;
          remove = true;
          SFX.hit();
          spawnSplash(bul.x, bul.y, 4, 80, bul.buckshot ? '#fde68a' : '#bae6fd', 2.8);
          if (e.hp <= 0) {
            state.score += e.score;
            state.kills += 1;
            SFX.fishDie();
            spawnSplash(e.x, e.y, 12, 130, '#e0f7ff', 4.2);
            spawnPopup(e.x, e.y - 12, `+${e.score}`, '#fef08a', 14);
            const ch = SPECIAL.chargePerKill[e.type] || 0;
            if (ch > 0 && addSpecialCharge(ch)) {
              SFX.specialReady();
              spawnPopup(state.boat.x, state.boat.y - 62, 'СПЕЦ ГОТОВИЙ! 🔥', '#fde047', 16);
            }
            state.enemies.splice(j, 1);
            updateHUD();
          } else {
            const canKnock = !bul.buckshot || bul.shotId == null || e._lastKbShotId !== bul.shotId;
            if (canKnock) {
              if (bul.buckshot && bul.shotId != null) e._lastKbShotId = bul.shotId;
              pendingKnockbacks.push({
                enemy: e,
                vx: bul.vx,
                vy: bul.vy,
                dist: WEAPON.smallEnemyKnockback * (bul.buckshot ? SPECIAL.buckshot.knockbackMult : 1)
              });
            }
          }
          break;
        }
      }
    }

    // Destructible logs
    if (!remove) {
      for (let j = state.obstacles.length - 1; j >= 0; j--) {
        const o = state.obstacles[j];
        if (o.destructible && Math.hypot(bul.x - o.x, bul.y - o.y) < o.r + 12) {
          o.hp -= bul.dmg;
          remove = true;
          spawnSplash(bul.x, bul.y, 4, 70, '#a16207', 3);
          if (o.hp <= 0) {
            state.score += o.score;
            spawnSplash(o.x, o.y, 12, 120, '#d97706', 4.5);
            spawnPopup(o.x, o.y - 10, `ТРІСКИ! +${o.score}`, '#fcd34d', 13);
            state.obstacles.splice(j, 1);
          }
          break;
        }
      }
    }

    // Boss
    const boss = state.boss;
    if (!remove && boss.active && boss.depth < 0.45) {
      const hitR = (boss.state === 'stunned' ? BOSS_CFG.hitRadiusStunned : BOSS_CFG.hitRadius) * boss.scale;
      if (Math.hypot(bul.x - boss.x, bul.y - boss.y) < hitR) {
        remove = true;
        const mult = boss.state === 'stunned' ? BOSS_CFG.stunDmgMult : 1;
        const actual = Math.max(BOSS_CFG.minHitDmg, bul.dmg * mult);
        boss.hp = Math.max(0, boss.hp - actual);
        boss.hurtFlash = 0.12;
        state.score += Math.round(actual);
        SFX.hit();
        spawnSplash(bul.x, bul.y, 4, 95, bul.buckshot ? '#fde047' : '#fecdd3', 3);

        if (!state.specialActive && !bul.buckshot) {
          if (addSpecialCharge(SPECIAL.chargePerBossHit)) {
            SFX.specialReady();
            spawnPopup(state.boat.x, state.boat.y - 62, 'СПЕЦ ГОТОВИЙ! 🔥', '#fde047', 16);
          }
        }

        if (bul.buckshot && boss.state !== 'lunge' && boss.state !== 'breach') {
          const canNudge = bul.shotId == null || boss._lastNudgeShotId !== bul.shotId;
          if (canNudge) {
            if (bul.shotId != null) boss._lastNudgeShotId = bul.shotId;
            pendingBossNudge = { vx: bul.vx, vy: bul.vy };
          }
        }

        const pct = boss.hp / boss.maxHp;
        if (boss.phase === 1 && pct <= BOSS_CFG.phase2Threshold) {
          boss.phase = 2;
          state.hitStop = 0.08;
          state.shake = 13;
          SFX.roar();
          showBanner('ФАЗА 2: ЩУКА ЛЮТУЄ! БІЛЬШЕ РИБ!', 2.2);
          spawnPopup(boss.x, boss.y - 72, 'ЛЮТЬ!', '#fb923c', 22);
        } else if (boss.phase === 2 && pct <= BOSS_CFG.phase3Threshold) {
          boss.phase = 3;
          state.hitStop = 0.1;
          state.shake = 17;
          SFX.roar();
          showBanner('ФАЗА 3: ОСТАННІЙ ШАЛЕНИЙ БІЙ!', 2.3);
          spawnPopup(boss.x, boss.y - 72, 'ШАЛЕНСТВО!', '#f43f5e', 24);
        } else if (boss.hp <= 0) {
          state.score += BOSS_CFG.killScore;
          boss.active = false;
          state.enemies = [];
          state.enemyBullets = [];
          spawnSplash(boss.x, boss.y, 48, 280, '#e0f7ff', 6.5);
          spawnSplash(boss.x, boss.y, 24, 200, '#fde047', 5);
          state.bullets.splice(i, 1);
          endBattle(true);
          return true;
        }
      }
    }

    if (remove) state.bullets.splice(i, 1);
  }

  for (const kb of pendingKnockbacks) {
    const e = kb.enemy;
    if (!state.enemies.includes(e)) continue;
    const len = Math.hypot(kb.vx, kb.vy) || 1;
    e.x = Math.max(40, Math.min(W - 20, e.x + (kb.vx / len) * kb.dist));
    e.y = Math.max(getRiverTopY(e.x) + 12, Math.min(getRiverBottomY(e.x) - 18, e.y + (kb.vy / len) * kb.dist));
  }

  if (pendingBossNudge && state.boss.active && state.boss.state !== 'lunge' && state.boss.state !== 'breach') {
    const len = Math.hypot(pendingBossNudge.vx, pendingBossNudge.vy) || 1;
    state.boss.x = Math.max(BOSS_CFG.minX, Math.min(BOSS_CFG.maxX, state.boss.x + (pendingBossNudge.vx / len) * SPECIAL.buckshot.bossNudgePx));
    state.boss.y = Math.max(getRiverTopY(state.boss.x) + 16, Math.min(getRiverBottomY(state.boss.x) - 24, state.boss.y + (pendingBossNudge.vy / len) * SPECIAL.buckshot.bossNudgePx));
  }

  return false;
}

function updateEnemyBullets(dt) {
  const b = state.boat;
  for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
    const eb = state.enemyBullets[i];
    eb.x += eb.vx * dt;
    eb.y += eb.vy * dt;
    eb.life -= dt;
    if (eb.life <= 0 || eb.x < -50 || eb.x > W + 50 || eb.y < -50 || eb.y > H + 50) {
      state.enemyBullets.splice(i, 1);
      continue;
    }
    if (Math.hypot(eb.x - b.x, eb.y - b.y) < eb.r + BOAT_CFG.hitRadiusProj) {
      damageBoat(1, eb.type === 'wave' ? 'ХВИЛЯ!' : 'ПЛЮВОК!');
      state.enemyBullets.splice(i, 1);
    }
  }
}

function updateObstacles(dt) {
  const b = state.boat;
  for (let i = state.obstacles.length - 1; i >= 0; i--) {
    const o = state.obstacles[i];
    o.x -= OBSTACLE_CFG.speed * dt;
    o.bob += dt * 3.2;
    o.y = Math.max(getRiverTopY(o.x) + 16, Math.min(getRiverBottomY(o.x) - 18, o.y));

    if (Math.hypot(o.x - b.x, o.y - b.y) < o.r + BOAT_CFG.hitRadiusObstacle) {
      damageBoat(1, o.type === 'rock' ? 'КАМІНЬ!' : 'КОЛОДА!');
      const a = Math.atan2(b.y - o.y, b.x - o.x);
      b.x += Math.cos(a) * 20;
      b.y += Math.sin(a) * 14;
    }
    if (o.x < -110) state.obstacles.splice(i, 1);
  }
}

function updatePickups(dt) {
  const b = state.boat;
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const p = state.pickups[i];
    p.x -= PICKUP_CFG.speed * dt;
    p.bob += dt * 4.4;
    p.y = Math.max(getRiverTopY(p.x) + 22, Math.min(getRiverBottomY(p.x) - 24, p.y));

    if (Math.hypot(p.x - b.x, p.y - b.y) < p.r + BOAT_CFG.pickupRadius) {
      if (p.type === 'heal') {
        if (b.hp < b.maxHp) {
          b.hp = Math.min(b.maxHp, b.hp + 1);
          SFX.pickup();
          spawnSplash(p.x, p.y, 12, 130, '#86efac', 4);
          spawnPopup(p.x, p.y - 16, '+1 HP', '#86efac', 16);
        } else if (b.armor < b.maxArmor) {
          b.armor = Math.min(b.maxArmor, b.armor + 1);
          SFX.armorPickup();
          spawnSplash(p.x, p.y, 14, 140, '#22d3ee', 4.2);
          spawnRipple(p.x, p.y, 10, 46, 'rgba(34, 211, 238, 0.85)', 2.5);
          spawnPopup(p.x, p.y - 16, '+1 БРОНЯ', '#67e8f9', 16);
        }
      } else {
        SFX.specialPickup();
        spawnSplash(p.x, p.y, 12, 135, '#facc15', 4);
        spawnRipple(p.x, p.y, 10, 44, 'rgba(253, 224, 71, 0.85)', 2.5);
        if (!state.specialActive) {
          const ready = addSpecialCharge(SPECIAL.pickupCharge);
          spawnPopup(p.x, p.y - 16, `+${SPECIAL.pickupCharge}% СПЕЦ`, '#fde047', 16);
          if (ready) {
            SFX.specialReady();
            spawnPopup(b.x, b.y - 62, 'СПЕЦ ГОТОВИЙ! 🔥', '#fde047', 16);
          }
        }
      }
      state.pickups.splice(i, 1);
      updateHUD();
      continue;
    }

    if (p.x < -70) state.pickups.splice(i, 1);
  }
}

function updateParticles(dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life += dt;
    p.vy += (p.gravity || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life >= p.dur) state.particles.splice(i, 1);
  }
  for (let i = state.ripples.length - 1; i >= 0; i--) {
    const r = state.ripples[i];
    r.life += dt;
    if (r.life >= r.dur) state.ripples.splice(i, 1);
  }
  for (let i = state.shieldWaves.length - 1; i >= 0; i--) {
    const w = state.shieldWaves[i];
    w.life += dt;
    if (w.life >= w.dur) state.shieldWaves.splice(i, 1);
  }
  for (let i = state.shells.length - 1; i >= 0; i--) {
    const s = state.shells[i];
    s.life -= dt;
    s.vy += 290 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.rot += s.vrot * dt;
    if (s.life <= 0) state.shells.splice(i, 1);
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const pop = state.popups[i];
    pop.life -= dt;
    pop.y += pop.vy * dt;
    pop.vy *= 0.94;
    if (pop.life <= 0) state.popups.splice(i, 1);
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 32);
  if (state.flashAlpha > 0) state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.4);
}

// =========================================================================
// 3/4 RENDERING
// =========================================================================
function drawSprite(key, cx, cy, drawW, { flipX = false, tilt = 0, scale = 1, alpha = 1, flashKey = null, outlineKey = null, outlinePad = 0 } = {}) {
  if (!isImgReady(key)) return false;
  const img = assets[key];
  const aspect = img.naturalHeight / img.naturalWidth;
  const w = drawW * scale;
  const h = w * aspect;

  ctx.save();
  ctx.translate(cx, cy);
  if (tilt) ctx.rotate(tilt);
  if (flipX) ctx.scale(-1, 1);
  ctx.globalAlpha = alpha;

  if (outlineKey && silhouetteCache[outlineKey]) {
    const padRatio = outlinePad / img.naturalWidth;
    const ow = w * (1 + padRatio * 2);
    const oh = h * (1 + (outlinePad / img.naturalHeight) * 2);
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 10;
    ctx.drawImage(silhouetteCache[outlineKey], -ow / 2, -oh / 2, ow, oh);
    ctx.shadowBlur = 0;
  }

  ctx.drawImage(img, -w / 2, -h / 2, w, h);

  if (flashKey && silhouetteCache[flashKey]) {
    ctx.globalAlpha = alpha * 0.72;
    ctx.drawImage(silhouetteCache[flashKey], -w / 2, -h / 2, w, h);
  }

  ctx.restore();
  return true;
}

function drawBackground() {
  if (isImgReady('bgRiver')) {
    ctx.drawImage(assets.bgRiver, 0, 0, W, H);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#126474');
    g.addColorStop(1, '#083a49');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // Procedural turquoise-white current streaks flowing right -> left
  ctx.save();
  for (const s of flowStreaks) {
    const topY = getRiverTopY(s.x);
    const botY = getRiverBottomY(s.x);
    const y = topY + (botY - topY) * s.laneT;
    const wave = Math.sin(state.time * 2.2 + s.phase) * 3.5;
    ctx.strokeStyle = s.phase > 3 ? 'rgba(224, 247, 255, 0.24)' : 'rgba(103, 232, 249, 0.18)';
    ctx.lineWidth = s.phase > 4 ? 2.6 : 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x, y);
    ctx.quadraticCurveTo(s.x + s.len * 0.5, y + wave, s.x + s.len, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTelegraphs() {
  const boss = state.boss;
  if (boss.active) {
    if (boss.state === 'lunge_warn') {
      ctx.save();
      ctx.fillStyle = `rgba(244, 63, 94, ${0.18 + Math.sin(state.time * 24) * 0.1})`;
      ctx.fillRect(0, boss.y - 36, boss.x, 72);
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.9)';
      ctx.setLineDash([16, 10]);
      ctx.lineWidth = 3;
      ctx.strokeRect(0, boss.y - 36, boss.x, 72);
      ctx.fillStyle = '#fecdd3';
      ctx.font = '900 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('! ТАРАН !', Math.max(220, boss.x * 0.5), boss.y + 6);
      ctx.restore();
    } else if (boss.state === 'ambush_track' || boss.state === 'ambush_lock') {
      const locked = boss.state === 'ambush_lock';
      const pulse = Math.sin(state.time * (locked ? 30 : 12)) * 5;
      ctx.save();
      ctx.translate(boss.warnX, boss.warnY + 12);
      ctx.strokeStyle = locked ? '#fb7185' : 'rgba(251, 191, 36, 0.88)';
      ctx.fillStyle = locked ? 'rgba(244, 63, 94, 0.28)' : 'rgba(251, 191, 36, 0.12)';
      ctx.lineWidth = locked ? 5 : 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 74 + pulse, 40 + pulse * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(locked ? '!' : '?', 0, 1);
      ctx.restore();
    }
  }

  for (const e of state.enemies) {
    if (e.type === 'torpedo' && e.warnT > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.82)';
      ctx.setLineDash([12, 8]);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, e.y);
      ctx.lineTo(W, e.y);
      ctx.stroke();
      ctx.fillStyle = '#f87171';
      ctx.font = '900 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', W - 26, e.y + 7);
      ctx.restore();
    }
  }
}

function drawShadow(x, y, rx, ry, alpha = 0.28) {
  ctx.save();
  ctx.fillStyle = `rgba(3, 22, 30, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBoat() {
  const b = state.boat;
  if (b.invuln > 0 && Math.floor(b.invuln * 14) % 2 === 0 && b.dashTimer <= 0 && b.shieldInvulnTimer <= 0) return;

  const bobY = Math.sin(state.time * 2.8) * 3.5;
  const rx = -b.recoil * 7;

  // Pulsing translucent cyan shield dome during shield-wave invulnerability
  if (b.shieldInvulnTimer > 0) {
    const pulse = 0.72 + Math.sin(state.time * 34) * 0.22;
    ctx.save();
    ctx.translate(b.x, b.y + bobY);
    ctx.fillStyle = 'rgba(34, 211, 238, 0.16)';
    ctx.strokeStyle = `rgba(103, 232, 249, ${pulse.toFixed(2)})`;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 92, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Dash speed streaks behind stern
  if (b.dashTimer > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 247, 255, 0.78)';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      const sy = b.y + bobY + 12 + i * 14;
      ctx.beginPath();
      ctx.moveTo(b.x - 62, sy);
      ctx.lineTo(b.x - 98 - ((state.time * 120 + i * 17) % 18), sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  const drew = drawSprite('boat', b.x + rx, b.y + bobY, BOAT_CFG.drawW, {
    tilt: b.tilt,
    outlineKey: b.armor > 0 ? 'boatArmor' : null,
    outlinePad: 8
  });

  if (!drew) {
    ctx.save();
    ctx.fillStyle = '#8b4513';
    ctx.beginPath();
    ctx.ellipse(b.x + rx, b.y + bobY, 54, 24, b.tilt, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Muzzle flash at bow shotgun barrel
  if (b.muzzleTimer > 0) {
    const m = getMuzzleWorld();
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(b.aimAngle);
    ctx.fillStyle = state.specialActive ? '#fb923c' : '#fef08a';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(22, -10);
    ctx.lineTo(14, -3);
    ctx.lineTo(30, 0);
    ctx.lineTo(14, 3);
    ctx.lineTo(22, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawBoss() {
  const boss = state.boss;
  if (!boss.active) return;

  const bobY = boss.state === 'dive' || boss.state === 'ambush_track' || boss.state === 'ambush_lock' ? 0 : Math.sin(state.time * 3.1) * 5;
  const key = boss.pose === 'attack' ? 'bossAttack' : 'bossSmug';
  const alpha = Math.max(0.24, 1 - boss.depth * 0.72);
  const scale = boss.scale * (1 - boss.depth * 0.24);
  const tilt = Math.sin(state.time * 2.1) * 0.04;

  const drew = drawSprite(key, boss.x, boss.y + bobY, BOSS_CFG.drawW, {
    scale,
    alpha,
    tilt,
    flashKey: boss.hurtFlash > 0 ? key + 'Flash' : null
  });
  if (!drew) {
    ctx.save();
    ctx.fillStyle = '#2e7d3b';
    ctx.beginPath();
    ctx.ellipse(boss.x, boss.y + bobY, 72 * scale, 42 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (boss.state === 'stunned') {
    ctx.save();
    ctx.translate(boss.x, boss.y - 76);
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⭐  ⭐', Math.sin(state.time * 8) * 10, 0);
    ctx.restore();
  }
}

function render() {
  ctx.save();
  if (state.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * state.shake * 1.4, (Math.random() - 0.5) * state.shake * 1.4);
  }

  drawBackground();
  drawTelegraphs();

  // Ripples & expanding shield waves on water surface
  for (const r of state.ripples) {
    const p = r.life / r.dur;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.lineW;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r + (r.maxR - r.r) * p, (r.r + (r.maxR - r.r) * p) * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const w of state.shieldWaves) {
    const p = Math.min(1, w.life / w.dur);
    const ease = 1 - (1 - p) * (1 - p);
    const radius = w.r + (w.maxR - w.r) * ease;
    const alpha = Math.max(0, 1 - p);
    ctx.save();
    ctx.fillStyle = `rgba(34, 211, 238, ${(0.15 * alpha).toFixed(3)})`;
    ctx.strokeStyle = '#67e8f9';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 12;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 5 * (1 - p * 0.45);
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, radius, radius * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = `rgba(224, 247, 255, ${(0.82 * alpha).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, radius * 0.88, radius * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Contact shadows under 3/4 objects
  for (const o of state.obstacles) drawShadow(o.x, o.y + 18, o.r * 1.65, 11, 0.3);
  for (const p of state.pickups) drawShadow(p.x, p.y + 18, 22, 9, 0.25);
  for (const e of state.enemies) if (e.type !== 'torpedo' || e.warnT <= 0) drawShadow(e.x, e.y + 18, e.r * 1.35, 9, 0.25);
  drawShadow(state.boat.x, state.boat.y + 30, 62, 16, 0.3);
  if (state.boss.active) drawShadow(state.boss.x, state.boss.y + 52, 72 * state.boss.scale, 18 * state.boss.scale, 0.28);

  // Depth-sorted 3/4 render queue
  const drawList = [];
  for (const o of state.obstacles) {
    drawList.push({
      y: o.y,
      fn: () => {
        const key = o.type === 'log' ? 'obstacleLog' : 'obstacleRock';
        drawSprite(key, o.x, o.y + Math.sin(o.bob) * 2.5, o.drawW);
      }
    });
  }
  for (const p of state.pickups) {
    drawList.push({
      y: p.y,
      fn: () => {
        const key = p.type === 'heal' ? 'pickupHeal' : 'pickupSpecial';
        drawSprite(key, p.x, p.y + Math.sin(p.bob) * 4, p.drawW);
      }
    });
  }
  for (const e of state.enemies) {
    if (e.type === 'torpedo' && e.warnT > 0) continue;
    drawList.push({
      y: e.y,
      fn: () => {
        const key =
          e.type === 'perch'
            ? 'enemyPerch'
            : e.type === 'pike'
              ? 'enemyPike'
              : e.type === 'spitter'
                ? 'enemySpitter'
                : 'enemyTorpedo';
        drawSprite(key, e.x, e.y + Math.sin(e.phase) * 3.5, e.drawW, {
          flipX: ENEMY_CFG[e.type].flipX,
          flashKey: e.hurt > 0 ? key + 'Flash' : null
        });
      }
    });
  }
  drawList.push({ y: state.boat.y, fn: drawBoat });
  if (state.boss.active) {
    drawList.push({ y: state.boss.depth >= 0.45 ? -100 : state.boss.y, fn: drawBoss });
  }
  drawList.sort((a, b) => a.y - b.y);
  for (const item of drawList) item.fn();

  // Enemy projectiles (procedural turquoise water balls & wave crests)
  for (const eb of state.enemyBullets) {
    ctx.save();
    ctx.translate(eb.x, eb.y);
    if (eb.type === 'wave') {
      ctx.rotate(Math.atan2(eb.vy, eb.vx));
      ctx.fillStyle = 'rgba(224, 247, 255, 0.9)';
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-6, 0, 15, -0.95, 0.95);
      ctx.quadraticCurveTo(0, 0, -6 + Math.cos(-0.95) * 15, Math.sin(-0.95) * 15);
      ctx.fill();
      ctx.stroke();
    } else {
      // Spitter procedural turquoise water orb
      const grad = ctx.createRadialGradient(-2, -2, 1, 0, 0, eb.r);
      grad.addColorStop(0, '#ecfeff');
      grad.addColorStop(0.55, '#22d3ee');
      grad.addColorStop(1, '#0891b2');
      ctx.fillStyle = grad;
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(0, 0, eb.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Player bullets
  for (const bul of state.bullets) {
    ctx.save();
    if (bul.buckshot) {
      ctx.fillStyle = '#fb923c';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(bul.x, bul.y, bul.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(bul.x, bul.y, bul.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#fef9c3';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(bul.x, bul.y, bul.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Ejected shells
  for (const s of state.shells) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.globalAlpha = Math.min(1, s.life * 2.5);
    ctx.fillStyle = s.special ? '#f59e0b' : '#ef4444';
    ctx.fillRect(-3, -5, 6, 10);
    ctx.fillStyle = s.special ? '#fef08a' : '#fbbf24';
    ctx.fillRect(-3, 2, 6, 3);
    ctx.restore();
  }

  // Particles
  for (const p of state.particles) {
    const k = 1 - p.life / p.dur;
    ctx.save();
    ctx.globalAlpha = Math.max(0, k);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (0.4 + k * 0.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Desktop crosshair
  if (!state.isTouch && pointer.active && !pointer.draggingBoat && state.mode === 'boss') {
    ctx.save();
    ctx.translate(pointer.x, pointer.y);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.moveTo(-16, 0);
    ctx.lineTo(-7, 0);
    ctx.moveTo(7, 0);
    ctx.lineTo(16, 0);
    ctx.moveTo(0, -16);
    ctx.lineTo(0, -7);
    ctx.moveTo(0, 7);
    ctx.lineTo(0, 16);
    ctx.stroke();
    ctx.restore();
  }

  // Floating popups
  for (const pop of state.popups) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.6);
    ctx.font = `900 ${pop.size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  if (state.flashAlpha > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${state.flashAlpha})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  ctx.restore();
}

// =========================================================================
// MAIN LOOP
// =========================================================================
let lastTs = performance.now();

function loop(ts) {
  const dt = Math.min(Math.max(0, (ts - lastTs) / 1000), MAX_DT);
  lastTs = ts;

  if (!state.paused) {
    if (state.hitStop > 0) {
      state.hitStop = Math.max(0, state.hitStop - dt);
    } else {
      state.time += dt;
      updateWaterFlow(dt);

      if (state.bannerTimer > 0) {
        state.bannerTimer -= dt;
        if (state.bannerTimer <= 0) hideBanner();
      }

      if (state.mode === 'title') {
        state.boat.x = BOAT_CFG.startX + Math.sin(state.time * 0.9) * 18;
        state.boat.y = BOAT_CFG.startY + Math.sin(state.time * 1.4) * 14;
        state.boss.x = BOSS_CFG.homeX + Math.sin(state.time * 1.0) * 32;
        state.boss.y = BOSS_CFG.homeY + Math.sin(state.time * 1.5) * 26;
        state.boss.pose = Math.sin(state.time * 0.9) > 0.35 ? 'attack' : 'smug';
      } else if (state.mode === 'boss') {
        updateBoat(dt);
        updateBoss(dt);
        if (!updateBullets(dt)) {
          updateEnemyBullets(dt);
          updateEnemies(dt);
          updateObstacles(dt);
          updatePickups(dt);

          state.enemySpawnTimer -= dt;
          if (state.enemySpawnTimer <= 0) {
            const roll = Math.random();
            if (roll < 0.34) spawnEnemy('perch');
            else if (roll < 0.62) spawnEnemy('pike');
            else if (roll < 0.84) spawnEnemy('spitter');
            else spawnEnemy('torpedo');
            state.enemySpawnTimer = 2.6 - (state.boss.phase - 1) * 0.3 + Math.random() * 1.1;
          }
          state.obstacleSpawnTimer -= dt;
          if (state.obstacleSpawnTimer <= 0) {
            spawnObstacle();
            state.obstacleSpawnTimer = 4.2 + Math.random() * 2.4;
          }
          state.healSpawnTimer -= dt;
          if (state.healSpawnTimer <= 0) {
            spawnHealPickup();
            state.healSpawnTimer = 7.5 + Math.random() * 3.5;
          }
          state.specialSpawnTimer -= dt;
          if (state.specialSpawnTimer <= 0) {
            spawnSpecialPickup();
            state.specialSpawnTimer = SPECIAL.pickupSpawnMin + Math.random() * (SPECIAL.pickupSpawnMax - SPECIAL.pickupSpawnMin);
          }
          updateHUD();
        }
      }
      updateParticles(dt);
    }
  }

  render();
  requestAnimationFrame(loop);
}

// =========================================================================
// PAUSE & INPUT HANDLERS
// =========================================================================
function setPaused(paused) {
  if (state.mode !== 'boss') return;
  if (state.paused === paused) return;
  state.paused = paused;
  pauseOverlay.classList.toggle('hidden', !state.paused);
  if (state.paused) {
    resetInput();
    btnFire.classList.remove('is-pressed');
    btnDash.classList.remove('is-pressed');
    btnSpecial.classList.remove('is-pressed');
    SFX.suspend();
  } else {
    lastTs = performance.now();
    SFX.resume();
  }
}

function handleAutoPause() {
  if (state.mode === 'boss' && !state.paused) {
    setPaused(true);
  } else {
    resetInput();
    btnFire.classList.remove('is-pressed');
    btnDash.classList.remove('is-pressed');
    btnSpecial.classList.remove('is-pressed');
    SFX.suspend();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) handleAutoPause();
});
window.addEventListener('blur', handleAutoPause);
window.addEventListener('focus', () => {
  if (!state.paused) SFX.resume();
});

function toGameCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * W,
    y: ((clientY - rect.top) / rect.height) * H
  };
}

window.addEventListener(
  'pointerdown',
  (e) => {
    const nextIsTouch = e.pointerType === 'touch' ? true : e.pointerType === 'mouse' ? false : state.isTouch;
    if (nextIsTouch !== state.isTouch) {
      state.isTouch = nextIsTouch;
      updateFireVisibility();
      updateHUD();
    }
  },
  { passive: true }
);

canvas.addEventListener('pointerdown', (e) => {
  SFX.init();
  const pos = toGameCoords(e.clientX, e.clientY);
  if (e.pointerType === 'touch') {
    state.isTouch = true;
    updateFireVisibility();
    if (!pointer.draggingBoat || (e.isPrimary && e.pointerId !== pointer.boatPointerId)) {
      pointer.x = pos.x;
      pointer.y = pos.y;
      pointer.active = true;
      pointer.draggingBoat = true;
      pointer.boatPointerId = e.pointerId;
      pointer.dragOffsetX = state.boat.x - pos.x;
      pointer.dragOffsetY = state.boat.y - pos.y;
      if (Math.hypot(pointer.dragOffsetX, pointer.dragOffsetY) > 165) {
        pointer.dragOffsetX = 0;
        pointer.dragOffsetY = -18;
      }
    } else if (!state.paused && state.mode === 'boss') {
      requestFireShot(getAutoAimAngle());
    }
  } else {
    if (e.button !== 0) return;
    state.isTouch = false;
    updateFireVisibility();
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.down = true;
    pointer.downId = e.pointerId;
    pointer.active = true;
    if (!state.paused && state.mode === 'boss') {
      const m = getMuzzleWorld();
      state.boat.aimAngle = Math.max(-0.95, Math.min(0.95, Math.atan2(pos.y - m.y, pos.x - m.x)));
      requestFireShot(state.boat.aimAngle);
    }
  }
});

window.addEventListener('pointermove', (e) => {
  if (pointer.draggingBoat && e.pointerId === pointer.boatPointerId) {
    const pos = toGameCoords(e.clientX, e.clientY);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.active = true;
    pointer.moved = true;
    return;
  }
  if (!pointer.draggingBoat && e.pointerType !== 'touch') {
    const pos = toGameCoords(e.clientX, e.clientY);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.active = true;
    pointer.moved = true;
  }
});

function releasePointer(e) {
  if (e.pointerId === pointer.boatPointerId) {
    pointer.draggingBoat = false;
    pointer.boatPointerId = null;
  }
  if (releaseFirePointer(e.pointerId)) {
    btnFire.classList.remove('is-pressed');
  }
  if (e.pointerId === pointer.dashPointerId) {
    pointer.dashPointerId = null;
    btnDash.classList.remove('is-pressed');
  }
  if (e.pointerId === pointer.downId || e.pointerType !== 'touch') {
    pointer.down = false;
    pointer.downId = null;
  }
  btnSpecial.classList.remove('is-pressed');
}

window.addEventListener('pointerup', releasePointer);
window.addEventListener('pointercancel', releasePointer);

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  keys[e.code] = true;
  if (!state.paused && state.mode === 'boss') {
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') triggerDash();
    if (e.code === 'KeyR') startReload();
    if (e.code === 'KeyE') activateSpecial();
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    setPaused(!state.paused);
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function handleFirePointerDown(e) {
  e.preventDefault();
  e.stopPropagation();
  SFX.init();
  if (e.pointerId === pointer.boatPointerId) return;
  btnFire.classList.add('is-pressed');
  handleFirePress(e.pointerId, getAutoAimAngle());
}

btnFire.addEventListener('pointerdown', handleFirePointerDown);
fireZone.addEventListener('pointerdown', handleFirePointerDown);
btnFire.addEventListener('lostpointercapture', releasePointer);
fireZone.addEventListener('lostpointercapture', releasePointer);

btnDash.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  SFX.init();
  pointer.dashPointerId = e.pointerId;
  btnDash.classList.add('is-pressed');
  if (!state.paused && state.mode === 'boss') triggerDash();
});
btnDash.addEventListener('lostpointercapture', releasePointer);

btnSpecial.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  SFX.init();
  if (!btnSpecial.disabled && !state.paused && state.mode === 'boss') {
    btnSpecial.classList.add('is-pressed');
    activateSpecial();
  }
});
btnSpecial.addEventListener('lostpointercapture', releasePointer);

btnReload.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  SFX.init();
  if (!state.paused && state.mode === 'boss') startReload();
});

btnStart.addEventListener('click', startBattle);
btnRestartQuick.addEventListener('click', startBattle);
btnRestartPause.addEventListener('click', startBattle);
btnRestartEnd.addEventListener('click', startBattle);
btnPause.addEventListener('click', () => setPaused(!state.paused));
btnResume.addEventListener('click', () => setPaused(false));

btnMute.addEventListener('click', () => {
  const muted = SFX.setMuted(!SFX.muted);
  btnMute.textContent = muted ? '🔇' : '🔊';
});

btnFullscreen.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', syncFullscreenBtn);
document.addEventListener('webkitfullscreenchange', syncFullscreenBtn);

// Boot
loadAssets();
syncFullscreenBtn();
resetMatch('title');
requestAnimationFrame(loop);
