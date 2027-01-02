// =========================================================================
// MEGA-PIKE 3/4 HORIZONTAL BOSS DEMO (demo34) — Standalone ES Module
// =========================================================================

const W = 960;
const H = 540;
const MAX_DPR = 2;
const MAX_DT = 0.05;
const GAME_VERSION = 'v1.0.3';
const GAME_BUILD_DATE = '2027-01-01';
const RIVER_SCROLL_BOTTOM_Y = 510;
let riverBoundsReady = false;

// Pure cove river bounds matching demo34/assets/bg_river.jpg in 960x540 space
function getCoveRiverTopY(x) {
  const t = Math.max(0, Math.min(1, x / W));
  // Steeply clears willow roots/boulder on left, opens up toward upper-right waterfall
  if (t < 0.42) {
    const k = t / 0.42;
    return 282 - k * 90;
  }
  const k = (t - 0.42) / 0.58;
  return 192 - k * 28;
}

function getCoveRiverBottomY(x) {
  const t = Math.max(0, Math.min(1, x / W));
  if (t <= 0.6) return 510;
  const k = (t - 0.6) / 0.4;
  return 510 - k * 102;
}

// Flat horizontal channel on scrolling river (0% -> 82%), smoothly transitioning into cove contour
function getRiverTopY(x) {
  if (!riverBoundsReady) return getCoveRiverTopY(x);
  if (state.mode === 'approach') {
    const r = state.river;
    if (!r || (!r.bridgeEntered && r.coveX >= W)) {
      return RIVER_SCROLL_SHORE_Y;
    }
    const coveX = r.coveX;
    if (x >= coveX) return getCoveRiverTopY(x - coveX);
    return getVisualShoreContourY(x, coveX, coveX > 0.5);
  }
  return getCoveRiverTopY(x);
}

function getRiverBottomY(x) {
  if (!riverBoundsReady) return getCoveRiverBottomY(x);
  if (state.mode === 'approach') {
    const r = state.river;
    if (!r || (!r.bridgeEntered && r.coveX >= W) || x < r.coveX) {
      return RIVER_SCROLL_BOTTOM_Y;
    }
    return getCoveRiverBottomY(x - r.coveX);
  }
  return getCoveRiverBottomY(x);
}

function getRiverSpan(x = W * 0.5) {
  const top = getRiverTopY(x);
  const bottom = getRiverBottomY(x);
  return {
    top,
    bottom,
    height: bottom - top,
    mid: (top + bottom) * 0.5
  };
}

const DEFAULT_DIFFICULTY = 'normal';
const DIFFICULTY_STORAGE_KEY = 'demo34_difficulty';
const TEST_MODE_STORAGE_KEY = 'demo34_test_mode';

const DIFFICULTIES = {
  easy: {
    key: 'easy',
    label: 'Новачок',
    boatMaxHp: 6,
    maxArmor: 0,
    bossHp: 360,
    enemyHp: { perch: 20, pike: 20, spitter: 30, torpedo: 10 },
    speedMult: 0.88,
    spawnRateMult: 0.85,
    stunDur: 1.8,
    stunDmgMult: 1.35,
    noTelegraphs: false
  },
  normal: {
    key: 'normal',
    label: 'Рибалка',
    boatMaxHp: 5,
    maxArmor: 0,
    bossHp: 580,
    enemyHp: { perch: 30, pike: 30, spitter: 40, torpedo: 20 },
    speedMult: 1.0,
    spawnRateMult: 1.0,
    stunDur: 1.45,
    stunDmgMult: 1.25,
    noTelegraphs: true
  },
  hard: {
    key: 'hard',
    label: 'Хижак',
    boatMaxHp: 4,
    maxArmor: 2,
    bossHp: 720,
    enemyHp: { perch: 40, pike: 40, spitter: 60, torpedo: 30 },
    speedMult: 1.15,
    spawnRateMult: 1.18,
    stunDur: 1.15,
    stunDmgMult: 1.2,
    noTelegraphs: true
  }
};

function getDifficultyConfig(key = state.difficulty) {
  return DIFFICULTIES[key] || DIFFICULTIES[DEFAULT_DIFFICULTY];
}

function isHardMode() {
  return state.difficulty === 'hard';
}

function hasNoTelegraphs() {
  return Boolean(getDifficultyConfig().noTelegraphs);
}

const BOAT_BASE_SPEED = 355; // Smooth water-glide top speed (midpoint between 310 and 428)

const BOAT_CFG = {
  maxHp: 5,
  maxArmor: 2,
  drawW: 162,
  drawH: 105,
  muzzleNormX: 0.97,
  muzzleNormY: 0.26,
  minX: 88,
  maxX: 525,
  speed: BOAT_BASE_SPEED,
  accelLerp: 11,
  decelLerp: 10,
  reverseLerp: 15,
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
  homeX: 748,
  homeY: 300,
  minX: 545,
  maxX: 788,
  attackCdBase: 2.45,
  attackCdPhaseStep: 0.42,
  attackCdMin: 1.35,
  diveDur: 0.62,
  divePlungeDur: 0.65,
  ambushTrackDur: 1.35,
  ambushTrackDurP3: 1.05,
  ambushLockDur: 0.6,
  hardDivePlungeDur: 0.46,
  hardAmbushTrackDur: 0.92,
  hardAmbushTrackDurP3: 0.74,
  hardAmbushLockDur: 0.24,
  breachDur: 0.58,
  breachJumpDur: 0.88,
  breachJumpHeight: 116,
  breachHitRadius: 78,
  grabHitRadius: 100,
  lungeWarnDur: 0.8,
  lungeWarnDurP3: 0.64,
  lungeSpeedBase: 580,
  lungeSpeedPhaseStep: 65,
  summonTriggerT: 0.24,
  summonDur: 1.25,
  diveDmgMult: 0.25,
  diveHitRadius: 44
};

const BOSS_SIZE_MULT = 1.18;
const BOSS_GRAB_SIZE_MULT = 1.12;
const TEASER_HOME_X = 768; // -27 px from 795 for 1.18x right-edge safety

function getBossPoseScaleMult(spriteKey) {
  return spriteKey === 'bossGrabA' || spriteKey === 'bossGrabB'
    ? BOSS_GRAB_SIZE_MULT
    : BOSS_SIZE_MULT;
}

const BOSS_SWIM_CYCLE = ['bossSwimA', 'bossSwimC', 'bossSwimB', 'bossSwimD'];
function getBossSwimKey() {
  return 'bossSwimA';
}
function isBossSwimKey(key) {
  return key === 'bossSwimA' || key === 'bossSwimB' || key === 'bossSwimC' || key === 'bossSwimD';
}

const PERCH_SWIM_CYCLE = ['enemyPerch', 'enemyPerch3', 'enemyPerch2', 'enemyPerch4'];
const TORPEDO_SWIM_CYCLE = ['enemyTorpedo', 'enemyTorpedo3', 'enemyTorpedo2', 'enemyTorpedo4'];
const PIKE_SWIM_CYCLE = ['enemyPike', 'enemyPike3', 'enemyPike2', 'enemyPike4'];
function getEnemySwimKey(cycle) {
  return cycle[0];
}

const BOAT_GRAB_CFG = {
  cooldown: 16.0,
  approachDur: 0.72,
  hardApproachDur: 0.52,
  holdDur: { easy: 2.8, normal: 2.5, hard: 2.4 },
  tapsNeeded: { easy: 3, normal: 4, hard: 5 },
  bonkDmgToBoss: 12,
  bonkSpecialCharge: 10,
  bonkStunDur: 0.65,
  bonkStunDmgMultHard: 1.35,
  breachStunDur: 1.0,
  breachStunDurHard: 0.75,
  breachStunDmgMultHard: 2.0,
  failDamage: 1,
  failDamageHard: 2,
  grabExitDashGuard: 0.25
};

function getBoatGrabHoldDur() {
  return BOAT_GRAB_CFG.holdDur[state.difficulty] || 2.5;
}

const LEVEL1_PACE = {
  approachDuration: 65,
  teaserDamageCapPerAppear: 0.05,
  teaserTotalDamageCap: 0.10,
  minSafeCorridorPx: 112,
  flowSpeedMultStart: 0.85,
  flowSpeedMultEnd: 1.55,
  flowSpeedMultCalmTension: 1.75,
  warmupEnd: 0.20,
  teaser1End: 0.30,
  rapidsEnd: 0.55,
  teaser2End: 0.68,
  breatherStart: 0.855,
  onslaughtEnd: 0.90,
  guaranteedSpecialPct: 0.15,
  teaser1: {
    triggerPct: 0.20,
    duration: 7.0,
    enterDur: 1.25,
    windupDur: 1.15,
    strikeDur: 2.8,
    diveDur: 1.8,
    zoneHeightFrac: 0.25,
    whirlpoolCount: 1,
    tailWaveCount: 2,
    tailWaveInterval: 1.05,
    spawnSuppressMult: 2.6
  },
  teaser2: {
    triggerPct: 0.55,
    duration: 8.0,
    enterDur: 1.15,
    windupDur: 1.1,
    strikeDur: 3.95,
    diveDur: 1.8,
    zoneHeightFrac: 0.50,
    whirlpoolCount: 2,
    tailWaveCount: 2,
    tailWaveInterval: 1.25,
    spawnSuppressMult: 1.9
  },
  whirlpool: {
    radiusFrac: 0.125,
    aspectX: 1.38,
    eyeFrac: 0.34,
    telegraphDur: 0.8,
    activeDur: 5.4,
    fadeDur: 0.55,
    driftSpeed: 46,
    pullStrength: 175,
    swirlRatio: 0.26,
    swirlSpeed: 4.8,
    hardMinBoatDist: 165
  },
  tailWave: {
    telegraphDur: 0.55,
    speed: 315,
    width: 64,
    life: 4.2
  },
  calmShadow: {
    hardFinalShadowSec: 0.24
  }
};

const ENEMY_CFG = {
  perch: { hp: 30, score: 35, r: 22, drawW: 66, speed: 150, flipX: false },
  pike: { hp: 30, score: 50, r: 24, drawW: 104, speed: 156, flipX: false },
  spitter: { hp: 40, score: 75, r: 26, drawW: 78, speed: 96, fireCd: 2.25, spitSpeed: 265, flipX: false },
  torpedo: { hp: 20, score: 65, r: 22, drawW: 112, speed: 580, warnT: 0.72, flipX: false }
};
const PERCH_DASH_CFG = {
  cdMin: 2.4,
  cdMax: 3.2,
  warnDur: 0.22, // easy only (!hasNoTelegraphs())
  dur: 0.25,     // ~95 px burst on normal (84 px easy / 109 px hard)
  speed: 380,
  minX: 240,
  maxX: 860,
  minBoatDist: 145
};
const SPITTER_SPIT_ANIM_DUR = 0.28;
const BOSS_INTRO_DUR = 1.45;

const OBSTACLE_CFG = {
  log: { r: 24, drawW: 116, hp: 35, score: 20, destructible: true },
  rock: { r: 24, drawW: 82, hp: 999, score: 0, destructible: false },
  speed: 98
};
const ROCK_VARIANTS = [
  { spriteKey: 'obstacleRock', drawW: 82, r: 24, submerge: 0.42, collarHalfWScale: 0.42 },
  { spriteKey: 'obstacleRock2', drawW: 90, r: 25, submerge: 0.45, collarHalfWScale: 0.44 },
  { spriteKey: 'obstacleRock3', drawW: 68, r: 23, submerge: 0.40, collarHalfWScale: 0.44 },
  { spriteKey: 'obstacleRock4', drawW: 78, r: 21, submerge: 0.40, collarHalfWScale: 0.44 }
];
const BOSS_OBSTACLE_TYPES = ['log'];
const COVE_NO_ROCK_PROGRESS = 0.80;
const BOSS_LOG_SPEED_MULT = 0.7;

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
  bgBankScroll: './assets/bg_bank_scroll.jpg',
  bgWaterScroll: './assets/bg_water_scroll.jpg',
  bgCoveTransition: './assets/bg_cove_transition.jpg',
  fgCattails: './assets/fg_cattails_cluster.png',
  fgReedsTall: './assets/fg_reeds_tall.webp',
  fgFernBush: './assets/fg_fern_bush.webp',
  fgLilypadCluster: './assets/fg_lilypad_cluster.webp',
  envAlgaeRibbon: './assets/env_algae_ribbon.webp',
  envAlgaeBush: './assets/env_algae_bush.webp',
  envLilypadSmall: './assets/env_lilypad_small.webp',
  fxWhirlpoolSpiral: './assets/fx_whirlpool_spiral.webp',
  boat: './assets/boat.png',
  boatRowA: './assets/boat_row_a.webp',
  boatRowB: './assets/boat_row_b.webp',
  boatRowC: './assets/boat_row_c.webp',
  boatShoot: './assets/boat_shoot.webp',
  boatOarUp: './assets/boat_oar_up.webp',
  boatOarBonk: './assets/boat_oar_bonk.webp',
  bossGrabA: './assets/boss_pike_grab_a.webp',
  bossGrabB: './assets/boss_pike_grab_b.webp',
  bossTailSlam: './assets/boss_pike_tail_slam.webp',
  bossStun: './assets/boss_pike_stun.webp',
  fxTailWave: './assets/fx_tail_wave.webp',
  bossSwimA: './assets/boss_pike_swim_a.png',
  bossSwimB: './assets/boss_pike_swim_b.png',
  bossSwimC: './assets/boss_pike_swim_c.webp',
  bossSwimD: './assets/boss_pike_swim_d.webp',
  bossSmug: './assets/boss_pike_smug_clean.png',
  bossAttack: './assets/boss_pike_attack_clean.png',
  bossDive: './assets/boss_pike_dive.png',
  enemyPerch: './assets/enemy_perch.png',
  enemyPerch2: './assets/enemy_perch_2.png',
  enemyPerch3: './assets/enemy_perch_3.webp',
  enemyPerch4: './assets/enemy_perch_4.webp',
  enemyPike: './assets/enemy_pike.png',
  enemyPike2: './assets/enemy_pike_2.png',
  enemyPike3: './assets/enemy_pike_3.webp',
  enemyPike4: './assets/enemy_pike_4.webp',
  enemySpitterIdle: './assets/enemy_spitter_idle.png',
  enemySpitterCharge: './assets/enemy_spitter_charge.webp',
  enemySpitterSpit: './assets/enemy_spitter_spit.png',
  enemyTorpedo: './assets/enemy_torpedo.png',
  enemyTorpedo2: './assets/enemy_torpedo_2.png',
  enemyTorpedo3: './assets/enemy_torpedo_3.webp',
  enemyTorpedo4: './assets/enemy_torpedo_4.webp',
  obstacleLog: './assets/obstacle_log.png',
  obstacleRock: './assets/obstacle_rock.png',
  obstacleRock2: './assets/obstacle_rock_2.webp',
  obstacleRock3: './assets/obstacle_rock_3.webp',
  obstacleRock4: './assets/obstacle_rock_4.webp',
  pickupHeal: './assets/pickup_heal.png',
  pickupSpecial: './assets/pickup_special.png'
};

// Calibrated from Step A pixel measurements so 2-frame pairs never jump on toggle
const SPRITE_ALIGN = {
  boat: { drawScale: 1.0, anchorX: 0.5, anchorY: 0.54 },
  // Shared 448x368 grid across all 6 animated boat frames (0 px hull jump)
  boatRowA: { drawScale: 1.138, anchorX: 0.472, anchorY: 0.605 },
  boatRowB: { drawScale: 1.138, anchorX: 0.472, anchorY: 0.605 },
  boatRowC: { drawScale: 1.138, anchorX: 0.472, anchorY: 0.605 },
  boatShoot: { drawScale: 1.138, anchorX: 0.472, anchorY: 0.605 },
  boatOarUp: { drawScale: 1.138, anchorX: 0.472, anchorY: 0.605 },
  boatOarBonk: { drawScale: 1.138, anchorX: 0.472, anchorY: 0.605 },
  bossSwimA: { drawScale: 1.32, anchorX: 0.5, anchorY: 0.5 },
  bossSwimB: { drawScale: 1.32, anchorX: 0.5, anchorY: 0.5 },
  bossSwimC: { drawScale: 1.34, anchorX: 0.5, anchorY: 0.515 },
  bossSwimD: { drawScale: 1.35, anchorX: 0.5, anchorY: 0.465 },
  bossSmug: { drawScale: 0.96, anchorX: 0.52, anchorY: 0.46 },
  bossAttack: { drawScale: 1.06, anchorX: 0.52, anchorY: 0.46 },
  bossDive: { drawScale: 1.16, anchorX: 0.48, anchorY: 0.48 },
  bossGrabA: { drawScale: 1.12, anchorX: 0.42, anchorY: 0.43 },
  bossGrabB: { drawScale: 1.12, anchorX: 0.42, anchorY: 0.68 },
  bossTailSlam: { drawScale: 1.14, anchorX: 0.5, anchorY: 0.60 },
  bossStun: { drawScale: 1.32, anchorX: 0.5, anchorY: 0.58 },
  enemyPerch: { drawScale: 1.0, anchorX: 0.5, anchorY: 0.515 },
  enemyPerch2: { drawScale: 0.94, anchorX: 0.5, anchorY: 0.53 },
  enemyPerch3: { drawScale: 1.08, anchorX: 0.5, anchorY: 0.515 },
  enemyPerch4: { drawScale: 1.09, anchorX: 0.5, anchorY: 0.518 },
  enemyTorpedo: { drawScale: 1.0, anchorX: 0.5, anchorY: 0.56 },
  enemyTorpedo2: { drawScale: 0.99, anchorX: 0.5, anchorY: 0.49 },
  enemyTorpedo3: { drawScale: 1.02, anchorX: 0.5, anchorY: 0.54 },
  enemyTorpedo4: { drawScale: 1.06, anchorX: 0.5, anchorY: 0.52 },
  enemyPike: { drawScale: 1.0, anchorX: 0.5, anchorY: 0.5 },
  enemyPike2: { drawScale: 0.9, anchorX: 0.5, anchorY: 0.35 },
  enemyPike3: { drawScale: 0.96, anchorX: 0.5, anchorY: 0.60 },
  enemyPike4: { drawScale: 1.0, anchorX: 0.5, anchorY: 0.53 },
  enemySpitterIdle: { drawScale: 1.0, anchorX: 0.5, anchorY: 0.52 },
  enemySpitterCharge: { drawScale: 1.12, anchorX: 0.5, anchorY: 0.52 },
  enemySpitterSpit: { drawScale: 1.06, anchorX: 0.5, anchorY: 0.52 },
  obstacleLog: { drawScale: 1.0, anchorX: 0.5, anchorY: 0.5 },
  obstacleRock: { drawScale: 1.0, anchorX: 0.5, anchorY: 0.54 },
  obstacleRock2: { drawScale: 1.0, anchorX: 0.5, anchorY: 0.54 },
  obstacleRock3: { drawScale: 1.0, anchorX: 0.52, anchorY: 0.62 },
  obstacleRock4: { drawScale: 1.0, anchorX: 0.5, anchorY: 0.56 },
  pickupHeal: { drawScale: 1.0, anchorX: 0.5, anchorY: 0.5 },
  pickupSpecial: { drawScale: 1.0, anchorX: 0.5, anchorY: 0.5 }
};

// Constant reference body heights so waterline stays stable across curled-tail frames
const ENEMY_REF_H = {
  perch: 52,
  torpedo: 47,
  pike: 38,
  spitter: 72
};

// Measured open-mouth lips coordinate on enemy_spitter_spit.png (facing LEFT)
const SPITTER_MOUTH_NORM = { x: 0.1, y: 0.616 };

// Dynamic river scroll geometry (in 960x540 canvas space)
const RIVER_SCROLL_SHORE_Y = 184;
const BANK_DRAW_H = 228;
const BANK_TILE_W = 960;
const WATER_TOP_Y = 172;
const WATER_DRAW_H = H - WATER_TOP_Y;
const WATER_TILE_W = 960;
const WATER_SCROLL_BASE = 148;
const BANK_PARALLAX = 0.35;
const COVE_SEAM_W = 120;
const COVE_BRIDGE_W = 696;
const COVE_BRIDGE_ADVANCE = COVE_BRIDGE_W - COVE_SEAM_W; // 576 px
const COVE_BRIDGE_LEFT_FEATHER = 110;
const COVE_BRIDGE_START = 0.82;
const COVE_SETTLE_END = 0.965;

const BRIDGE_SHORE_CONTOUR = [
  [440, RIVER_SCROLL_SHORE_Y],
  [480, 224],
  [536, 238],
  [556, 268],
  [COVE_BRIDGE_ADVANCE, 296]
];
const COVE_SHORE_CONTOUR = [
  [0, 302],
  [64, 301],
  [92, 286],
  [116, 256],
  [150, 236],
  [245, 212],
  [403, 192],
  [W, getCoveRiverTopY(W)]
];

function samplePolylineY(pts, lx) {
  if (lx <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    if (lx <= x1) {
      const [x0, y0] = pts[i - 1];
      const t = (lx - x0) / Math.max(0.001, x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return pts[pts.length - 1][1];
}

function isCoveBridgeActive() {
  return Boolean(state.river && state.river.bridgeEntered && state.river.coveX > 0.5);
}

function getVisualShoreContourY(x, coveX, bridgeActive = isCoveBridgeActive()) {
  if (x >= coveX) {
    return samplePolylineY(COVE_SHORE_CONTOUR, x - coveX);
  }
  if (!bridgeActive) return RIVER_SCROLL_SHORE_Y;
  const bx = x - (coveX - COVE_BRIDGE_ADVANCE);
  if (bx <= BRIDGE_SHORE_CONTOUR[0][0]) return RIVER_SCROLL_SHORE_Y;
  return samplePolylineY(BRIDGE_SHORE_CONTOUR, bx);
}

const assets = {};
const silhouetteCache = {};
const riverCache = {
  bankFeathered: null,
  coveLeftEdge: null,
  coveBridgeLeftEdge: null
};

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

function makeFeatheredBankCanvas(img) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  // Bottom ~25% (~57 px in 960x540 space) S-curve fade dissolves bank reflection into scrolling water
  const grad = g.createLinearGradient(0, c.height * 0.75, 0, c.height);
  grad.addColorStop(0.0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.28, 'rgba(0,0,0,0.88)');
  grad.addColorStop(0.58, 'rgba(0,0,0,0.42)');
  grad.addColorStop(0.84, 'rgba(0,0,0,0.10)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  return c;
}

function makeFeatheredCoveEdgeCanvas(img) {
  const edgeW = Math.max(8, Math.round(img.naturalWidth * (COVE_SEAM_W / W)));
  const natH = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = edgeW;
  c.height = natH;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, edgeW, natH, 0, 0, edgeW, natH);

  const smoothstep01 = (v) => {
    const t = Math.max(0, Math.min(1, v));
    return t * t * (3 - 2 * t);
  };
  const cornerPeakEnd = Math.sin(0.85 * Math.PI);
  const imgData = g.getImageData(0, 0, edgeW, natH);
  const data = imgData.data;

  // Organic wavy left contour (no straight vertical cut or 90-deg boulder corner over open water)
  for (let y = 0; y < natH; y++) {
    const yn = y / natH;
    const wobble =
      (Math.sin(yn * 34.0 + 0.7) * 0.027 + Math.sin(yn * 71.0 + 2.1) * 0.013) * edgeW;
    let startX;
    let fadeW;
    if (yn <= 0.37) {
      startX = 0;
      fadeW = edgeW * 0.42 + wobble * 0.6;
    } else if (yn <= 0.50) {
      const t = smoothstep01((yn - 0.37) / 0.13);
      startX = edgeW * (0.033 + 0.067 * t) + wobble * 0.7;
      fadeW = edgeW * (0.42 - 0.18 * t);
    } else if (yn <= 0.575) {
      const t = smoothstep01((yn - 0.50) / 0.075);
      const cornerCurve = Math.sin(t * Math.PI * 0.85);
      startX = edgeW * (0.1 + 0.133 * cornerCurve) + wobble * 0.6;
      fadeW = edgeW * (0.24 + 0.38 * t);
    } else if (yn <= 0.64) {
      const t = smoothstep01((yn - 0.575) / 0.065);
      startX = edgeW * (0.1 + 0.133 * cornerPeakEnd) * (1 - t) + wobble * 0.4 * (1 - t);
      fadeW = edgeW * (0.62 + 0.38 * t);
    } else {
      startX = 0;
      fadeW = edgeW;
    }

    startX = Math.max(0, startX);
    fadeW = Math.max(Math.round(edgeW * 0.1), Math.min(edgeW - startX, fadeW));
    const endX = Math.min(edgeW, Math.ceil(startX + fadeW));
    const rowOff = y * edgeW * 4;

    for (let x = 0; x < endX; x++) {
      const idx = rowOff + x * 4;
      let a;
      if (x <= startX) {
        a = 0;
      } else {
        const u = Math.max(0, Math.min(1, (x - startX) / fadeW));
        a = 0.5 - 0.5 * Math.cos(Math.PI * u);
      }
      data[idx + 3] = Math.round(data[idx + 3] * a);
    }
  }
  g.putImageData(imgData, 0, 0);
  return c;
}

function makeFeatheredBridgeLeftCanvas(img) {
  const edgeW = Math.max(8, Math.round(img.naturalWidth * (COVE_BRIDGE_LEFT_FEATHER / COVE_BRIDGE_W)));
  const natH = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = edgeW;
  c.height = natH;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, edgeW, natH, 0, 0, edgeW, natH);
  const imgData = g.getImageData(0, 0, edgeW, natH);
  const data = imgData.data;
  for (let x = 0; x < edgeW; x++) {
    const a = 0.5 - 0.5 * Math.cos(Math.PI * ((x + 0.5) / edgeW));
    for (let y = 0; y < natH; y++) {
      const idx = (y * edgeW + x) * 4;
      data[idx + 3] = Math.round(data[idx + 3] * a);
    }
  }
  g.putImageData(imgData, 0, 0);
  return c;
}

function loadAssets() {
  for (const [key, src] of Object.entries(ASSET_PATHS)) {
    const img = new Image();
    img.decoding = 'sync';
    let retried = false;
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
      if (key.startsWith('boat')) {
        silhouetteCache[key + 'Armor'] = makeSilhouetteCanvas(img, '#22d3ee', 8);
      } else if (key === 'bgBankScroll') {
        riverCache.bankFeathered = makeFeatheredBankCanvas(img);
      } else if (key === 'bgRiver') {
        riverCache.coveLeftEdge = makeFeatheredCoveEdgeCanvas(img);
      } else if (key === 'bgCoveTransition') {
        riverCache.coveBridgeLeftEdge = makeFeatheredBridgeLeftCanvas(img);
      } else if (key.startsWith('boss') || key.startsWith('enemy')) {
        silhouetteCache[key + 'Flash'] = makeSilhouetteCanvas(img, '#ffffff', 0);
      }
    };
    img.onerror = () => {
      if (!retried) {
        retried = true;
        img.src = `${src}?r=1`;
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

function resolveRockSpriteKey(preferredKey) {
  if (preferredKey && isImgReady(preferredKey)) return preferredKey;
  for (let i = 0; i < ROCK_VARIANTS.length; i++) {
    const k = ROCK_VARIANTS[i].spriteKey;
    if (isImgReady(k)) return k;
  }
  return 'obstacleRock';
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

  oarBonk(finisher = false) {
    this._tone(240, 135, 0.095, 'triangle', finisher ? 0.24 : 0.19, 0);
    this._tone(420, 180, 0.08, 'sine', finisher ? 0.16 : 0.12, 0.005);
    this._noise(0.065, 1150, 'bandpass', finisher ? 0.18 : 0.13, 0, 1.9);
    if (finisher) {
      this._tone(320, 520, 0.18, 'triangle', 0.15, 0.07);
      this._noise(0.24, 980, 'bandpass', 0.17, 0.05, 0.75);
    }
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
const hudDiffBadge = document.getElementById('hudDiffBadge');
const approachProgressWrap = document.getElementById('approachProgressWrap');
const approachPct = document.getElementById('approachPct');
const approachFill = document.getElementById('approachFill');
const approachBoatMark = document.getElementById('approachBoatMark');
const bossBarWrap = document.getElementById('bossBarWrap');
const bossPhaseTag = document.getElementById('bossPhaseTag');
const bossHpFill = document.getElementById('bossHpFill');
const scoreText = document.getElementById('scoreText');
const btnRestartQuick = document.getElementById('btnRestartQuick');
const btnFullscreen = document.getElementById('btnFullscreen');
const btnMute = document.getElementById('btnMute');
const btnPause = document.getElementById('btnPause');
const devPanel = document.getElementById('devPanel');
const btnDevToggle = document.getElementById('btnDevToggle');
const devToolbar = document.getElementById('devToolbar');
const btnDevGod = document.getElementById('btnDevGod');
const btnDevFreeze = document.getElementById('btnDevFreeze');
const btnDevBack = document.getElementById('btnDevBack');
const btnDevStep = document.getElementById('btnDevStep');
const btnDevSnap = document.getElementById('btnDevSnap');
const btnDevDbg = document.getElementById('btnDevDbg');
const btnDevTeaser = document.getElementById('btnDevTeaser');
const btnDevBoss = document.getElementById('btnDevBoss');
const devToast = document.getElementById('devToast');
const bottomControls = document.getElementById('bottomControls');
const joystickZone = document.getElementById('joystickZone');
const joystickBase = document.getElementById('joystickBase');
const joystickStick = document.getElementById('joystickStick');
const fireZone = document.getElementById('fireZone');
const btnReload = document.getElementById('btnReload');
const btnDash = document.getElementById('btnDash');
const dashLabel = document.getElementById('dashLabel');
const btnSpecial = document.getElementById('btnSpecial');
const specialLabel = document.getElementById('specialLabel');
const specialSub = document.getElementById('specialSub');
const btnFire = document.getElementById('btnFire');
const btnFireLabel = btnFire.querySelector('.btn-fire-label');
const banner = document.getElementById('banner');
const bannerText = document.getElementById('bannerText');
const startOverlay = document.getElementById('startOverlay');
const startPill = document.getElementById('startPill');
const btnMenuTestToggle = document.getElementById('btnMenuTestToggle');
const difficultyPicker = document.getElementById('difficultyPicker');
const btnStart = document.getElementById('btnStart');
const btnStartBossDirect = document.getElementById('btnStartBossDirect');
const pauseOverlay = document.getElementById('pauseOverlay');
const pauseDiffBadge = document.getElementById('pauseDiffBadge');
const btnResume = document.getElementById('btnResume');
const btnRestartPause = document.getElementById('btnRestartPause');
const btnMenuPause = document.getElementById('btnMenuPause');
const endOverlay = document.getElementById('endOverlay');
const endEmoji = document.getElementById('endEmoji');
const endTitle = document.getElementById('endTitle');
const endSubtitle = document.getElementById('endSubtitle');
const endScore = document.getElementById('endScore');
const endKills = document.getElementById('endKills');
const btnRestartEnd = document.getElementById('btnRestartEnd');
const btnMenuEnd = document.getElementById('btnMenuEnd');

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
  boatPointerId: null,
  dashPointerId: null,
  fireBtnDown: false,
  firePointerId: null,
  moved: false,
  active: false
};

const joystick = {
  active: false,
  moveX: 0,
  moveY: 0,
  smoothX: 0,
  smoothY: 0,
  smoothRate: 20,
  deadzone: 0.10,
  fullRadius: 0.92,
  curveExp: 1.55,
  anchorClientX: 0,
  anchorClientY: 0,
  maxR: 38
};

const flowStreaks = Array.from({ length: 30 }, (_, i) => {
  const laneT = (i + 0.5) / 30;
  return {
    x: Math.random() * W,
    laneT,
    len: 36 + laneT * 52 + Math.random() * 34,
    speed: (78 + Math.random() * 44) * (0.62 + laneT * 0.78),
    phase: Math.random() * Math.PI * 2,
    tier: i % 3 // 0: crisp crest, 1: cyan ribbon, 2: soft foam band
  };
});

// Lightweight foreground water sheen & foam ribbons drifting over submerged silhouettes
const foregroundSheen = Array.from({ length: 18 }, (_, i) => {
  const laneT = (i + 0.5) / 18;
  return {
    x: Math.random() * W,
    laneT,
    len: 34 + laneT * 42 + Math.random() * 38,
    speed: (102 + Math.random() * 54) * (0.68 + laneT * 0.68),
    phase: Math.random() * Math.PI * 2,
    kind: i % 3 // 0: sunlight glint, 1: turquoise sheen band, 2: thin froth line
  };
});

// Reusable current markers drifting right -> left (leaves, twigs, foam clusters, bubbles, duckweed)
const DEBRIS_KINDS = ['leaf', 'twig', 'foam', 'bubble', 'duckweed'];
const riverDebris = Array.from({ length: 24 }, (_, i) => {
  const laneT = 0.06 + Math.random() * 0.88;
  return {
    kind: DEBRIS_KINDS[i % DEBRIS_KINDS.length],
    x: Math.random() * W,
    laneT,
    speed: (96 + Math.random() * 48) * (0.65 + laneT * 0.72),
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 2.1,
    size: 2.6 + laneT * 2.4 + Math.random() * 1.4,
    phase: Math.random() * Math.PI * 2
  };
});

// Reusable circular buffer of stern foam wake puffs (no per-frame allocation)
const boatWakePool = Array.from({ length: 16 }, () => ({
  active: false,
  x: 0,
  y: 0,
  life: 0,
  dur: 0.45,
  r: 6,
  boost: false
}));
let wakePoolIdx = 0;

// Reusable circular buffer of boat oar-blade ripples & droplets (limit 28, no per-frame allocation)
const OAR_RIPPLE_MAX = 28;
const oarRipples = Array.from({ length: OAR_RIPPLE_MAX }, () => ({
  active: false,
  kind: 'ring', // 'ring' | 'drop'
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  life: 0,
  dur: 0.7,
  rx: 5,
  maxRx: 24,
  alpha: 0.48,
  boost: false
}));
let oarRippleIdx = 0;

let nextShotId = 0;

function loadSavedDifficulty() {
  try {
    const raw = localStorage.getItem(DIFFICULTY_STORAGE_KEY);
    if (raw && DIFFICULTIES[raw]) return raw;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_DIFFICULTY;
}

function saveDifficulty(key) {
  try {
    localStorage.setItem(DIFFICULTY_STORAGE_KEY, key);
  } catch {
    // ignore storage errors
  }
}

function loadInitialTestMode() {
  try {
    const params = new URLSearchParams(window.location.search);
    const paramVal = params.get('test');
    if (paramVal === '1') {
      localStorage.setItem(TEST_MODE_STORAGE_KEY, '1');
      return true;
    }
    if (paramVal === '0') {
      localStorage.setItem(TEST_MODE_STORAGE_KEY, '0');
      return false;
    }
    return localStorage.getItem(TEST_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveTestMode(enabled) {
  try {
    localStorage.setItem(TEST_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

const dev = {
  enabled: false,
  panelOpen: true,
  god: false,
  frozen: false,
  stepQueue: 0,
  debugOverlay: false,
  toastTimer: null
};

const DEV_REWIND_MAX = 240;
const rewindBuf = [];
let devBackDelayTimer = null;
let devBackRepeatTimer = null;
let devBackPointerId = null;

function stopDevBackHold() {
  if (devBackDelayTimer !== null) {
    clearTimeout(devBackDelayTimer);
    devBackDelayTimer = null;
  }
  if (devBackRepeatTimer !== null) {
    clearInterval(devBackRepeatTimer);
    devBackRepeatTimer = null;
  }
  devBackPointerId = null;
}

function clearRewindBuffer() {
  rewindBuf.length = 0;
  stopDevBackHold();
  if (btnDevBack) btnDevBack.disabled = true;
}

function cloneObjList(arr) {
  if (!arr) return [];
  const out = new Array(arr.length);
  for (let i = 0; i < arr.length; i++) out[i] = { ...arr[i] };
  return out;
}

function restoreObjPool(target, source) {
  if (!target || !source) return;
  const n = Math.min(target.length, source.length);
  for (let i = 0; i < n; i++) Object.assign(target[i], source[i]);
}

function captureRewindSnapshot() {
  if (!dev.enabled) return;
  if (rewindBuf.length >= DEV_REWIND_MAX) rewindBuf.shift();
  const r = state.river;
  const ap = state.approach;
  rewindBuf.push({
    mode: state.mode,
    time: state.time,
    score: state.score,
    kills: state.kills,
    shake: state.shake,
    hitStop: state.hitStop,
    flashAlpha: state.flashAlpha,
    bannerTimer: state.bannerTimer,
    bannerText: bannerText ? bannerText.textContent : '',
    bannerHidden: banner ? banner.classList.contains('hidden') : true,
    specialCharge: state.specialCharge,
    specialActive: state.specialActive,
    specialAmmo: state.specialAmmo,
    specialWasReady: state.specialWasReady,
    enemySpawnTimer: state.enemySpawnTimer,
    obstacleSpawnTimer: state.obstacleSpawnTimer,
    lastRockKey: state.lastRockKey,
    healSpawnTimer: state.healSpawnTimer,
    specialSpawnTimer: state.specialSpawnTimer,
    boat: { ...state.boat },
    boss: { ...state.boss },
    river: {
      bankScrollX: r.bankScrollX,
      waterScrollX: r.waterScrollX,
      coveX: r.coveX,
      bridgeEntered: Boolean(r.bridgeEntered),
      seamCattailSpawned: r.seamCattailSpawned,
      cattailSpawnCd: r.cattailSpawnCd,
      cattails: cloneObjList(r.cattails),
      ambient: cloneObjList(r.ambient)
    },
    approach: { ...ap, teaser: { ...ap.teaser } },
    whirlpools: cloneObjList(state.whirlpools),
    tailWaves: cloneObjList(state.tailWaves),
    bullets: cloneObjList(state.bullets),
    enemyBullets: cloneObjList(state.enemyBullets),
    enemies: cloneObjList(state.enemies),
    obstacles: cloneObjList(state.obstacles),
    pickups: cloneObjList(state.pickups),
    particles: cloneObjList(state.particles),
    ripples: cloneObjList(state.ripples),
    shieldWaves: cloneObjList(state.shieldWaves),
    shells: cloneObjList(state.shells),
    popups: cloneObjList(state.popups),
    flowStreaks: cloneObjList(flowStreaks),
    foregroundSheen: cloneObjList(foregroundSheen),
    riverDebris: cloneObjList(riverDebris),
    boatWakePool: cloneObjList(boatWakePool),
    wakePoolIdx,
    oarRipples: cloneObjList(oarRipples),
    oarRippleIdx,
    testStats: { ...testStats }
  });
}

function stepRewindBack() {
  if (!dev.enabled || !dev.frozen || rewindBuf.length === 0) {
    syncDevUI();
    return false;
  }
  const snap = rewindBuf.pop();
  state.mode = snap.mode;
  state.time = snap.time;
  state.score = snap.score;
  state.kills = snap.kills;
  state.shake = snap.shake;
  state.hitStop = snap.hitStop;
  state.flashAlpha = snap.flashAlpha;
  state.bannerTimer = snap.bannerTimer;
  if (bannerText && banner) {
    bannerText.textContent = snap.bannerText;
    banner.classList.toggle('hidden', snap.bannerHidden);
  }
  state.specialCharge = snap.specialCharge;
  state.specialActive = snap.specialActive;
  state.specialAmmo = snap.specialAmmo;
  state.specialWasReady = snap.specialWasReady;
  state.enemySpawnTimer = snap.enemySpawnTimer;
  state.obstacleSpawnTimer = snap.obstacleSpawnTimer;
  state.lastRockKey = snap.lastRockKey || null;
  state.healSpawnTimer = snap.healSpawnTimer;
  state.specialSpawnTimer = snap.specialSpawnTimer;
  state.boat = { ...snap.boat };
  state.boss = { ...snap.boss };
  state.river.bankScrollX = snap.river.bankScrollX;
  state.river.waterScrollX = snap.river.waterScrollX;
  state.river.coveX = snap.river.coveX;
  state.river.bridgeEntered = Boolean(snap.river.bridgeEntered);
  state.river.seamCattailSpawned = snap.river.seamCattailSpawned;
  state.river.cattailSpawnCd = snap.river.cattailSpawnCd;
  restoreObjPool(state.river.cattails, snap.river.cattails);
  restoreObjPool(state.river.ambient, snap.river.ambient);
  state.approach = { ...snap.approach, teaser: { ...snap.approach.teaser } };
  state.whirlpools = cloneObjList(snap.whirlpools);
  state.tailWaves = cloneObjList(snap.tailWaves);
  state.bullets = cloneObjList(snap.bullets);
  state.enemyBullets = cloneObjList(snap.enemyBullets);
  state.enemies = cloneObjList(snap.enemies);
  state.obstacles = cloneObjList(snap.obstacles);
  state.pickups = cloneObjList(snap.pickups);
  state.particles = cloneObjList(snap.particles);
  state.ripples = cloneObjList(snap.ripples);
  state.shieldWaves = cloneObjList(snap.shieldWaves);
  state.shells = cloneObjList(snap.shells);
  state.popups = cloneObjList(snap.popups);
  restoreObjPool(flowStreaks, snap.flowStreaks);
  restoreObjPool(foregroundSheen, snap.foregroundSheen);
  restoreObjPool(riverDebris, snap.riverDebris);
  restoreObjPool(boatWakePool, snap.boatWakePool);
  wakePoolIdx = snap.wakePoolIdx;
  if (snap.oarRipples) restoreObjPool(oarRipples, snap.oarRipples);
  if (typeof snap.oarRippleIdx === 'number') oarRippleIdx = snap.oarRippleIdx;
  Object.assign(testStats, snap.testStats);
  btnSpecial.classList.remove('is-pressed');
  btnFire.classList.remove('is-pressed');
  btnDash.classList.remove('is-pressed');
  syncUI();
  updateHUD();
  syncDevUI();
  render();
  return true;
}

const testStats = {
  damageBoatCalls: 0,
  damageTaken: 0,
  armorAbsorbed: 0,
  godBlocked: 0,
  dashCount: 0,
  specialCount: 0,
  lastDamageLabel: null,
  lastDamageSource: null,
  deathCause: null,
  maxTeaserAppearDamage: 0,
  grabSuccess: 0,
  grabFail: 0
};

function resetTestStats() {
  testStats.damageBoatCalls = 0;
  testStats.damageTaken = 0;
  testStats.armorAbsorbed = 0;
  testStats.godBlocked = 0;
  testStats.dashCount = 0;
  testStats.specialCount = 0;
  testStats.lastDamageLabel = null;
  testStats.lastDamageSource = null;
  testStats.deathCause = null;
  testStats.maxTeaserAppearDamage = 0;
  testStats.grabSuccess = 0;
  testStats.grabFail = 0;
}

function classifyDamageSource(label) {
  if (!label) return 'unknown';
  if (label.includes('ВОДОВОРОТ')) return 'whirlpool';
  if (label.includes('ХВИЛЯ ХВОСТА')) return 'tailWave';
  if (label.includes('ЩУКИ') || label.includes('СТРИБОК')) return 'boss';
  if (label.includes('УКУС')) return 'enemy';
  if (label.includes('ХВИЛЯ') || label.includes('ПЛЮВОК')) return 'projectile';
  if (label.includes('КАМІНЬ') || label.includes('КОЛОДА')) return 'obstacle';
  return 'unknown';
}

const botInput = {
  active: false,
  moveX: 0,
  moveY: 0,
  fireTap: false,
  fireHold: false,
  specialTap: false,
  dashTap: false,
  reloadTap: false
};
let botStepping = false;

function resetBotInput() {
  botInput.active = false;
  botInput.moveX = 0;
  botInput.moveY = 0;
  botInput.fireTap = false;
  botInput.fireHold = false;
  botInput.specialTap = false;
  botInput.dashTap = false;
  botInput.reloadTap = false;
}

const dbgWaterLines = [];

function createTeaserState() {
  return {
    active: false,
    which: 0,
    phase: 'enter', // enter | windup | strike | dive
    phaseT: 0,
    elapsed: 0,
    x: W + 150,
    y: getRiverSpan(BOSS_CFG.homeX).mid,
    diveSurfaceY: getRiverSpan(BOSS_CFG.homeX).mid,
    depth: 0,
    submerge: 0.56,
    tilt: 0,
    scale: 1,
    animTime: 0,
    hurtFlash: 0,
    spriteKey: 'bossSmug',
    damageTakenThisAppear: 0,
    capReachedPopupShown: false,
    whirlpoolsSpawned: false,
    tailWavesSpawned: 0,
    tailWaveTimer: 0,
    tailSlamTimer: 0,
    singleLaneY: getRiverSpan(BOSS_CFG.homeX).mid
  };
}

function createApproachState() {
  const span = getRiverSpan(BOSS_CFG.homeX);
  return {
    elapsed: 0,
    progress: 0,
    guaranteedSpecialDropped: false,
    breatherPickupDropped: false,
    breatherBannerShown: false,
    calmBannerShown: false,
    teaser1Triggered: false,
    teaser2Triggered: false,
    teaserTotalDamage: 0,
    calmShadowX: W + 140,
    calmShadowY: span.mid,
    calmBubbleTimer: 0,
    teaser: createTeaserState()
  };
}

function createBoat() {
  const diff = getDifficultyConfig();
  return {
    x: BOAT_CFG.startX,
    y: BOAT_CFG.startY,
    vx: 0,
    vy: 0,
    tilt: 0,
    hp: diff.boatMaxHp,
    maxHp: diff.boatMaxHp,
    armor: 0,
    maxArmor: diff.maxArmor,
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
    shieldInvulnTimer: 0,
    rowPhase: 0,
    shootAnimTimer: 0,
    oarBonkTimer: 0,
    grabExitGuardTimer: 0
  };
}

function createBoss() {
  const diff = getDifficultyConfig();
  return {
    active: true,
    x: BOSS_CFG.homeX,
    y: BOSS_CFG.homeY,
    hp: diff.bossHp,
    maxHp: diff.bossHp,
    phase: 1,
    // stalk | surface_taunt | wave_volley | lunge_warn | lunge_dash | boat_grab | dive_approach | breach_jump | stun
    state: 'stalk',
    diveSub: 'plunge', // plunge | track | lock
    diveSurfaceY: BOSS_CFG.homeY,
    diveRemainingSec: 0,
    hardLungeAlignT: 0,
    stateT: 0,
    animTime: 0,
    didSummon: false,
    attackCd: 1.8,
    hurtFlash: 0,
    depth: 0, // 0 surface / air, 1 deep underwater
    submerge: 0.74, // fraction under dynamic waterline
    jumpH: 0, // vertical elevation above water surface during breach_jump
    tilt: 0,
    scale: 1,
    waveCount: 0,
    laneY: BOSS_CFG.homeY,
    warnX: BOAT_CFG.startX + 40,
    warnY: BOAT_CFG.startY,
    spriteKey: 'bossSwimA',
    grabSub: 'none', // none | approach | latch
    grabQuickApproach: false,
    grabTimer: 0,
    grabTaps: 0,
    grabTapsNeeded: BOAT_GRAB_CFG.tapsNeeded.normal,
    grabCd: 3.5,
    grabSuccess: 0,
    grabFail: 0,
    stunDurOverride: 0,
    stunDmgMult: 1.0,
    breachDodgedByDash: false,
    tailSlamTimer: 0,
    introTimer: 0,
    introDur: BOSS_INTRO_DUR,
    introStartX: W + 120,
    _divePopupCd: 0,
    _lastNudgeShotId: null
  };
}

function isBoatGrabbed() {
  return (
    state.mode === 'boss' &&
    state.boss.active &&
    state.boss.state === 'boat_grab' &&
    state.boss.grabSub === 'latch'
  );
}

function buildBossCircles(cx, cy, scale, tilt, spriteKey, isDeepDive, isStun) {
  const stunMult = isStun ? 1.12 : 1.0;
  let local;
  if (isDeepDive) {
    local = [
      { part: 'head', lx: -56, ly: 5, r: 24 },
      { part: 'torso', lx: -2, ly: 1, r: 30 },
      { part: 'tail', lx: 54, ly: -2, r: 23 }
    ];
  } else if (spriteKey === 'bossSmug') {
    local = [
      { part: 'head', lx: -48, ly: -18, r: 38 * stunMult },
      { part: 'torso', lx: 24, ly: -12, r: 44 * stunMult },
      { part: 'tail', lx: 22, ly: 44, r: 30 * stunMult }
    ];
  } else if (spriteKey === 'bossAttack') {
    local = [
      { part: 'head', lx: -56, ly: -4, r: 40 * stunMult },
      { part: 'torso', lx: 24, ly: -14, r: 44 * stunMult },
      { part: 'tail', lx: 32, ly: 42, r: 32 * stunMult }
    ];
  } else if (spriteKey === 'bossDive') {
    local = [
      { part: 'head', lx: -64, ly: 38, r: 32 },
      { part: 'torso', lx: 0, ly: -2, r: 38 },
      { part: 'tail', lx: 68, ly: -34, r: 30 }
    ];
  } else if (spriteKey === 'bossStun') {
    local = [
      { part: 'head', lx: -76, ly: 0, r: 35 * stunMult },
      { part: 'torso', lx: 4, ly: 2, r: 42 * stunMult },
      { part: 'tail', lx: 84, ly: -2, r: 32 * stunMult }
    ];
  } else if (spriteKey === 'bossTailSlam') {
    local = [
      { part: 'head', lx: -74, ly: 24, r: 35 },
      { part: 'torso', lx: 5, ly: 2, r: 44 },
      { part: 'tail', lx: 80, ly: -60, r: 44 }
    ];
  } else if (spriteKey === 'bossGrabA') {
    local = [
      { part: 'head', lx: -53, ly: 2, r: 36 },
      { part: 'torso', lx: 23, ly: -3, r: 42 },
      { part: 'tail', lx: 94, ly: 11, r: 32 }
    ];
  } else if (spriteKey === 'bossGrabB') {
    local = [
      { part: 'head', lx: -53, ly: -1, r: 36 },
      { part: 'torso', lx: 23, ly: 1, r: 42 },
      { part: 'tail', lx: 94, ly: -31, r: 32 }
    ];
  } else {
    local = [
      { part: 'head', lx: -76, ly: 8, r: 34 * stunMult },
      { part: 'torso', lx: -4, ly: 2, r: 42 * stunMult },
      { part: 'tail', lx: 76, ly: -2, r: 33 * stunMult }
    ];
  }
  const effScale = scale * getBossPoseScaleMult(spriteKey);
  const cos = tilt ? Math.cos(tilt) : 1;
  const sin = tilt ? Math.sin(tilt) : 0;
  return local.map((c) => {
    const sx = c.lx * effScale;
    const sy = c.ly * effScale;
    return {
      part: c.part,
      x: cx + sx * cos - sy * sin,
      y: cy + sx * sin + sy * cos,
      r: c.r * effScale
    };
  });
}

function hitTestCircles(px, py, pr, circles) {
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    if (Math.hypot(px - c.x, py - c.y) < c.r + pr) return true;
  }
  return false;
}

function getBossHitInfo() {
  const boss = state.boss;
  const isDeepDive = boss.state === 'dive_approach' && (boss.diveSub === 'track' || boss.diveSub === 'lock' || boss.depth >= 0.55);
  const isStun = boss.state === 'stun';
  const y = boss.state === 'breach_jump' ? boss.y - boss.jumpH : boss.y;
  const key = boss.spriteKey || 'bossSwimA';
  const poseMult = getBossPoseScaleMult(key);
  const radius = isDeepDive
    ? BOSS_CFG.diveHitRadius * poseMult
    : (isStun ? BOSS_CFG.hitRadiusStunned : BOSS_CFG.hitRadius) * boss.scale * poseMult;
  const circles = buildBossCircles(boss.x, y, boss.scale, boss.tilt, key, isDeepDive, isStun);
  return { x: boss.x, y, radius, isDeepDive, isStun, circles };
}

function getTeaserHitInfo() {
  const t = state.approach.teaser;
  const isDeepDive = t.phase === 'dive';
  const key = t.spriteKey || 'bossSwimA';
  const poseMult = getBossPoseScaleMult(key);
  const circles = buildBossCircles(t.x, t.y, t.scale, t.tilt, key, isDeepDive, false);
  return { x: t.x, y: t.y, radius: 58 * t.scale * poseMult, isDeepDive, circles };
}

function createRiverState() {
  return {
    bankScrollX: 0,
    waterScrollX: 0,
    coveX: W,
    bridgeEntered: false,
    seamCattailSpawned: false,
    cattailSpawnCd: 1.8,
    cattails: Array.from({ length: 3 }, () => ({
      active: false,
      x: W + 160,
      y: H + 18,
      scale: 0.9,
      flipX: false,
      speedMult: 1.25,
      swayPhase: Math.random() * Math.PI * 2,
      isSeamMask: false,
      kind: 'fgCattails'
    })),
    ambient: createAmbientPool()
  };
}

// Foreground foliage kinds: sprite key, height as fraction of H, anchor offset (fraction of H below canvas bottom), sway factor
const FG_KINDS = {
  fgCattails: { h: 0.305, yOff: 0.113, sway: 1, alpha: 0.96 },
  fgReedsTall: { h: 0.335, yOff: 0.085, sway: 1, alpha: 0.96 },
  fgFernBush: { h: 0.205, yOff: 0.05, sway: 0.35, alpha: 0.96 },
  fgLilypadCluster: { h: 0.13, yOff: 0.035, sway: 0.25, alpha: 0.94 }
};
const FG_POOL = [
  ['fgCattails', 0.4],
  ['fgReedsTall', 0.25],
  ['fgFernBush', 0.2],
  ['fgLilypadCluster', 0.15]
];
function pickFgKind() {
  let r = Math.random();
  for (const [k, w] of FG_POOL) {
    if ((r -= w) <= 0) return k;
  }
  return 'fgCattails';
}

// Keep small surface lily pads separated (~140 px) so pairs never cluster together
function placeAmbientLily(item, pool, minX, maxX) {
  const minDist = 140;
  const waterSpan = H - 14 - RIVER_SCROLL_SHORE_Y;
  let bestX = minX + Math.random() * (maxX - minX);
  let bestLane = 0.12 + Math.random() * 0.76;
  let bestMinD = -1;
  for (let attempt = 0; attempt < 12; attempt++) {
    const candX = minX + Math.random() * (maxX - minX);
    const candLane = 0.12 + Math.random() * 0.76;
    const candY = RIVER_SCROLL_SHORE_Y + waterSpan * candLane;
    let nearest = Infinity;
    for (const other of pool) {
      if (other === item || other.type !== 'envLilypadSmall') continue;
      const oy = RIVER_SCROLL_SHORE_Y + waterSpan * other.laneT;
      const d = Math.hypot(candX - other.x, candY - oy);
      if (d < nearest) nearest = d;
    }
    if (nearest >= minDist) {
      bestX = candX;
      bestLane = candLane;
      break;
    }
    if (nearest > bestMinD) {
      bestMinD = nearest;
      bestX = candX;
      bestLane = candLane;
    }
  }
  item.x = bestX;
  item.laneT = bestLane;
}

// Fixed pool of ambient water objects (no per-frame allocation): muted algae under combat layers, rare small lilies on the surface
function createAmbientPool() {
  const pool = [];
  for (let i = 0; i < 8; i++) {
    pool.push({
      type: i % 2 === 0 ? 'envAlgaeRibbon' : 'envAlgaeBush',
      x: Math.random() * (W + 300) - 100,
      laneT: 0.1 + Math.random() * 0.8,
      scale: 0.7 + Math.random() * 0.5,
      speed: OBSTACLE_CFG.speed,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.26 + Math.random() * 0.16,
      flip: Math.random() < 0.5
    });
  }
  for (let i = 0; i < 3; i++) {
    const lily = {
      type: 'envLilypadSmall',
      x: 0,
      laneT: 0.5,
      scale: 0.55 + Math.random() * 0.3,
      speed: 28 + Math.random() * 16,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.9,
      flip: Math.random() < 0.5
    };
    placeAmbientLily(lily, pool, 60 + i * 380, 380 + i * 380);
    pool.push(lily);
  }
  return pool;
}

function clearForegroundCattails() {
  if (!state.river) return;
  for (const c of state.river.cattails) c.active = false;
  state.river.seamCattailSpawned = false;
}

function clearBoatWakePool() {
  for (const wp of boatWakePool) wp.active = false;
  wakePoolIdx = 0;
}

function emitBoatWake(x, y, boost = false) {
  const wp = boatWakePool[wakePoolIdx];
  wakePoolIdx = (wakePoolIdx + 1) % boatWakePool.length;
  wp.active = true;
  wp.x = x;
  wp.y = y;
  wp.life = 0;
  wp.dur = boost ? 0.52 : 0.42;
  wp.r = boost ? 9 + Math.random() * 6 : 6 + Math.random() * 4;
  wp.boost = boost;
}

function clearOarRipples() {
  for (const r of oarRipples) r.active = false;
  oarRippleIdx = 0;
}

function pushOarRipple(kind, x, y, vx, vy, dur, rx, maxRx, alpha, boost) {
  const r = oarRipples[oarRippleIdx];
  oarRippleIdx = (oarRippleIdx + 1) % OAR_RIPPLE_MAX;
  r.active = true;
  r.kind = kind;
  r.x = x;
  r.y = y;
  r.vx = vx;
  r.vy = vy;
  r.life = 0;
  r.dur = dur;
  r.rx = rx;
  r.maxRx = maxRx;
  r.alpha = alpha;
  r.boost = boost;
}

function emitOarStrokeRipples(boat, spdNorm, isBoosted, isPowerPull) {
  // Exact near-side oar-blade water entry on boat_row_b.webp
  const bobY = Math.sin(state.time * 2.8) * 3.5;
  const bladeX = boat.x - (isPowerPull ? 48 : 54);
  const bladeY = boat.y + bobY + 37;
  const inten = isBoosted ? 1.35 : 0.42 + Math.min(1, spdNorm) * 0.68;
  const baseDur = isBoosted ? 0.62 : 0.68 + Math.random() * 0.14;
  // 1-2 expanding 3/4 oval ripple rings right at the oar blade
  pushOarRipple(
    'ring',
    bladeX,
    bladeY,
    0,
    0,
    baseDur,
    5 + inten * 2,
    18 + inten * 12,
    Math.min(0.72, 0.28 + inten * 0.24),
    isBoosted
  );
  if (isPowerPull || spdNorm > 0.35 || isBoosted) {
    pushOarRipple(
      'ring',
      bladeX - 6,
      bladeY + 1,
      0,
      0,
      baseDur * 0.85,
      4,
      13 + inten * 9,
      Math.min(0.58, 0.2 + inten * 0.2),
      isBoosted
    );
  }
  // 2-3 small bright droplets / swirl pips
  const dropCount = isBoosted || isPowerPull ? 3 : 2;
  for (let i = 0; i < dropCount; i++) {
    pushOarRipple(
      'drop',
      bladeX + (Math.random() - 0.5) * 10,
      bladeY + (Math.random() - 0.5) * 5,
      -(34 + Math.random() * 32) * (isBoosted ? 1.3 : 1),
      (Math.random() - 0.65) * 26,
      0.38 + Math.random() * 0.2,
      1.8 + inten * 1.1,
      1.8 + inten * 1.1,
      Math.min(0.8, 0.34 + inten * 0.26),
      isBoosted
    );
  }
}

function getVisualRiverTopY(x) {
  const coveX = state.river ? state.river.coveX : 0;
  return getVisualShoreContourY(x, coveX);
}

function getVisualRiverBottomY(x) {
  const coveX = state.river ? state.river.coveX : 0;
  if (x < coveX) return H - 14;
  return getCoveRiverBottomY(x - coveX);
}

function getEnemyMinY(x, type) {
  const extra = type === 'spitter' ? 66 : type === 'perch' ? 56 : 52;
  const baseTop = getRiverTopY(x) + extra;
  const coveX = state.river ? state.river.coveX : 0;
  if (state.mode === 'approach' && x < coveX) {
    return Math.max(baseTop, RIVER_SCROLL_SHORE_Y + extra - 8);
  }
  return baseTop;
}

const TOUCH_BOTTOM_CLEARANCE = Math.round(H * 0.035); // ~19 px at H=540 to keep fish/pickups above thumb rim

function getEnemyMaxY(x) {
  return getRiverBottomY(x) - (24 + TOUCH_BOTTOM_CLEARANCE);
}

function getPickupMinY(x) {
  const coveX = state.river ? state.river.coveX : 0;
  const shoreY = getVisualShoreContourY(x, coveX);
  return Math.max(getRiverTopY(x) + 28, shoreY + PICKUP_CFG.r + 12);
}

const isCoarsePointer = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)').matches : false;

const state = {
  mode: 'title', // title | approach | boss | victory | gameover
  lastStartMode: 'approach',
  difficulty: loadSavedDifficulty(),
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
  lastRockKey: null,
  healSpawnTimer: 4.5,
  specialSpawnTimer: 5.5,
  boat: null,
  boss: null,
  river: createRiverState(),
  approach: createApproachState(),
  whirlpools: [],
  tailWaves: [],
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
state.boat = createBoat();
state.boss = createBoss();
riverBoundsReady = true;

function isGameplayMode() {
  return state.mode === 'approach' || state.mode === 'boss';
}

function resetJoystick(stopBoat = false) {
  pointer.boatPointerId = null;
  joystick.active = false;
  joystick.moveX = 0;
  joystick.moveY = 0;
  joystick.anchorClientX = 0;
  joystick.anchorClientY = 0;
  if (joystickBase) {
    joystickBase.classList.remove('is-active');
    joystickBase.style.left = '';
    joystickBase.style.top = '';
    joystickBase.style.bottom = '';
  }
  if (joystickStick) joystickStick.style.transform = 'translate3d(0px, 0px, 0)';
  if (stopBoat) {
    joystick.smoothX = 0;
    joystick.smoothY = 0;
    if (
      state.boat &&
      !keys['ArrowLeft'] &&
      !keys['ArrowRight'] &&
      !keys['ArrowUp'] &&
      !keys['ArrowDown'] &&
      !keys['KeyA'] &&
      !keys['KeyD'] &&
      !keys['KeyW'] &&
      !keys['KeyS']
    ) {
      state.boat.vx = 0;
      state.boat.vy = 0;
    }
  }
}

function resetInput() {
  for (const k of Object.keys(keys)) delete keys[k];
  pointer.down = false;
  pointer.downId = null;
  resetJoystick(true);
  pointer.dashPointerId = null;
  pointer.fireBtnDown = false;
  pointer.firePointerId = null;
  state.boat.fireBufferTimer = 0;
  state.boat.fireBufferAngle = null;
}

function clearButtonStates() {
  btnDash.classList.remove('is-pressed', 'is-active-dash', 'is-cooldown');
  btnFire.classList.remove('is-pressed', 'is-special-mode', 'is-oar-mode');
  if (btnFireLabel) btnFireLabel.textContent = '🔥 ВОГОНЬ';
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

function resetMatch(mode = 'approach') {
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
  state.enemySpawnTimer = mode === 'approach' ? 1.4 : 2.0;
  state.obstacleSpawnTimer = mode === 'approach' ? 2.4 : 3.2;
  state.lastRockKey = null;
  state.healSpawnTimer = 5.4;
  state.specialSpawnTimer = 6.0;
  state.river = createRiverState();
  state.river.coveX = mode === 'approach' ? W : 0;
  clearBoatWakePool();
  clearOarRipples();
  state.approach = createApproachState();
  if (mode === 'boss') {
    state.approach.progress = 1;
    state.approach.elapsed = LEVEL1_PACE.approachDuration;
  }
  state.whirlpools = [];
  state.tailWaves = [];
  state.boat = createBoat();
  state.boss = createBoss();
  state.boss.active = mode === 'boss' || mode === 'title';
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
  dev.frozen = false;
  dev.stepQueue = 0;
  clearRewindBuffer();
  if (dev.enabled) resetTestStats();
  resetBotInput();
  hideBanner();
  resetInput();
  clearButtonStates();
  syncDifficultyUI();
  syncUI();
  updateHUD();
  syncDevUI();
  lastTs = performance.now();
}

function startLevel1() {
  SFX.init();
  state.lastStartMode = 'approach';
  resetMatch('approach');
  showBanner('РІВЕНЬ 1: ПРОРВИСЬ ДО МЕГАЩУКИ!', 2.3);
}

function startBossDirect() {
  SFX.init();
  state.lastStartMode = 'boss';
  resetMatch('boss');
  state.river.coveX = 0;
  clearForegroundCattails();
  SFX.roar();
  spawnSplash(state.boss.x, state.boss.y - 6, 16, 165, '#dcf7ff', 3.6);
  showBanner(`БІЙ З МЕГАЩУКОЮ! ${state.boss.maxHp} HP`, 2.2);
}

function startBattle() {
  if (state.lastStartMode === 'boss') startBossDirect();
  else startLevel1();
}

function enterBossBattleFromApproach({ skipIntro = false } = {}) {
  const carriedDmg = Math.min(
    state.boss.maxHp * LEVEL1_PACE.teaserTotalDamageCap,
    state.approach.teaserTotalDamage
  );
  state.mode = 'boss';
  state.river.coveX = 0;
  clearForegroundCattails();
  state.whirlpools = [];
  state.tailWaves = [];
  state.enemies = [];
  state.enemyBullets = [];
  state.obstacles = [];
  state.approach.teaser.active = false;
  state.approach.progress = 1;
  state.approach.elapsed = LEVEL1_PACE.approachDuration;
  state.boss = createBoss();
  state.boss.active = true;
  state.boss.hp = Math.max(1, Math.round(state.boss.maxHp - carriedDmg));
  if (!skipIntro) {
    state.boss.introTimer = BOSS_INTRO_DUR;
    state.boss.introDur = BOSS_INTRO_DUR;
    state.boss.introStartX = W + 120;
    state.boss.x = state.boss.introStartX;
    state.boss.y = BOSS_CFG.homeY;
    state.boss.submerge = 0.85;
    state.boss.state = 'stalk';
    state.boss.spriteKey = 'bossSwimA';
  }
  state.enemySpawnTimer = 2.6;
  state.obstacleSpawnTimer = 3.6;
  SFX.roar();
  const splashX = skipIntro ? state.boss.x : W - 26;
  spawnSplash(splashX, state.boss.y - 6, 18, 175, '#dcf7ff', 3.8);
  spawnRipple(splashX, state.boss.y - 12, 18, 86, 'rgba(224,247,255,0.48)', 2.4);
  showBanner(`МЕГАЩУКА! ${state.boss.hp} / ${state.boss.maxHp} HP`, 2.3);
  syncUI();
  updateHUD();
}

function returnToMenu() {
  SFX.suspend();
  resetMatch('title');
}

function endBattle(victory) {
  state.mode = victory ? 'victory' : 'gameover';
  if (state.boss) {
    state.boss.grabSub = 'none';
    state.boss.grabQuickApproach = false;
    state.boss.grabTimer = 0;
    state.boss.stunDurOverride = 0;
    state.boss.stunDmgMult = 1.0;
    state.boss.breachDodgedByDash = false;
    state.boss.introTimer = 0;
  }
  if (state.boat) state.boat.oarBonkTimer = 0;
  hideBanner();
  resetInput();
  clearButtonStates();
  syncUI();
  updateHUD();
  scoreText.textContent = `${state.score}`;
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

function spawnSplash(x, y, count = 12, speed = 135, color = '#e0f7ff', size = 4, spreadX = 0) {
  const maxParticles = 140;
  for (let i = 0; i < count; i++) {
    if (state.particles.length >= maxParticles) state.particles.shift();
    const a = Math.random() * Math.PI * 2;
    const s = (0.35 + Math.random() * 0.85) * speed;
    const ringR = 6 + Math.random() * 12;
    const ox = Math.cos(a) * ringR + (spreadX > 0 ? (Math.random() - 0.5) * 2 * spreadX : 0);
    const oy = Math.sin(a) * ringR * 0.48;
    state.particles.push({
      x: x + ox,
      y: y + oy,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 32,
      r: Math.min(4.8, size * (0.45 + Math.random() * 0.65)),
      color,
      life: 0,
      dur: 0.28 + Math.random() * 0.26,
      gravity: 210,
      isDroplet: true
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
function syncDifficultyUI() {
  const diff = getDifficultyConfig();
  difficultyPicker.querySelectorAll('[data-difficulty]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.difficulty === diff.key);
  });
  startPill.textContent = `РІВЕНЬ 1 • 3/4 ДЕМО • ${diff.label} (${diff.bossHp} HP)`;
  hudDiffBadge.textContent = diff.label;
  hudDiffBadge.classList.toggle('is-hard', diff.key === 'hard');
  pauseDiffBadge.textContent = `Складність: ${diff.label}`;
}

function setDifficulty(key) {
  if (!DIFFICULTIES[key]) return;
  state.difficulty = key;
  saveDifficulty(key);
  if (state.mode === 'title') {
    state.boat = createBoat();
    state.boss = createBoss();
    state.boss.active = true;
  }
  syncDifficultyUI();
  updateHUD();
}

function showDevToast(text = 'PNG збережено', durMs = 1800) {
  devToast.textContent = text;
  devToast.classList.remove('hidden');
  if (dev.toastTimer) clearTimeout(dev.toastTimer);
  dev.toastTimer = setTimeout(() => {
    devToast.classList.add('hidden');
    dev.toastTimer = null;
  }, durMs);
}

function syncDevUI() {
  btnMenuTestToggle.textContent = dev.enabled ? 'TEST: ON' : 'TEST: OFF';
  btnMenuTestToggle.classList.toggle('is-on', dev.enabled);
  btnMenuTestToggle.setAttribute('aria-pressed', dev.enabled ? 'true' : 'false');

  devPanel.classList.toggle('hidden', !dev.enabled);
  devToolbar.classList.toggle('hidden', !dev.panelOpen);
  const demoFrame = document.getElementById('demoFrame');
  demoFrame?.classList.toggle('has-dev-panel', dev.enabled && dev.panelOpen);
  demoFrame?.classList.toggle('is-frozen', dev.enabled && dev.frozen);

  btnDevGod.classList.toggle('is-active-warn', dev.god);
  btnDevFreeze.classList.toggle('is-active-warn', dev.frozen);
  if (btnDevBack) btnDevBack.disabled = !dev.frozen || rewindBuf.length === 0;
  btnDevStep.disabled = !dev.frozen;
  btnDevDbg.classList.toggle('is-active', dev.debugOverlay);
}

function setTestMode(enabled) {
  dev.enabled = Boolean(enabled);
  saveTestMode(dev.enabled);
  if (!dev.enabled) {
    dev.frozen = false;
    dev.stepQueue = 0;
    clearRewindBuffer();
    dev.god = false;
    dev.debugOverlay = false;
    resetInput();
    resetBotInput();
    btnFire.classList.remove('is-pressed');
    btnDash.classList.remove('is-pressed');
    btnSpecial.classList.remove('is-pressed');
    lastTs = performance.now();
  }
  syncTestBridge();
  syncDevUI();
}

function captureSnapshot() {
  render();
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const name = `demo34-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.png`;

  const triggerDownload = (url, isBlobUrl) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (isBlobUrl) {
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    showDevToast('PNG збережено');
  };

  if (typeof canvas.toBlob === 'function') {
    canvas.toBlob((blob) => {
      if (blob) {
        triggerDownload(URL.createObjectURL(blob), true);
      } else {
        triggerDownload(canvas.toDataURL('image/png'), false);
      }
    }, 'image/png');
  } else {
    triggerDownload(canvas.toDataURL('image/png'), false);
  }
}

function devJumpToTeaser() {
  if (state.mode !== 'approach') {
    resetMatch('approach');
  }
  dev.frozen = false;
  dev.stepQueue = 0;
  clearRewindBuffer();
  state.whirlpools = [];
  state.tailWaves = [];
  state.enemyBullets = [];
  state.approach.teaser.active = false;
  state.approach.guaranteedSpecialDropped = true;

  const p = state.approach.progress;
  if (p < 0.19) {
    state.approach.progress = LEVEL1_PACE.teaser1.triggerPct;
    state.approach.elapsed = LEVEL1_PACE.approachDuration * state.approach.progress;
    state.approach.teaser1Triggered = true;
    state.approach.teaser2Triggered = false;
    startTeaser(1);
  } else if (p < 0.54) {
    state.approach.progress = LEVEL1_PACE.teaser2.triggerPct;
    state.approach.elapsed = LEVEL1_PACE.approachDuration * state.approach.progress;
    state.approach.teaser1Triggered = true;
    state.approach.teaser2Triggered = true;
    startTeaser(2);
  } else {
    state.approach.progress = LEVEL1_PACE.teaser1.triggerPct;
    state.approach.elapsed = LEVEL1_PACE.approachDuration * state.approach.progress;
    state.approach.teaser1Triggered = true;
    state.approach.teaser2Triggered = false;
    startTeaser(1);
  }
  state.river.coveX = W;
  state.river.bridgeEntered = false;
  state.river.seamCattailSpawned = false;
  state.river.waterScrollX = (state.approach.progress * 3200) % WATER_TILE_W;
  state.river.bankScrollX = (state.approach.progress * 3200 * BANK_PARALLAX) % BANK_TILE_W;
  clearForegroundCattails();
  syncUI();
  updateHUD();
  syncDevUI();
  lastTs = performance.now();
}

function devJumpToBoss() {
  dev.frozen = false;
  dev.stepQueue = 0;
  clearRewindBuffer();
  state.river.coveX = 0;
  clearForegroundCattails();
  if (state.mode === 'approach') {
    state.approach.progress = 1;
    state.approach.elapsed = LEVEL1_PACE.approachDuration;
    enterBossBattleFromApproach({ skipIntro: true });
  } else if (state.mode !== 'boss') {
    startBossDirect();
  } else {
    const boss = state.boss;
    if (boss.state !== 'dive_approach' && boss.state !== 'breach_jump') {
      boss.state = 'dive_approach';
      boss.diveSub = 'plunge';
      boss.diveSurfaceY = boss.y;
      boss.stateT = 0;
      boss.spriteKey = 'bossDive';
      SFX.splash(true);
      spawnSplash(boss.x - 16, boss.y + 14, 16, 155, '#bae6fd', 4.0, 32);
    } else if (boss.phase === 1) {
      boss.phase = 2;
      boss.hp = Math.round(boss.maxHp * 0.65);
      showBanner('DEV: ФАЗА 2', 1.4);
    } else if (boss.phase === 2) {
      boss.phase = 3;
      boss.hp = Math.round(boss.maxHp * 0.32);
      showBanner('DEV: ФАЗА 3', 1.4);
    } else {
      boss.state = 'dive_approach';
      boss.diveSub = 'plunge';
      boss.diveSurfaceY = boss.y;
      boss.stateT = 0;
      boss.spriteKey = 'bossDive';
      SFX.splash(true);
      spawnSplash(boss.x - 16, boss.y + 14, 16, 155, '#bae6fd', 4.0, 32);
    }
    updateHUD();
  }
  syncDevUI();
  lastTs = performance.now();
}

function updateFireVisibility() {
  const playing = isGameplayMode() && !state.paused;
  const showTouch = playing && state.isTouch;
  btnFire.classList.toggle('hidden', !showTouch);
  fireZone.classList.toggle('hidden', !showTouch);
  joystickZone.classList.toggle('hidden', !showTouch);
  if (!showTouch) {
    pointer.fireBtnDown = false;
    pointer.firePointerId = null;
    btnFire.classList.remove('is-pressed');
    resetJoystick(false);
  }
}

function syncUI() {
  const playing = isGameplayMode();
  startOverlay.classList.toggle('hidden', state.mode !== 'title');
  pauseOverlay.classList.toggle('hidden', !state.paused);
  endOverlay.classList.toggle('hidden', state.mode !== 'victory' && state.mode !== 'gameover');
  bottomControls.classList.toggle('hidden', !playing);
  btnPause.classList.toggle('hidden', !playing);
  approachProgressWrap.classList.toggle('hidden', state.mode !== 'approach');
  bossBarWrap.classList.toggle('hidden', state.mode !== 'boss');
  updateFireVisibility();
}

function updateHUD() {
  const b = state.boat;

  let hpHtml = '';
  for (let i = 0; i < b.maxHp; i++) {
    hpHtml += `<span class="hp-heart${i < b.hp ? '' : ' hp-heart-empty'}">❤️</span>`;
  }
  hpBar.innerHTML = hpHtml;

  if (b.maxArmor <= 0) {
    armorBar.classList.add('hidden');
  } else {
    armorBar.classList.remove('hidden');
    let armorHtml = '<span class="armor-plus">+</span>';
    for (let i = 0; i < b.maxArmor; i++) {
      armorHtml += `<span class="armor-heart${i < b.armor ? '' : ' armor-heart-empty'}">💙</span>`;
    }
    armorBar.innerHTML = armorHtml;
  }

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

  const grabbed = isBoatGrabbed();
  btnFire.classList.toggle('is-oar-mode', grabbed);
  btnFire.classList.toggle('is-special-mode', !grabbed && state.specialActive);
  if (btnFireLabel) btnFireLabel.textContent = grabbed ? '🪵 ВЕСЛО!' : '🔥 ВОГОНЬ';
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

  if (state.mode === 'approach') {
    const apPct = Math.max(0, Math.min(100, Math.round(state.approach.progress * 100)));
    approachPct.textContent = `${apPct}%`;
    approachFill.style.width = `${apPct}%`;
    const markPct = 5 + apPct * 0.9;
    approachBoatMark.style.left = `${markPct.toFixed(1)}%`;
  } else {
    const hpPct = Math.max(0, (state.boss.hp / state.boss.maxHp) * 100);
    bossHpFill.style.width = `${hpPct}%`;
    bossPhaseTag.textContent = `ФАЗА ${state.boss.phase}`;
  }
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

  if (state.mode === 'approach' && state.approach.teaser.active && state.approach.teaser.phase !== 'dive') {
    const t = state.approach.teaser;
    if (t.x > m.x - 20) {
      const td = Math.hypot(t.x - m.x, t.y - m.y);
      if (!best || bestDist > 260 || td < 300) {
        best = { x: t.x - 12, y: t.y - 6 };
      }
    }
  }

  const boss = state.boss;
  if (boss.active && boss.x > m.x - 20) {
    const info = getBossHitInfo();
    if (!info.isDeepDive) {
      const bd = Math.hypot(info.x - m.x, info.y - m.y);
      if (!best || bestDist > 260 || bd < 300) {
        best = { x: info.x - 12, y: info.y - 6 };
      }
    }
  }

  if (best) {
    const raw = Math.atan2(best.y - m.y, best.x - m.x);
    return Math.max(-0.82, Math.min(0.82, raw));
  }
  return 0;
}

function startReload(force = false) {
  if (isBoatGrabbed()) return false;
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
  if (!isGameplayMode() || state.paused || isBoatGrabbed() || state.specialActive || state.specialCharge < SPECIAL.maxCharge) {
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
  if (dev.enabled) testStats.specialCount += 1;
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
    b.shootAnimTimer = 0.1;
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
  b.shootAnimTimer = 0.1;
  state.shake = Math.max(state.shake, WEAPON.shake);
  SFX.shotgun();

  if (b.ammo <= 0) startReload();
  else updateHUD();
  return true;
}

function applyBossBonkDamage(amount, hitX, hitY) {
  const boss = state.boss;
  boss.hp = Math.max(0, boss.hp - amount);
  state.score += Math.round(amount);
  spawnSplash(hitX, hitY, 10, 125, '#fde047', 3.0, 14);
  const pct = boss.hp / boss.maxHp;
  if (boss.phase === 1 && pct <= BOSS_CFG.phase2Threshold) {
    boss.phase = 2;
    state.hitStop = 0.08;
    state.shake = 13;
    SFX.roar();
    showBanner('ФАЗА 2: ЩУКА ЛЮТУЄ! БІЛЬШЕ РИБ!', 2.2);
    spawnPopup(boss.x, hitY - 72, 'ЛЮТЬ!', '#fb923c', 22);
  } else if (boss.phase === 2 && pct <= BOSS_CFG.phase3Threshold) {
    boss.phase = 3;
    state.hitStop = 0.1;
    state.shake = 17;
    SFX.roar();
    showBanner('ФАЗА 3: ОСТАННІЙ ШАЛЕНИЙ БІЙ!', 2.3);
    spawnPopup(boss.x, hitY - 72, 'ШАЛЕНСТВО!', '#f43f5e', 24);
  } else if (boss.hp <= 0) {
    state.score += BOSS_CFG.killScore;
    boss.active = false;
    state.enemies = [];
    state.enemyBullets = [];
    spawnSplash(boss.x, hitY + 12, 32, 260, '#e0f7ff', 4.6, 48);
    spawnSplash(boss.x, hitY + 6, 18, 195, '#fde047', 3.8, 36);
    endBattle(true);
    return true;
  }
  return false;
}

function performOarBonk() {
  if (!isBoatGrabbed() || state.paused || (isSimFrozen() && !botStepping)) return false;
  const b = state.boat;
  const boss = state.boss;
  b.oarBonkTimer = 0.14;
  boss.grabTaps += 1;
  boss.hurtFlash = 0.12;
  state.shake = Math.max(state.shake, 5.5);
  spawnSplash(b.x + 84, b.y - 12, 8, 120, '#fde047', 3.2, 10);

  if (boss.grabTaps < boss.grabTapsNeeded) {
    SFX.oarBonk(false);
    spawnPopup(b.x + 54, b.y - 58, `БОНК! ${boss.grabTaps}/${boss.grabTapsNeeded}`, '#fde047', 16);
  } else {
    SFX.oarBonk(true);
    boss.grabSub = 'none';
    boss.grabQuickApproach = false;
    boss.grabTimer = 0;
    boss.grabCd = BOAT_GRAB_CFG.cooldown;
    boss.grabSuccess += 1;
    if (dev.enabled) testStats.grabSuccess += 1;
    b.grabExitGuardTimer = BOAT_GRAB_CFG.grabExitDashGuard;
    b.fireCd = Math.max(b.fireCd, 0.16);
    b.fireBufferTimer = 0;
    b.fireBufferAngle = null;
    pointer.fireBtnDown = false;
    pointer.down = false;
    btnFire.classList.remove('is-pressed');

    if (applyBossBonkDamage(BOAT_GRAB_CFG.bonkDmgToBoss, boss.x - 40, boss.y)) {
      return true;
    }
    if (!state.specialActive && addSpecialCharge(BOAT_GRAB_CFG.bonkSpecialCharge)) {
      SFX.specialReady();
      spawnPopup(b.x, b.y - 62, 'СПЕЦ ГОТОВИЙ! 🔥', '#fde047', 16);
    }
    const hardBonk = isHardMode();
    boss.x = Math.min(BOSS_CFG.maxX, Math.max(boss.x + 85, b.x + 210));
    boss.state = 'stun';
    boss.stateT = 0;
    boss.stunDurOverride = BOAT_GRAB_CFG.bonkStunDur;
    boss.stunDmgMult = hardBonk ? BOAT_GRAB_CFG.bonkStunDmgMultHard : 1.0;
    boss.spriteKey = isImgReady('bossStun') ? 'bossStun' : 'bossSmug';
    b.invuln = Math.max(b.invuln, 0.45);
    state.shake = Math.max(state.shake, 11);
    spawnSplash(boss.x - 16, boss.y + 8, 20, 185, '#e0f7ff', 4.0, 36);
    spawnRipple(boss.x - 10, boss.y + 12, 16, 98, 'rgba(253, 224, 71, 0.85)', 3.6);
    spawnPopup(boss.x - 20, boss.y - 74, hardBonk ? 'БОНК! ×1.35!' : 'БОНК! ВІДБИТО!', '#fde047', 18);
    updateHUD();
  }
  return true;
}

function requestFireShot(forceAngle = null) {
  if (state.paused || !isGameplayMode() || (isSimFrozen() && !botStepping)) return false;
  if (isBoatGrabbed()) return performOarBonk();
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
  if (isBoatGrabbed() || state.boat.grabExitGuardTimer > 0) return false;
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

  // Disperse/cut tailWaves inside 145 px shield-wave radius
  for (let i = state.tailWaves.length - 1; i >= 0; i--) {
    const tw = state.tailWaves[i];
    const cx = Math.max(tw.x - tw.width * 0.5, Math.min(b.x, tw.x + tw.width * 0.5));
    const cy = Math.max(tw.y - tw.height * 0.5, Math.min(b.y, tw.y + tw.height * 0.5));
    if (Math.hypot(b.x - cx, b.y - cy) <= waveR) {
      spawnSplash(cx, cy, 14, 155, '#67e8f9', 4.0);
      state.tailWaves.splice(i, 1);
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
      e.y = Math.max(getEnemyMinY(e.x, e.type), Math.min(getEnemyMaxY(e.x), e.y));
      spawnSplash(e.x, e.y, 6, 110, '#67e8f9', 3.4);
    }
  }

  if (state.boss.active) {
    const info = getBossHitInfo();
    if (!info.isDeepDive && Math.hypot(info.x - b.x, info.y - b.y) <= waveR + info.radius) {
      spawnSplash(info.x, info.y, 8, 120, '#67e8f9', 3.6);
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
  if (dev.enabled) testStats.dashCount += 1;
  updateHUD();
  return true;
}

function damageBoat(amount = 1, label = '') {
  const b = state.boat;
  if (b.invuln > 0 || !isGameplayMode()) return;
  const dmg = Math.max(1, Math.round(amount));
  if (dev.enabled) {
    testStats.damageBoatCalls += 1;
    testStats.lastDamageLabel = label || '';
    testStats.lastDamageSource = classifyDamageSource(label);
  }
  if (dev.enabled && dev.god) {
    testStats.godBlocked += 1;
    b.invuln = 0.35;
    state.flashAlpha = 0.14;
    spawnPopup(b.x, b.y - 54, 'HIT', '#fde047', 16);
    return;
  }
  let remaining = dmg;
  let armorUsed = 0;
  if (b.armor > 0 && remaining > 0) {
    armorUsed = Math.min(b.armor, remaining);
    b.armor -= armorUsed;
    remaining -= armorUsed;
    if (dev.enabled) testStats.armorAbsorbed += armorUsed;
  }
  if (remaining <= 0) {
    b.invuln = BOAT_CFG.hurtInvuln;
    state.shake = Math.max(state.shake, armorUsed > 1 ? 10 : 8);
    state.flashAlpha = armorUsed > 1 ? 0.28 : 0.22;
    SFX.armorHit();
    spawnSplash(b.x, b.y, 16, 165, '#22d3ee', 4.5);
    spawnRipple(b.x, b.y, 14, 66, 'rgba(34, 211, 238, 0.9)', 3);
    spawnPopup(b.x, b.y - 54, armorUsed > 1 ? `-${armorUsed} БРОНІ!` : 'БРОНЯ!', '#22d3ee', 18);
    updateHUD();
    return;
  }
  b.hp = Math.max(0, b.hp - remaining);
  if (dev.enabled) {
    testStats.damageTaken += remaining;
    if (b.hp <= 0) testStats.deathCause = testStats.lastDamageSource;
  }
  b.invuln = BOAT_CFG.hurtInvuln;
  state.shake = Math.max(state.shake, dmg > 1 ? 13 : 11);
  state.flashAlpha = dmg > 1 ? 0.42 : 0.36;
  if (armorUsed > 0) SFX.armorHit();
  SFX.hurt();
  spawnSplash(b.x, b.y, 18, 170, '#fca5a5', 5);
  const popupText = armorUsed > 0
    ? `${label || 'УДАР!'} -${armorUsed}🛡️ -${remaining}❤️`
    : dmg > 1 && label
    ? `${label} -${remaining}❤️`
    : label || `-${remaining} ❤️`;
  spawnPopup(b.x, b.y - 54, popupText, '#fda4af', 18);
  updateHUD();
  if (b.hp <= 0) endBattle(false);
}

// =========================================================================
// SPAWNERS
// =========================================================================
function getCurrentFlowSpeedMult() {
  if (state.mode === 'approach') {
    const p = state.approach.progress;
    if (p >= LEVEL1_PACE.onslaughtEnd) {
      const k = Math.min(1, (p - LEVEL1_PACE.onslaughtEnd) / (1 - LEVEL1_PACE.onslaughtEnd));
      return LEVEL1_PACE.flowSpeedMultEnd + (LEVEL1_PACE.flowSpeedMultCalmTension - LEVEL1_PACE.flowSpeedMultEnd) * k;
    }
    const k = Math.min(1, p / LEVEL1_PACE.onslaughtEnd);
    return LEVEL1_PACE.flowSpeedMultStart + (LEVEL1_PACE.flowSpeedMultEnd - LEVEL1_PACE.flowSpeedMultStart) * k;
  }
  return state.mode === 'boss' ? 1.15 : 1.0;
}

function findSafeObstacleY(entityRadius, x = W - 40) {
  const span = getRiverSpan(x);
  const gapTop = span.top + 16;
  const gapBottom = span.bottom - 16;
  const blocked = [];

  for (const o of state.obstacles) {
    if (o.x > W - 280) {
      blocked.push([o.y - o.r, o.y + o.r]);
    }
  }
  for (const wp of state.whirlpools) {
    if (wp.x > W - 320) {
      blocked.push([wp.y - wp.ry * 0.72, wp.y + wp.ry * 0.72]);
    }
  }

  const minY = span.top + 30;
  const maxY = span.bottom - 30;
  if (maxY <= minY) return null;

  const candidates = [];
  const count = 16;
  for (let i = 0; i < count; i++) {
    candidates.push(minY + Math.random() * (maxY - minY));
  }

  for (const cy of candidates) {
    const intervals = blocked.concat([[cy - entityRadius, cy + entityRadius]]);
    intervals.sort((a, b) => a[0] - b[0]);
    let cursor = gapTop;
    let bestGap = 0;
    for (const [lo, hi] of intervals) {
      if (lo > cursor) {
        bestGap = Math.max(bestGap, Math.min(lo, gapBottom) - cursor);
      }
      cursor = Math.max(cursor, hi);
    }
    if (gapBottom > cursor) {
      bestGap = Math.max(bestGap, gapBottom - cursor);
    }
    if (bestGap >= LEVEL1_PACE.minSafeCorridorPx) {
      return cy;
    }
  }
  return null;
}

function spawnEnemy(type, yOverride = null, xOverride = null) {
  const cfg = ENEMY_CFG[type];
  const diff = getDifficultyConfig();
  const enemyHp = diff.enemyHp[type] || cfg.hp;
  let sx = xOverride !== null ? xOverride : W + 62;
  if (type === 'torpedo' && hasNoTelegraphs() && state.boat) {
    // No warning pause on normal/hard, so guarantee an honest horizontal gap from the hull
    sx = Math.max(sx, state.boat.x + 420);
  }
  const topY = getEnemyMinY(W - 40, type);
  const botY = getEnemyMaxY(W - 40);
  const rawY = yOverride !== null ? yOverride : topY + Math.random() * Math.max(40, botY - topY);
  const sy = Math.max(topY, Math.min(botY, rawY));

  let targetX = 0;
  if (type === 'spitter') {
    for (let attempt = 0; attempt < 5; attempt++) {
      targetX = 560 + Math.random() * 190;
      const crowded = state.enemies.some(
        (other) =>
          other.type === 'spitter' &&
          Math.abs(other.targetX - targetX) < 56 &&
          Math.abs(other.y - sy) < 68
      );
      if (!crowded) break;
    }
  }

  const base = {
    type,
    x: sx,
    y: sy,
    vx: -cfg.speed * diff.speedMult,
    vy: 0,
    r: cfg.r,
    drawW: cfg.drawW,
    hp: enemyHp,
    maxHp: enemyHp,
    score: cfg.score,
    phase: Math.random() * Math.PI * 2,
    animTime: Math.random() * 2,
    tilt: 0,
    hurt: 0,
    fireCd: type === 'spitter' ? 1.1 + Math.random() * 0.6 : 0,
    spitAnimTimer: 0,
    dashCd: type === 'perch' ? 1.5 + Math.random() * 1.1 : 0,
    dashWarnT: 0,
    dashT: 0,
    dashVx: 0,
    dashVy: 0,
    snapTimer: 0,
    snapCd: 0,
    warnT: type === 'torpedo' && !hasNoTelegraphs() ? cfg.warnT : 0,
    targetX,
    _lastKbShotId: null
  };
  state.enemies.push(base);
}

function isNearBossRockZone(y) {
  const boss = state.boss;
  if (!boss || !boss.active) return false;
  if (Math.abs(y - boss.y) < 92) return true;
  if (
    (boss.state === 'dive_approach' || boss.state === 'breach_jump') &&
    Math.abs(y - boss.warnY) < 92
  ) {
    return true;
  }
  return false;
}

function spawnObstacle(requireSafeCorridor = false) {
  const inBoss = state.mode === 'boss';
  const inCoveApproach = state.mode === 'approach' && state.approach.progress >= COVE_NO_ROCK_PROGRESS;
  const allowRock = !inBoss && !inCoveApproach;
  const type = allowRock
    ? (Math.random() < 0.52 ? 'log' : 'rock')
    : BOSS_OBSTACLE_TYPES[Math.floor(Math.random() * BOSS_OBSTACLE_TYPES.length)];
  const cfg = OBSTACLE_CFG[type];
  let rockVariant = null;
  if (type === 'rock') {
    const pool = state.lastRockKey
      ? ROCK_VARIANTS.filter((v) => v.spriteKey !== state.lastRockKey)
      : ROCK_VARIANTS;
    rockVariant = pool[Math.floor(Math.random() * pool.length)];
  }
  const obsR = rockVariant ? rockVariant.r : cfg.r;
  const obsDrawW = rockVariant ? rockVariant.drawW : cfg.drawW;
  const topY = getRiverTopY(W - 40) + 32;
  const botY = getRiverBottomY(W - 40) - 32;
  const sy = requireSafeCorridor
    ? findSafeObstacleY(obsR, W - 40)
    : topY + Math.random() * Math.max(40, botY - topY);

  if (sy === null) return false;
  if (rockVariant) state.lastRockKey = rockVariant.spriteKey;
  state.obstacles.push({
    type,
    spriteKey: rockVariant ? rockVariant.spriteKey : 'obstacleLog',
    x: W + 70,
    y: sy,
    r: obsR,
    drawW: obsDrawW,
    submerge: rockVariant ? rockVariant.submerge : 0.38,
    collarHalfWScale: rockVariant ? rockVariant.collarHalfWScale : 0.42,
    hp: cfg.hp,
    score: cfg.score,
    destructible: cfg.destructible,
    bob: type === 'log' ? Math.random() * 6 : 0
  });
  return true;
}

function findSafePickupSpawnPos(force = false) {
  const topY = Math.max(getRiverTopY(W - 40) + 38, getPickupMinY(W - 40));
  const botY = getRiverBottomY(W - 40) - (34 + TOUCH_BOTTOM_CLEARANCE);
  const minPickupDist = 86;

  const isClear = (px, py) => {
    for (const p of state.pickups) {
      if (Math.hypot(px - p.x, py - p.y) < minPickupDist) return false;
    }
    for (const o of state.obstacles) {
      if (Math.hypot(px - o.x, py - o.y) < o.r + PICKUP_CFG.r + 36) return false;
    }
    return true;
  };

  for (let i = 0; i < 20; i++) {
    const px = W + 52 + (i >= 12 ? (i - 11) * 28 : 0);
    const py = topY + Math.random() * Math.max(40, botY - topY);
    if (isClear(px, py)) return { x: px, y: py };
  }

  if (!force) return null;

  // Guaranteed pickup: offset further right/along channel until clear of active pickups/obstacles
  for (let step = 1; step <= 8; step++) {
    const px = W + 52 + step * 52;
    const py = topY + ((step * 0.37) % 1) * Math.max(40, botY - topY);
    if (isClear(px, py)) return { x: px, y: py };
  }
  return { x: W + 148, y: (topY + botY) * 0.5 };
}

function spawnHealPickup(force = false) {
  const b = state.boat;
  const needsHp = b.hp < b.maxHp;
  const needsArmor = b.armor < b.maxArmor;
  if (!force) {
    if (!needsHp && !needsArmor) return false;
    const chance = needsHp ? PICKUP_CFG.healChanceWhenHurt : PICKUP_CFG.armorChanceWhenFullHp;
    if (Math.random() >= chance) return false;
  }
  const pos = findSafePickupSpawnPos(force);
  if (!pos) return false;
  state.pickups.push({
    type: 'heal',
    x: pos.x,
    y: pos.y,
    r: PICKUP_CFG.r,
    drawW: PICKUP_CFG.drawW,
    bob: Math.random() * 6
  });
  return true;
}

function spawnSpecialPickup(force = false) {
  if (!force) {
    const specialCount = state.pickups.filter((p) => p.type === 'special').length;
    if (specialCount >= SPECIAL.pickupMaxOnScreen) return false;
  }
  const pos = findSafePickupSpawnPos(force);
  if (!pos) return false;
  state.pickups.push({
    type: 'special',
    x: pos.x,
    y: pos.y,
    r: PICKUP_CFG.r,
    drawW: PICKUP_CFG.drawW,
    bob: Math.random() * 6
  });
  return true;
}

function spawnWhirlpool(x, y, riverH) {
  const cfg = LEVEL1_PACE.whirlpool;
  const b = state.boat;
  const ry = Math.max(28, Math.round(cfg.radiusFrac * riverH));
  const rx = Math.round(ry * cfg.aspectX);
  const eyeRy = Math.max(11, Math.round(ry * cfg.eyeFrac));
  const eyeRx = Math.round(eyeRy * cfg.aspectX);
  const noTel = hasNoTelegraphs();

  let wx = Math.max(220, Math.min(W - 95, x));
  let span = getRiverSpan(wx);
  let visualTop = wx < (state.river ? state.river.coveX : 0) ? RIVER_SCROLL_SHORE_Y + 14 : span.top;
  let minWpY = Math.max(span.top, visualTop) + ry + 34;
  let wy = Math.max(minWpY, Math.min(span.bottom - ry - 10, y));

  // On "Рибалка" and "Хижак", whirlpools start active immediately, so guarantee honest offset from boat
  if (noTel && Math.hypot(wx - b.x, wy - b.y) < cfg.hardMinBoatDist) {
    wx = Math.min(W - 110, Math.max(wx, b.x + cfg.hardMinBoatDist));
    span = getRiverSpan(wx);
    visualTop = wx < (state.river ? state.river.coveX : 0) ? RIVER_SCROLL_SHORE_Y + 14 : span.top;
    minWpY = Math.max(span.top, visualTop) + ry + 34;
    if (Math.hypot(wx - b.x, wy - b.y) < cfg.hardMinBoatDist) {
      wy = b.y > span.mid ? minWpY : span.bottom - ry - 12;
    }
    wy = Math.max(minWpY, Math.min(span.bottom - ry - 10, wy));
  }

  state.whirlpools.push({
    x: wx,
    y: wy,
    vx: -cfg.driftSpeed,
    rx,
    ry,
    eyeRx,
    eyeRy,
    rot: Math.random() * Math.PI * 2,
    age: 0,
    telegraphDur: noTel ? 0 : cfg.telegraphDur,
    activeDur: cfg.activeDur,
    fadeDur: cfg.fadeDur,
    active: noTel
  });
  spawnRipple(wx, wy, 12, rx * 0.85, 'rgba(186,230,253,0.72)', 2.6);
}

function spawnTailWave(x, y, height) {
  const cfg = LEVEL1_PACE.tailWave;
  const noTel = hasNoTelegraphs();
  const wx = x;
  const span = getRiverSpan(Math.max(0, Math.min(W, wx)));
  const clampedH = Math.max(44, Math.min(span.height - 16, height));
  const wy = Math.max(span.top + clampedH * 0.5 + 4, Math.min(span.bottom - clampedH * 0.5 - 4, y));

  state.tailWaves.push({
    x: wx,
    y: wy,
    vx: -cfg.speed,
    width: cfg.width,
    height: clampedH,
    age: 0,
    telegraphDur: noTel ? 0 : cfg.telegraphDur,
    active: noTel,
    life: cfg.life
  });
  if (noTel) {
    SFX.splash(false);
    spawnSplash(wx - 24, wy, 14, 150, '#e0f7ff', 4.2);
  }
}

function updateWhirlpools(dt) {
  const cfg = LEVEL1_PACE.whirlpool;
  const b = state.boat;
  for (let i = state.whirlpools.length - 1; i >= 0; i--) {
    const wp = state.whirlpools[i];
    wp.age += dt;
    wp.rot += dt * cfg.swirlSpeed * (wp.active ? 1.15 : 0.7);
    wp.x += wp.vx * dt;

    const clampedX = Math.max(0, Math.min(W, wp.x));
    const span = getRiverSpan(clampedX);
    const visualTop = clampedX < (state.river ? state.river.coveX : 0) ? RIVER_SCROLL_SHORE_Y + 14 : span.top;
    wp.y = Math.max(Math.max(span.top, visualTop) + wp.ry + 30, Math.min(span.bottom - wp.ry - 8, wp.y));

    if (!wp.active && wp.age >= wp.telegraphDur) {
      wp.active = true;
      spawnRipple(wp.x, wp.y, 12, wp.rx, 'rgba(34,211,238,0.8)', 2.8);
    }

    const activeAge = wp.age - wp.telegraphDur;
    if (wp.active && activeAge < wp.activeDur) {
      const dx = wp.x - b.x;
      const dy = wp.y - b.y;
      const ed = Math.hypot(dx / wp.rx, dy / wp.ry);
      if (ed < 1 && ed > 0.001) {
        const pullMult = b.dashTimer > 0 ? 0.35 : 1.0;
        const strength = (1 - ed * 0.58) * cfg.pullStrength * pullMult;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = dx / dist;
        const ny = dy / dist;
        // Radial inward pull + mild tangential swirl (always weaker than boat speed 310 px/s)
        b.x += (nx - ny * cfg.swirlRatio) * strength * dt;
        b.y += (ny + nx * cfg.swirlRatio) * strength * dt;
        b.x = Math.max(BOAT_CFG.minX, Math.min(BOAT_CFG.maxX, b.x));
        const minY = getRiverTopY(b.x) + 18;
        const maxY = getRiverBottomY(b.x) - 24;
        b.y = Math.max(minY, Math.min(maxY, b.y));
      }

      const eyeDist = Math.hypot((b.x - wp.x) / (wp.eyeRx + 8), (b.y - wp.y) / (wp.eyeRy + 6));
      if (eyeDist < 1) {
        damageBoat(1, 'ВОДОВОРОТ!');
      }
    }

    if (activeAge >= wp.activeDur + wp.fadeDur || wp.x + wp.rx < -40) {
      state.whirlpools.splice(i, 1);
    }
  }
}

function updateTailWaves(dt) {
  const b = state.boat;
  for (let i = state.tailWaves.length - 1; i >= 0; i--) {
    const tw = state.tailWaves[i];
    tw.age += dt;
    if (!tw.active) {
      if (Math.random() < dt * 16) {
        spawnSplash(tw.x - 16, tw.y + (Math.random() - 0.5) * tw.height * 0.75, 1, 90, '#e0f7ff', 3.4);
      }
      if (tw.age >= tw.telegraphDur) {
        tw.active = true;
        SFX.splash(false);
        spawnSplash(tw.x - 20, tw.y, 14, 155, '#e0f7ff', 4.4);
      }
      continue;
    }

    tw.x += tw.vx * dt;
    tw.life -= dt;

    if (Math.random() < dt * 20) {
      spawnSplash(tw.x - tw.width * 0.25, tw.y + (Math.random() - 0.5) * tw.height * 0.85, 1, 75, '#e0f7ff', 2.8);
    }

    if (
      Math.abs(b.x - tw.x) < tw.width * 0.5 + BOAT_CFG.hitRadiusProj &&
      Math.abs(b.y - tw.y) < tw.height * 0.5 + 16
    ) {
      if (b.shieldInvulnTimer > 0) {
        spawnSplash(tw.x, tw.y, 18, 175, '#67e8f9', 4.4);
        spawnPopup(tw.x, tw.y - 24, 'РОЗСІЧЕНО!', '#67e8f9', 15);
        state.tailWaves.splice(i, 1);
        continue;
      }
      damageBoat(1, 'ХВИЛЯ ХВОСТА!');
    }

    if (tw.life <= 0 || tw.x + tw.width < -50) {
      state.tailWaves.splice(i, 1);
    }
  }
}

function startTeaser(which) {
  const span = getRiverSpan(BOSS_CFG.homeX);
  const t = state.approach.teaser;
  t.active = true;
  t.which = which;
  t.phase = 'enter';
  t.phaseT = 0;
  t.elapsed = 0;
  t.x = W + 150;
  t.y = span.mid;
  t.diveSurfaceY = span.mid;
  t.depth = 0;
  t.submerge = 0.52;
  t.tilt = 0;
  t.scale = 1;
  t.animTime = 0;
  t.hurtFlash = 0;
  t.spriteKey = 'bossSmug';
  t.damageTakenThisAppear = 0;
  t.capReachedPopupShown = false;
  t.whirlpoolsSpawned = false;
  t.tailWavesSpawned = 0;
  t.tailWaveTimer = 0.12;
  t.tailSlamTimer = 0;
  t.singleLaneY = Math.max(
    Math.max(span.top, RIVER_SCROLL_SHORE_Y) + 114,
    Math.min(span.bottom - 42, state.boat.y)
  );
  SFX.roar();
  spawnSplash(W - 40, span.mid + 16, 18, 160, '#dcf7ff', 5);
  showBanner(which === 1 ? 'МЕГАЩУКА ПОРУЧ!' : 'ЩУКА ПОВЕРТАЄТЬСЯ!', 1.8);
}

function updateTeaser(dt) {
  const t = state.approach.teaser;
  if (!t.active) return;

  const cfg = t.which === 2 ? LEVEL1_PACE.teaser2 : LEVEL1_PACE.teaser1;
  const span = getRiverSpan(BOSS_CFG.homeX);
  const b = state.boat;

  t.elapsed += dt;
  t.phaseT += dt;
  t.animTime += dt;
  if (t.hurtFlash > 0) t.hurtFlash = Math.max(0, t.hurtFlash - dt);
  if (t.tailSlamTimer > 0) t.tailSlamTimer = Math.max(0, t.tailSlamTimer - dt);

  // Body bump check while near surface
  if (t.phase !== 'dive' && Math.hypot(t.x - b.x, t.y - b.y) < BOSS_CFG.bumpRadius * t.scale + 16) {
    damageBoat(1, 'ТАРАН ЩУКИ!');
  }

  if (t.phase === 'enter') {
    t.spriteKey = 'bossSmug';
    t.submerge += (0.48 - t.submerge) * Math.min(1, dt * 5);
    const p = Math.min(1, t.phaseT / cfg.enterDur);
    const ease = 1 - Math.pow(1 - p, 2.2);
    t.x = W + 150 + (TEASER_HOME_X - (W + 150)) * ease;
    t.y = span.mid + Math.sin(t.animTime * 2.5) * 18;
    if (Math.random() < dt * 14) {
      spawnSplash(t.x - 36, t.y + 18, 2, 110, '#e0f7ff', 3.8);
    }
    if (t.phaseT >= cfg.enterDur) {
      t.phase = 'windup';
      t.phaseT = 0;
      t.spriteKey = 'bossSwimA';
    }
  } else if (t.phase === 'windup') {
    const showTailWindup = !hasNoTelegraphs() && cfg.windupDur - t.phaseT <= 0.32 && isImgReady('bossTailSlam');
    t.spriteKey = showTailWindup
      ? 'bossTailSlam'
      : getBossSwimKey(t.animTime, 7.5);
    const tailSlamMinY = Math.max(getRiverTopY(t.x), RIVER_SCROLL_SHORE_Y) + 118;
    if (t.y < tailSlamMinY) {
      t.y += (tailSlamMinY - t.y) * Math.min(1, dt * 8);
    }
    if (showTailWindup) {
      t.y = Math.max(tailSlamMinY, Math.min(span.bottom - 34, t.y));
    }
    t.submerge += (0.58 - t.submerge) * Math.min(1, dt * 5);
    t.tilt = Math.sin(t.animTime * 8) * 0.06;
    if (Math.random() < dt * 18) {
      spawnSplash(t.x + 82, t.y + 12, 2, 145, '#e0f7ff', 4.2);
    }
    if (t.phaseT >= cfg.windupDur) {
      t.phase = 'strike';
      t.phaseT = 0;
      t.tailWaveTimer = 0.08;
      t.tailSlamTimer = 0.42;
      spawnSplash(t.x + 76, t.y + 12, 22, 185, '#e0f7ff', 5);
      spawnRipple(t.x + 40, t.y + 14, 16, 98, 'rgba(224,247,255,0.82)', 3.2);
    }
  } else if (t.phase === 'strike') {
    t.spriteKey =
      t.tailSlamTimer > 0 && isImgReady('bossTailSlam')
        ? 'bossTailSlam'
        : getBossSwimKey(t.animTime, 9.0);
    t.submerge += (0.54 - t.submerge) * Math.min(1, dt * 5);
    t.tilt = Math.sin(t.animTime * 11) * 0.07;

    if (t.which === 2) {
      // Short forward feint & retreat during Teaser 2
      const sp = Math.min(1, t.phaseT / cfg.strikeDur);
      t.x = TEASER_HOME_X - Math.sin(sp * Math.PI) * 105;
      t.y = span.mid + Math.sin(sp * Math.PI * 2) * (span.height * 0.14);
    } else {
      t.x = Math.min(BOSS_CFG.maxX, TEASER_HOME_X + Math.sin(t.phaseT * 2.2) * 14);
      t.y += (t.singleLaneY - t.y) * Math.min(1, dt * 3);
    }
    if (t.spriteKey === 'bossTailSlam') {
      t.x = Math.min(BOSS_CFG.maxX, t.x);
      t.y = Math.max(Math.max(getRiverTopY(t.x), RIVER_SCROLL_SHORE_Y) + 118, Math.min(span.bottom - 34, t.y));
    }

    if (!t.whirlpoolsSpawned) {
      t.whirlpoolsSpawned = true;
      const midSpan = getRiverSpan(580);
      if (t.which === 1) {
        const wy = Math.max(midSpan.top + 48, Math.min(midSpan.bottom - 48, t.singleLaneY));
        spawnWhirlpool(575, wy, midSpan.height);
      } else {
        // Staggered whirlpools in upper & lower halves with clear >= 112 px corridor
        const ry = Math.round(LEVEL1_PACE.whirlpool.radiusFrac * midSpan.height);
        const topWpY = Math.max(midSpan.top, RIVER_SCROLL_SHORE_Y + 14) + ry + 36;
        const botWpY = midSpan.bottom - ry - 14;
        spawnWhirlpool(545, topWpY, midSpan.height);
        spawnWhirlpool(695, botWpY, midSpan.height);
      }
    }

    if (t.tailWavesSpawned < cfg.tailWaveCount) {
      t.tailWaveTimer -= dt;
      if (t.tailWaveTimer <= 0) {
        const waveX = Math.max(460, t.x - 135);
        const wSpan = getRiverSpan(waveX);
        if (t.which === 1) {
          spawnTailWave(waveX, t.singleLaneY, wSpan.height * cfg.zoneHeightFrac);
        } else {
          // Broad upper/lower waves covering ~50% zone
          const waveH = wSpan.height * 0.46;
          const wy =
            t.tailWavesSpawned % 2 === 0
              ? wSpan.top + waveH * 0.5 + 8
              : wSpan.bottom - waveH * 0.5 - 8;
          spawnTailWave(waveX, wy, waveH);
        }
        t.tailWavesSpawned += 1;
        t.tailWaveTimer = cfg.tailWaveInterval;
        t.tailSlamTimer = 0.34;
        spawnSplash(t.x + 70, t.y + 10, 18, 175, '#e0f7ff', 4.8);
      }
    }

    if (t.phaseT >= cfg.strikeDur) {
      t.phase = 'dive';
      t.phaseT = 0;
      t.diveSurfaceY = t.y;
      t.spriteKey = 'bossDive';
      SFX.splash(true);
      spawnSplash(t.x - 14, t.y + 18, 16, 165, '#bae6fd', 4.0, 34);
      spawnRipple(t.x, t.y + 14, 14, 88, 'rgba(224,247,255,0.78)', 3);
    }
  } else if (t.phase === 'dive') {
    const p = Math.min(1, t.phaseT / cfg.diveDur);
    t.spriteKey = 'bossDive';
    t.submerge = 0.35 + p * 0.65;
    t.depth = p;
    t.tilt = 0.08 - p * 0.24;
    t.y = t.diveSurfaceY + p * 112;
    if (Math.random() < dt * 16) {
      spawnRipple(t.x - 12, t.diveSurfaceY + 8, 10, 52, 'rgba(224,247,255,0.68)', 2.4);
    }
    if (t.phaseT >= cfg.diveDur) {
      t.active = false;
    }
  }
}

function updateApproach(dt) {
  const ap = state.approach;
  const diff = getDifficultyConfig();
  ap.elapsed += dt;
  ap.progress = Math.min(1, ap.elapsed / LEVEL1_PACE.approachDuration);
  const p = ap.progress;

  // Guaranteed special pickup at ~15%
  if (!ap.guaranteedSpecialDropped && p >= LEVEL1_PACE.guaranteedSpecialPct) {
    ap.guaranteedSpecialDropped = true;
    spawnSpecialPickup(true);
  }

  // Trigger Teaser #1 at 20% and Teaser #2 at 55%
  if (!ap.teaser1Triggered && p >= LEVEL1_PACE.teaser1.triggerPct) {
    ap.teaser1Triggered = true;
    startTeaser(1);
  }
  if (!ap.teaser2Triggered && p >= LEVEL1_PACE.teaser2.triggerPct) {
    ap.teaser2Triggered = true;
    startTeaser(2);
  }

  // Segment-specific wave logic
  if (p < LEVEL1_PACE.warmupEnd) {
    // 0-20% Warmup: calm perches and single obstacles with safe corridor
    state.enemySpawnTimer -= dt;
    if (state.enemySpawnTimer <= 0) {
      spawnEnemy('perch');
      state.enemySpawnTimer = (2.15 + Math.random() * 0.85) / diff.spawnRateMult;
    }
    state.obstacleSpawnTimer -= dt;
    if (state.obstacleSpawnTimer <= 0) {
      spawnObstacle(true);
      state.obstacleSpawnTimer = 3.2 + Math.random() * 1.4;
    }
  } else if (p < LEVEL1_PACE.teaser1End) {
    // 20-30% Teaser 1: heavily suppressed small enemies, no new obstacles
    state.enemySpawnTimer -= dt;
    if (state.enemySpawnTimer <= 0) {
      spawnEnemy('perch');
      state.enemySpawnTimer = (2.1 * LEVEL1_PACE.teaser1.spawnSuppressMult + Math.random() * 0.9) / diff.spawnRateMult;
    }
  } else if (p < LEVEL1_PACE.rapidsEnd) {
    // 30-55% Rapids: pike + spitter + denser safe obstacles + support drops when hurt
    state.enemySpawnTimer -= dt;
    if (state.enemySpawnTimer <= 0) {
      const roll = Math.random();
      if (roll < 0.45) spawnEnemy('pike');
      else if (roll < 0.80) spawnEnemy('spitter');
      else spawnEnemy('perch');
      state.enemySpawnTimer = (1.75 + Math.random() * 0.8) / diff.spawnRateMult;
    }
    state.obstacleSpawnTimer -= dt;
    if (state.obstacleSpawnTimer <= 0) {
      spawnObstacle(true);
      state.obstacleSpawnTimer = 2.3 + Math.random() * 1.1;
    }
    state.healSpawnTimer -= dt;
    if (state.healSpawnTimer <= 0) {
      spawnHealPickup(false);
      state.healSpawnTimer = 6.2 + Math.random() * 2.5;
    }
    state.specialSpawnTimer -= dt;
    if (state.specialSpawnTimer <= 0) {
      spawnSpecialPickup(false);
      state.specialSpawnTimer = 7.5 + Math.random() * 2.5;
    }
  } else if (p < LEVEL1_PACE.teaser2End) {
    // 55-68% Teaser 2: moderately suppressed enemy spawn
    state.enemySpawnTimer -= dt;
    if (state.enemySpawnTimer <= 0) {
      spawnEnemy(Math.random() < 0.65 ? 'perch' : 'pike');
      state.enemySpawnTimer = (1.9 * LEVEL1_PACE.teaser2.spawnSuppressMult + Math.random() * 0.85) / diff.spawnRateMult;
    }
  } else if (p < LEVEL1_PACE.breatherStart) {
    // 68-85.5% Pre-boss onslaught: fast torpedoes paired with perches & spitters
    state.enemySpawnTimer -= dt;
    if (state.enemySpawnTimer <= 0) {
      const roll = Math.random();
      if (roll < 0.42) {
        spawnEnemy('torpedo');
        if (Math.random() < 0.6) spawnEnemy('perch');
      } else if (roll < 0.72) {
        spawnEnemy('spitter');
      } else {
        spawnEnemy('pike');
      }
      state.enemySpawnTimer = (1.65 + Math.random() * 0.7) / diff.spawnRateMult;
    }
    state.obstacleSpawnTimer -= dt;
    if (state.obstacleSpawnTimer <= 0) {
      spawnObstacle(true);
      state.obstacleSpawnTimer = 3.0 + Math.random() * 1.4;
    }
  } else if (p < LEVEL1_PACE.onslaughtEnd) {
    // 85.5-90% Breather (~2.9 s): NO new enemies/obstacles, guaranteed heal or special
    if (!ap.breatherBannerShown) {
      ap.breatherBannerShown = true;
      showBanner('ПЕРЕДИШКА!', 1.5);
    }
    if (!ap.breatherPickupDropped) {
      ap.breatherPickupDropped = true;
      if (state.boat.hp < state.boat.maxHp) spawnHealPickup(true);
      else spawnSpecialPickup(true);
    }
  } else {
    // 90-100% Calm before boss: stop spawns, shadow glides underwater
    if (!ap.calmBannerShown) {
      ap.calmBannerShown = true;
      showBanner('ВОНА ЙДЕ...', 2.0);
    }
    const calmFrac = Math.min(1, (p - LEVEL1_PACE.onslaughtEnd) / (1 - LEVEL1_PACE.onslaughtEnd));
    const span = getRiverSpan(BOSS_CFG.homeX);
    ap.calmShadowX = W + 140 + (BOSS_CFG.homeX - (W + 140)) * calmFrac;
    ap.calmShadowY = span.mid + Math.sin(calmFrac * Math.PI * 2) * 32;
    if (!hasNoTelegraphs()) {
      ap.calmBubbleTimer -= dt;
      if (ap.calmBubbleTimer <= 0) {
        ap.calmBubbleTimer = 0.08;
        spawnRipple(
          ap.calmShadowX + (Math.random() - 0.5) * 36,
          ap.calmShadowY + (Math.random() - 0.5) * 18,
          6,
          30,
          'rgba(186,230,253,0.62)',
          2
        );
      }
    }
  }

  if (p >= 1) {
    enterBossBattleFromApproach();
  }
}

// =========================================================================
// UPDATES
// =========================================================================
function spawnCattail(x, isSeamMask = false) {
  const slot = state.river.cattails.find((c) => !c.active);
  if (!slot) return false;
  slot.active = true;
  slot.x = x;
  slot.y = H + Math.round(H * (isSeamMask ? 0.118 : 0.113));
  slot.scale = isSeamMask ? 1.12 : 0.78 + Math.random() * 0.26;
  slot.flipX = isSeamMask ? false : Math.random() < 0.5;
  slot.speedMult = isSeamMask ? 1.04 : 1.2 + Math.random() * 0.1;
  slot.swayPhase = Math.random() * Math.PI * 2;
  slot.isSeamMask = isSeamMask;
  slot.kind = isSeamMask ? 'fgCattails' : pickFgKind();
  if (!isSeamMask) {
    const k = FG_KINDS[slot.kind];
    slot.y = H + Math.round(H * k.yOff);
    slot.scale = 0.85 + Math.random() * 0.3;
  }
  return true;
}

function updateWaterFlow(dt) {
  const mult = getCurrentFlowSpeedMult();
  const river = state.river;
  const waterDx = WATER_SCROLL_BASE * mult * dt;

  if (state.mode === 'approach') {
    const p = state.approach.progress;
    let deltaCove = 0;
    if (p < COVE_BRIDGE_START) {
      river.coveX = W;
      river.bridgeEntered = false;
      river.waterScrollX = (river.waterScrollX + waterDx) % WATER_TILE_W;
      let bankMult = BANK_PARALLAX;
      if (p >= 0.78) {
        const bt = Math.max(0, Math.min(1, (p - 0.78) / (COVE_BRIDGE_START - 0.78)));
        const bs = bt * bt * (3 - 2 * bt);
        bankMult = BANK_PARALLAX + (1.0 - BANK_PARALLAX) * bs;
      }
      river.bankScrollX = (river.bankScrollX + waterDx * bankMult) % BANK_TILE_W;
    } else {
      const totalTravel = W + COVE_BRIDGE_ADVANCE;
      const prevCoveX = !river.bridgeEntered ? totalTravel : river.coveX;
      river.bridgeEntered = true;
      const coveFrac = Math.max(0, Math.min(1, (p - COVE_BRIDGE_START) / (COVE_SETTLE_END - COVE_BRIDGE_START)));
      const coveEase = 1 - Math.pow(1 - coveFrac, 1.25);
      river.coveX = coveFrac >= 1 ? 0 : totalTravel * (1 - coveEase);
      deltaCove = Math.max(0, prevCoveX - river.coveX);
      river.waterScrollX = (river.waterScrollX + deltaCove) % WATER_TILE_W;
      river.bankScrollX = (river.bankScrollX + deltaCove) % BANK_TILE_W;
      if (!river.seamCattailSpawned && river.coveX < W) {
        river.seamCattailSpawned = true;
        spawnCattail(river.coveX + 16, true);
      }
    }

    // Stop spawning regular foreground cattails ~7% before 0.90 so they clear cove bottom-right reeds
    if (p < 0.83) {
      river.cattailSpawnCd -= dt;
      if (river.cattailSpawnCd <= 0) {
        const hasClose = river.cattails.some((c) => c.active && c.x > W - 260);
        if (!hasClose && spawnCattail(W + 130, false)) {
          river.cattailSpawnCd = 2.6 + Math.random() * 1.9;
        } else {
          river.cattailSpawnCd = 0.65;
        }
      }
    }

    for (const c of river.cattails) {
      if (!c.active) continue;
      if (c.isSeamMask) {
        c.x -= deltaCove * 1.18;
      } else {
        c.x -= waterDx * c.speedMult;
      }
      if (c.x < -190) c.active = false;
    }
  } else {
    river.coveX = 0;
    river.bridgeEntered = false;
  }

  if (river.ambient) {
    for (const a of river.ambient) {
      const aStep = a.type === 'envLilypadSmall' ? a.speed * mult : a.speed;
      a.x -= aStep * dt;
      if (a.x < -170) {
        if (a.type === 'envLilypadSmall') {
          placeAmbientLily(a, river.ambient, W + 120, W + 420);
        } else {
          a.x = W + 120 + Math.random() * 260;
          a.laneT = 0.1 + Math.random() * 0.8;
        }
        a.flip = Math.random() < 0.5;
      }
    }
  }

  for (const s of flowStreaks) {
    s.x -= s.speed * mult * dt;
    if (s.x + s.len < -20) {
      s.x = W + 20 + Math.random() * 60;
      s.laneT = 0.08 + Math.random() * 0.84;
      s.len = 36 + s.laneT * 52 + Math.random() * 34;
      s.speed = (78 + Math.random() * 44) * (0.62 + s.laneT * 0.78);
    }
  }
  for (const s of foregroundSheen) {
    s.x -= s.speed * mult * dt;
    if (s.x + s.len < -24) {
      s.x = W + 24 + Math.random() * 70;
      s.laneT = 0.06 + Math.random() * 0.88;
      s.len = 34 + s.laneT * 42 + Math.random() * 38;
      s.speed = (102 + Math.random() * 54) * (0.68 + s.laneT * 0.68);
    }
  }
  for (const d of riverDebris) {
    d.x -= d.speed * mult * dt;
    d.rot += d.vrot * dt;
    if (d.x < -28) {
      d.x = W + 20 + Math.random() * 65;
      d.laneT = 0.06 + Math.random() * 0.88;
      d.speed = (96 + Math.random() * 48) * (0.65 + d.laneT * 0.72);
      d.size = 2.6 + d.laneT * 2.4 + Math.random() * 1.4;
      d.rot = Math.random() * Math.PI * 2;
    }
  }
  for (const wp of boatWakePool) {
    if (!wp.active) continue;
    wp.life += dt;
    wp.x -= (wp.boost ? 145 : 98) * mult * dt;
    wp.r += (wp.boost ? 24 : 15) * dt;
    if (wp.life >= wp.dur) wp.active = false;
  }
  for (const or of oarRipples) {
    if (!or.active) continue;
    or.life += dt;
    or.x -= (or.boost ? 132 : 96) * mult * dt;
    if (or.kind === 'drop') {
      or.x += or.vx * dt;
      or.y += or.vy * dt;
      or.vy *= Math.exp(-3.5 * dt);
    }
    if (or.life >= or.dur) or.active = false;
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
  if (b.shootAnimTimer > 0) b.shootAnimTimer = Math.max(0, b.shootAnimTimer - dt);
  if (b.oarBonkTimer > 0) b.oarBonkTimer = Math.max(0, b.oarBonkTimer - dt);
  if (b.grabExitGuardTimer > 0) b.grabExitGuardTimer = Math.max(0, b.grabExitGuardTimer - dt);
  if (b.dashCd > 0) b.dashCd = Math.max(0, b.dashCd - dt);

  const grabbed = isBoatGrabbed();
  if (b.reloading && !grabbed) {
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
  const isBoosted = isDashing || b.shieldInvulnTimer > 0;
  if (b.dashTimer > 0) b.dashTimer = Math.max(0, b.dashTimer - dt);
  const speedMult = isDashing ? DASH.speedMult : 1;

  const targetJoyX = joystick.active ? joystick.moveX : 0;
  const targetJoyY = joystick.active ? joystick.moveY : 0;
  const joyAlpha = 1 - Math.exp(-joystick.smoothRate * dt);
  joystick.smoothX += (targetJoyX - joystick.smoothX) * joyAlpha;
  joystick.smoothY += (targetJoyY - joystick.smoothY) * joyAlpha;
  if (targetJoyX === 0 && Math.abs(joystick.smoothX) < 0.004) joystick.smoothX = 0;
  if (targetJoyY === 0 && Math.abs(joystick.smoothY) < 0.004) joystick.smoothY = 0;

  let mx = (keys['ArrowRight'] || keys['KeyD'] ? 1 : 0) - (keys['ArrowLeft'] || keys['KeyA'] ? 1 : 0);
  let my = (keys['ArrowDown'] || keys['KeyS'] ? 1 : 0) - (keys['ArrowUp'] || keys['KeyW'] ? 1 : 0);
  mx += joystick.smoothX;
  my += joystick.smoothY;
  const mLen = Math.hypot(mx, my);
  if (mLen > 1) {
    mx /= mLen;
    my /= mLen;
  }
  const moveSpd = BOAT_CFG.speed * speedMult * (grabbed ? 0.14 : 1);
  const targetVx = mx * moveSpd;
  const targetVy = my * moveSpd;
  const isDecelX = Math.abs(mx) < 0.001 || (targetVx * b.vx >= 0 && Math.abs(targetVx) < Math.abs(b.vx) - 1);
  const isDecelY = Math.abs(my) < 0.001 || (targetVy * b.vy >= 0 && Math.abs(targetVy) < Math.abs(b.vy) - 1);
  const rateX =
    (isDecelX
      ? BOAT_CFG.decelLerp
      : targetVx * b.vx < -1
      ? BOAT_CFG.reverseLerp
      : BOAT_CFG.accelLerp) * (isDashing ? DASH.speedMult : 1);
  const rateY =
    (isDecelY
      ? BOAT_CFG.decelLerp
      : targetVy * b.vy < -1
      ? BOAT_CFG.reverseLerp
      : BOAT_CFG.accelLerp) * (isDashing ? DASH.speedMult : 1);
  b.vx += (targetVx - b.vx) * (1 - Math.exp(-rateX * dt));
  b.vy += (targetVy - b.vy) * (1 - Math.exp(-rateY * dt));
  if (mx === 0 && Math.abs(b.vx) < 1.5) b.vx = 0;
  if (my === 0 && Math.abs(b.vy) < 1.5) b.vy = 0;
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  // Clamp boat inside left river channel (keep biting pike in viewport when grabbed)
  const clampMaxX = grabbed ? Math.min(BOAT_CFG.maxX, W - 305) : BOAT_CFG.maxX;
  b.x = Math.max(BOAT_CFG.minX, Math.min(clampMaxX, b.x));
  const minY = getRiverTopY(b.x) + 18;
  const maxY = getRiverBottomY(b.x) - 24;
  b.y = Math.max(minY, Math.min(maxY, b.y));

  // Tilt smoothly with vertical motion
  const targetTilt = Math.max(-0.13, Math.min(0.13, b.vy * 0.00032));
  b.tilt += (targetTilt - b.tilt) * (1 - Math.exp(-8 * dt));

  // Advance rowing cycle speed smoothly from idle drift -> cruising -> dash boost
  const boatSpd = Math.hypot(b.vx, b.vy);
  const spdNorm = Math.min(1.5, boatSpd / BOAT_CFG.speed);
  const rowHz = isDashing ? 11.5 : 2.2 + spdNorm * 5.8;
  const prevRowStep = Math.floor(b.rowPhase) % 4;
  b.rowPhase = (b.rowPhase + dt * rowHz) % 4;
  const nextRowStep = Math.floor(b.rowPhase) % 4;
  if (!grabbed && nextRowStep !== prevRowStep && (nextRowStep === 1 || nextRowStep === 3)) {
    emitOarStrokeRipples(b, spdNorm, isBoosted, nextRowStep === 3);
  }

  // Stern foam wake puffs & ripples (stronger during shield-wave boost)
  const wakeEmitRate = isBoosted ? 26 : 12;
  if (Math.random() < dt * wakeEmitRate) {
    emitBoatWake(b.x - 62, b.y + 24 + (Math.random() - 0.5) * 14, isBoosted);
  }
  const wakeRate = isDashing ? 28 : 11;
  if (Math.random() < dt * wakeRate) {
    spawnRipple(b.x - 56, b.y + 18 + (Math.random() - 0.5) * 14, 5, isDashing ? 34 : 24, isDashing ? 'rgba(186,230,253,0.72)' : 'rgba(255,255,255,0.42)', 1.8);
  }
  if (isDashing && Math.random() < dt * 20) {
    spawnSplash(b.x - 54, b.y + 20 + (Math.random() - 0.5) * 10, 2, 95, '#e0f7ff', 3.0);
  }

  // Aiming
  if (!state.isTouch && pointer.active && pointer.moved) {
    const m = getMuzzleWorld();
    const raw = Math.atan2(pointer.y - m.y, pointer.x - m.x);
    b.aimAngle = Math.max(-0.95, Math.min(0.95, raw));
  } else {
    b.aimAngle = getAutoAimAngle();
  }

  // Consume buffered tap on first ready frame (paused while grabbed)
  if (!grabbed) {
    if (bufferBefore > 0 && bufferBefore + 1e-6 >= readyIn && !state.paused && isGameplayMode() && b.fireCd <= 0 && !b.reloading) {
      const angle = b.fireBufferAngle !== null ? b.fireBufferAngle : state.isTouch ? getAutoAimAngle() : b.aimAngle;
      b.fireBufferTimer = 0;
      b.fireBufferAngle = null;
      fireShotgun(angle);
    } else if (b.fireBufferTimer <= 0) {
      b.fireBufferAngle = null;
    }

    // Hold-to-fire ONLY during active "Картеч"
    if (state.specialActive && state.specialAmmo > 0 && isGameplayMode()) {
      if (pointer.fireBtnDown) fireShotgun(getAutoAimAngle());
      else if (!state.isTouch && pointer.down) fireShotgun(b.aimAngle);
    }
  }
}

function getSpitterMouthWorld(e) {
  const align = SPRITE_ALIGN.enemySpitterSpit;
  const img = assets.enemySpitterSpit;
  const aspect = img && img.naturalWidth > 0 ? img.naturalHeight / img.naturalWidth : 0.866;
  const w = e.drawW * align.drawScale;
  const h = w * aspect;
  const drawY = e.y + Math.sin(e.phase) * 3.0;
  const drawCenterX = e.x + (0.5 - align.anchorX) * w;
  const drawCenterY = drawY + (0.5 - align.anchorY) * h;
  return {
    x: drawCenterX - w / 2 + SPITTER_MOUTH_NORM.x * w,
    y: drawCenterY - h / 2 + SPITTER_MOUTH_NORM.y * h
  };
}

function isBreachGrabContact(boss, b) {
  if (Math.hypot(b.x - boss.warnX, b.y - boss.warnY) < BOSS_CFG.grabHitRadius) {
    return true;
  }
  const info = getBossHitInfo();
  const head = info.circles && info.circles[0];
  if (head && Math.hypot(b.x - head.x, b.y - head.y) < head.r + BOAT_CFG.hitRadiusEnemy + 16) {
    return true;
  }
  return false;
}

function latchBossOntoBoat() {
  const boss = state.boss;
  const b = state.boat;
  const grabOffsetX = 156;
  boss.state = 'boat_grab';
  boss.grabSub = 'latch';
  boss.grabQuickApproach = false;
  boss.breachDodgedByDash = false;
  boss.stateT = 0;
  boss.diveRemainingSec = 0;
  boss.depth = 0;
  boss.jumpH = 0;
  boss.submerge = 0.44;
  boss.scale = 1;
  boss.tilt = 0;
  boss.stunDurOverride = 0;
  boss.stunDmgMult = 1.0;
  boss.grabTimer = getBoatGrabHoldDur();
  boss.grabTaps = 0;
  boss.grabTapsNeeded = BOAT_GRAB_CFG.tapsNeeded[state.difficulty] || 4;
  boss.grabCd = BOAT_GRAB_CFG.cooldown;
  b.x = Math.max(BOAT_CFG.minX, Math.min(Math.min(BOAT_CFG.maxX, W - 305), b.x));
  b.fireBufferTimer = 0;
  b.fireBufferAngle = null;
  b.shootAnimTimer = 0;
  b.oarBonkTimer = 0;
  pointer.fireBtnDown = false;
  pointer.down = false;
  btnFire.classList.remove('is-pressed');
  boss.x = b.x + grabOffsetX;
  boss.y = b.y + 6;
  boss.spriteKey = isImgReady('bossGrabA') ? 'bossGrabA' : 'bossAttack';
  SFX.roar();
  SFX.splash(true);
  state.shake = Math.max(state.shake, 11);
  spawnSplash(b.x + 82, b.y + 10, 16, 155, '#e0f7ff', 3.8, 24);
  spawnRipple(b.x + 68, b.y + 14, 14, 96, 'rgba(251, 191, 36, 0.85)', 3.6);
  updateHUD();
}

function updateBoss(dt) {
  const boss = state.boss;
  const b = state.boat;
  if (!boss.active) return;

  const hard = isHardMode();
  const noTel = hasNoTelegraphs();
  const diff = getDifficultyConfig();

  boss.stateT += dt;
  boss.animTime += dt;
  if (boss.hurtFlash > 0) boss.hurtFlash = Math.max(0, boss.hurtFlash - dt);
  if (boss.tailSlamTimer > 0) boss.tailSlamTimer = Math.max(0, boss.tailSlamTimer - dt);
  if (boss.phase >= 2 && boss.state !== 'boat_grab' && boss.grabCd > 0) {
    boss.grabCd = Math.max(0, boss.grabCd - dt);
  }
  if (boss._divePopupCd > 0) boss._divePopupCd = Math.max(0, boss._divePopupCd - dt);
  if (boss.state !== 'dive_approach') boss.diveRemainingSec = 0;

  if (boss.introTimer > 0) {
    boss.introTimer = Math.max(0, boss.introTimer - dt);
    const frac = 1 - boss.introTimer / Math.max(0.01, boss.introDur || BOSS_INTRO_DUR);
    const ease = 1 - Math.pow(1 - frac, 3); // easeOutCubic
    const startX = boss.introStartX || W + 120;
    boss.state = 'stalk';
    boss.spriteKey = getBossSwimKey(boss.animTime, 7.6);
    boss.depth = 0;
    boss.jumpH = 0;
    boss.scale = 1;
    boss.x = startX + (BOSS_CFG.homeX - startX) * ease;
    boss.y = BOSS_CFG.homeY + Math.sin(frac * Math.PI * 2) * 10;
    boss.submerge = 0.85 + (0.74 - 0.85) * ease;
    boss.tilt = (1 - ease) * -0.05 + Math.sin(state.time * 4.5) * 0.025;
    if (boss.x < W + 70) {
      if (Math.random() < dt * 20) {
        spawnSplash(boss.x - 95, boss.y + 12 + (Math.random() - 0.5) * 14, 2, 115, '#e0f7ff', 3.4);
      }
      if (Math.random() < dt * 14) {
        spawnRipple(boss.x - 86, boss.y + 14, 8, 42, 'rgba(224,247,255,0.58)', 2.1);
      }
      if (Math.random() < dt * 18) {
        spawnSplash(boss.x + 86, boss.y + 8 + (Math.random() - 0.5) * 16, 1, 72, '#bae6fd', 2.4);
      }
    }
    if (boss.introTimer <= 0) {
      boss.stateT = 0;
      boss.attackCd = 1.1;
    }
    return;
  }

  const isDeep = boss.state === 'dive_approach' && (boss.diveSub === 'track' || boss.diveSub === 'lock' || boss.depth >= 0.55);
  if (!isDeep && boss.state !== 'breach_jump' && boss.state !== 'boat_grab' && Math.hypot(boss.x - b.x, boss.y - b.y) < BOSS_CFG.bumpRadius * boss.scale + 18) {
    damageBoat(1, 'ТАРАН ЩУКИ!');
  }

  const pSpeed = 1 + (boss.phase - 1) * 0.22;

  if (boss.state === 'stalk') {
    boss.spriteKey = getBossSwimKey(boss.animTime, 4.8 * pSpeed);
    boss.depth += (0 - boss.depth) * Math.min(1, dt * 4);
    boss.submerge += (0.74 + Math.sin(state.time * 2.4) * 0.06 - boss.submerge) * Math.min(1, dt * 4.5);
    boss.jumpH = 0;
    boss.scale += (1 - boss.scale) * Math.min(1, dt * 5);
    boss.tilt += (Math.sin(state.time * 1.9) * 0.03 - boss.tilt) * Math.min(1, dt * 5);

    const tx = BOSS_CFG.homeX + Math.sin(state.time * 1.15 * pSpeed) * 40;
    const ty = 296 + Math.sin(state.time * 1.65) * 62;
    boss.x += (tx - boss.x) * Math.min(1, dt * 3.2);
    boss.y += (ty - boss.y) * Math.min(1, dt * 3.2);

    if (Math.random() < dt * 8) {
      spawnRipple(boss.x + 28, boss.y - 14, 8, 34, 'rgba(224,247,255,0.26)', 1.4);
    }

    boss.attackCd -= dt;
    if (boss.attackCd <= 0) {
      const r = Math.random();
      if (r < 0.28) {
        boss.state = 'dive_approach';
        boss.diveSub = 'plunge';
        boss.diveSurfaceY = boss.y;
        boss.stateT = 0;
        boss.spriteKey = 'bossDive';
        SFX.splash(true);
        spawnSplash(boss.x - 16, boss.y + 18, 16, 155, '#bae6fd', 4.0, 34);
        spawnRipple(boss.x - 10, boss.y + 14, 14, 82, 'rgba(224,247,255,0.72)', 3);
        if (!noTel) spawnPopup(boss.x, boss.y - 72, 'ПІРНАЄ!', '#7dd3fc', 17);
      } else if (r < 0.54) {
        boss.state = 'wave_volley';
        boss.stateT = 0;
        boss.waveCount = 0;
        boss.spriteKey = 'bossSwimA';
        if (!noTel) spawnPopup(boss.x, boss.y - 72, 'ХВИЛІ!', '#bae6fd', 17);
      } else if (r < 0.78) {
        const canGrab =
          boss.phase >= 2 &&
          boss.grabCd <= 0 &&
          b.invuln <= 0 &&
          b.dashTimer <= 0 &&
          b.shieldInvulnTimer <= 0 &&
          Math.random() < 0.42;
        if (canGrab) {
          boss.state = 'boat_grab';
          boss.grabSub = 'approach';
          boss.grabQuickApproach = false;
          boss.stateT = 0;
          boss.grabTaps = 0;
          boss.grabTapsNeeded = BOAT_GRAB_CFG.tapsNeeded[state.difficulty] || 4;
          boss.grabTimer = getBoatGrabHoldDur();
          boss.grabCd = BOAT_GRAB_CFG.cooldown;
          boss.spriteKey = 'bossSwimA';
          if (!noTel) {
            spawnPopup(boss.x, boss.y - 72, 'ЗАХВАТ!', '#fbbf24', 18);
            spawnRipple(boss.x - 10, boss.y + 8, 12, 68, 'rgba(251, 191, 36, 0.72)', 2.8);
          }
        } else {
          boss.laneY = Math.max(getRiverTopY(boss.x) + 34, Math.min(getRiverBottomY(boss.x) - 36, b.y));
          boss.spriteKey = 'bossSwimA';
          boss.stateT = 0;
          if (noTel) {
            // Skip lunge_warn telegraph on "Рибалка" and "Хижак"
            boss.state = 'lunge_dash';
            boss.hardLungeAlignT = 0.18;
            SFX.roar();
            spawnSplash(boss.x + 28, boss.y + 22, 16, 175, '#e0f7ff', 4.0, 34);
          } else {
            boss.state = 'lunge_warn';
            spawnPopup(boss.x, boss.y - 72, 'ТАРАН!', '#fda4af', 18);
          }
        }
      } else {
        boss.state = 'surface_taunt';
        boss.stateT = 0;
        boss.didSummon = false;
        boss.spriteKey = 'bossSmug';
        SFX.roar();
        spawnSplash(boss.x, boss.y + 28, 14, 145, '#e0f7ff', 3.4, 38);
        spawnRipple(boss.x, boss.y + 18, 16, 120, 'rgba(251, 191, 36, 0.88)', 4);
        spawnPopup(boss.x, boss.y - 78, 'ДО МЕНЕ, ЗГРАЯ!', '#fde047', 17);
      }
      boss.attackCd = Math.max(BOSS_CFG.attackCdMin, BOSS_CFG.attackCdBase - (boss.phase - 1) * BOSS_CFG.attackCdPhaseStep);
    }
  } else if (boss.state === 'surface_taunt') {
    boss.spriteKey = 'bossSmug';
    boss.depth = 0;
    boss.jumpH = 0;
    boss.submerge += (0.45 - boss.submerge) * Math.min(1, dt * 6);
    boss.tilt += (Math.sin(state.time * 4.5) * 0.04 - boss.tilt) * Math.min(1, dt * 6);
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
      boss.state = 'stalk';
      boss.stateT = 0;
      boss.didSummon = false;
    }
  } else if (boss.state === 'wave_volley') {
    const showSlam =
      isImgReady('bossTailSlam') &&
      (boss.tailSlamTimer > 0 || (!noTel && boss.waveCount === 0 && boss.stateT < 0.2));
    boss.spriteKey = showSlam ? 'bossTailSlam' : getBossSwimKey(boss.animTime, 7.0);
    boss.x = Math.min(BOSS_CFG.maxX, boss.x);
    const slamMinY = getRiverTopY(boss.x) + 114;
    if (boss.y < slamMinY) boss.y += (slamMinY - boss.y) * Math.min(1, dt * 10);
    if (showSlam) boss.y = Math.max(slamMinY, Math.min(getRiverBottomY(boss.x) - 32, boss.y));
    boss.depth = 0;
    boss.jumpH = 0;
    boss.submerge += (0.5 - boss.submerge) * Math.min(1, dt * 6);
    boss.tilt += (Math.sin(state.time * 7.5) * 0.04 - boss.tilt) * Math.min(1, dt * 8);
    const interval = boss.phase === 3 ? 0.36 : 0.48;
    const maxVolleys = boss.phase === 1 ? 2 : 3;
    if (boss.stateT >= boss.waveCount * interval && boss.waveCount < maxVolleys) {
      boss.waveCount += 1;
      boss.tailSlamTimer = 0.24;
      const baseAngle = Math.atan2(b.y - boss.y, b.x - (boss.x - 52));
      const count = boss.phase === 1 ? 4 : boss.phase === 2 ? 5 : 6;
      const spread = boss.phase === 1 ? 0.82 : 1.08;
      const spd = 250 + boss.phase * 22;
      for (let i = 0; i < count; i++) {
        const a = baseAngle + (i / (count - 1) - 0.5) * spread;
        state.enemyBullets.push({
          type: 'wave',
          x: boss.x - 76,
          y: boss.y + 4,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 14,
          life: 4.5
        });
      }
      SFX.splash(false);
      spawnSplash(boss.x - 72, boss.y + 8, 16, 150, '#e0f7ff', 4.6);
      spawnRipple(boss.x - 20, boss.y + 12, 16, 94, 'rgba(224,247,255,0.75)', 3);
    }
    if (boss.waveCount >= maxVolleys && boss.stateT >= maxVolleys * interval + 0.45) {
      boss.state = 'stalk';
      boss.stateT = 0;
    }
  } else if (boss.state === 'lunge_warn') {
    boss.spriteKey = getBossSwimKey(boss.animTime, 7.5);
    boss.depth = 0;
    boss.jumpH = 0;
    boss.submerge += (0.42 - boss.submerge) * Math.min(1, dt * 6);
    boss.tilt += (-0.04 - boss.tilt) * Math.min(1, dt * 8);
    boss.y += (boss.laneY - boss.y) * Math.min(1, dt * 6);
    if (Math.random() < dt * 10) spawnRipple(boss.x + 20, boss.y + 10, 6, 36, 'rgba(251,113,133,0.45)', 2);
    const dur = boss.phase === 3 ? BOSS_CFG.lungeWarnDurP3 : BOSS_CFG.lungeWarnDur;
    if (boss.stateT >= dur) {
      boss.state = 'lunge_dash';
      boss.stateT = 0;
      boss.hardLungeAlignT = 0;
      SFX.roar();
      spawnSplash(boss.x + 28, boss.y + 22, 16, 175, '#e0f7ff', 4.0, 34);
    }
  } else if (boss.state === 'lunge_dash') {
    boss.spriteKey = getBossSwimKey(boss.animTime, 9.0);
    boss.depth = 0;
    boss.jumpH = 0;
    boss.submerge = 0.4;
    boss.tilt = -0.07;
    if (boss.hardLungeAlignT > 0) {
      boss.hardLungeAlignT = Math.max(0, boss.hardLungeAlignT - dt);
      boss.y += (boss.laneY - boss.y) * Math.min(1, dt * 14);
    }
    const spd = BOSS_CFG.lungeSpeedBase + boss.phase * BOSS_CFG.lungeSpeedPhaseStep;
    boss.x -= spd * dt;
    if (Math.random() < 0.72) {
      spawnSplash(boss.x + 78, boss.y + 16 + (Math.random() - 0.5) * 16, 2, 125, '#e0f7ff', 3.2, 12);
      spawnRipple(boss.x + 62, boss.y + 12, 8, 42, 'rgba(224,247,255,0.62)', 2.2);
    }
    if (boss.x < -190) {
      boss.x = W + 165;
      boss.y = 285 + (Math.random() - 0.5) * 90;
      boss.state = 'stalk';
      boss.stateT = 0;
      boss.tilt = 0;
      boss.submerge = 0.74;
    }
  } else if (boss.state === 'boat_grab') {
    const approachDur = boss.grabQuickApproach
      ? (hard ? 0.22 : 0.30)
      : (hard ? BOAT_GRAB_CFG.hardApproachDur : BOAT_GRAB_CFG.approachDur);
    const grabOffsetX = 156;
    const targetX = b.x + grabOffsetX;
    const targetY = b.y + 6;
    if (boss.grabSub === 'approach') {
      boss.spriteKey = getBossSwimKey(boss.animTime, 8.5);
      boss.depth = 0;
      boss.jumpH = 0;
      boss.submerge += (0.46 - boss.submerge) * Math.min(1, dt * 8);
      boss.scale += (1 - boss.scale) * Math.min(1, dt * 8);
      const followRate = boss.grabQuickApproach ? 12.0 : (hard ? 8.5 : 6.2);
      const latchDist = boss.grabQuickApproach ? 48 : 28;
      boss.x += (targetX - boss.x) * Math.min(1, dt * followRate);
      boss.y += (targetY - boss.y) * Math.min(1, dt * followRate);
      boss.tilt = Math.max(-0.14, Math.min(0.14, (targetY - boss.y) * 0.002));
      if (Math.random() < dt * 16) {
        spawnRipple(boss.x + 56, boss.y + 12, 8, 42, 'rgba(224,247,255,0.52)', 2.0);
      }
      if (boss.stateT >= approachDur || Math.hypot(boss.x - targetX, boss.y - targetY) < latchDist) {
        if (b.shieldInvulnTimer > 0 || b.dashTimer > 0) {
          boss.state = 'stalk';
          boss.grabSub = 'none';
          boss.grabQuickApproach = false;
          boss.stateT = 0;
          boss.tilt = 0;
          spawnPopup(b.x, b.y - 54, 'ВІДБИТО!', '#67e8f9', 16);
          spawnSplash(b.x + 68, b.y, 14, 150, '#67e8f9', 3.6);
        } else {
          latchBossOntoBoat();
        }
      }
    } else if (boss.grabSub === 'latch') {
      const fIdx = Math.floor(boss.animTime * 9.0) % 2;
      boss.spriteKey = fIdx === 0
        ? (isImgReady('bossGrabA') ? 'bossGrabA' : 'bossAttack')
        : (isImgReady('bossGrabB') ? 'bossGrabB' : 'bossAttack');
      boss.x = b.x + grabOffsetX + Math.sin(state.time * 28) * 3.5;
      boss.y = b.y + 6 + Math.cos(state.time * 24) * 2.5;
      boss.depth = 0;
      boss.jumpH = 0;
      boss.submerge = 0.44;
      boss.scale = 1;
      boss.tilt = Math.sin(state.time * 22) * 0.045;
      boss.grabTimer -= dt;
      if (Math.random() < dt * 14) {
        spawnSplash(b.x + 80, b.y + 16, 1, 95, '#e0f7ff', 2.8, 12);
      }
      if (boss.grabTimer <= 0) {
        boss.grabSub = 'none';
        boss.grabQuickApproach = false;
        boss.grabTimer = 0;
        boss.stunDmgMult = 1.0;
        boss.stunDurOverride = 0;
        boss.grabCd = Math.max(boss.grabCd, BOAT_GRAB_CFG.cooldown);
        boss.grabFail += 1;
        if (dev.enabled) testStats.grabFail += 1;
        b.oarBonkTimer = 0;
        b.grabExitGuardTimer = BOAT_GRAB_CFG.grabExitDashGuard;
        b.fireCd = Math.max(b.fireCd, 0.16);
        b.fireBufferTimer = 0;
        b.fireBufferAngle = null;
        pointer.fireBtnDown = false;
        pointer.down = false;
        btnFire.classList.remove('is-pressed');
        const failDmg = hard ? BOAT_GRAB_CFG.failDamageHard : BOAT_GRAB_CFG.failDamage;
        b.invuln = 0;
        damageBoat(failDmg, 'ЗАХВАТ ЩУКИ!');
        if (isGameplayMode()) {
          boss.x = Math.min(BOSS_CFG.maxX, Math.max(boss.x + 70, b.x + 195));
          boss.state = 'dive_approach';
          boss.diveSub = 'plunge';
          boss.diveSurfaceY = boss.y;
          boss.stateT = 0;
          boss.spriteKey = 'bossDive';
          SFX.splash(true);
          spawnSplash(boss.x - 16, boss.y + 18, 16, 155, '#bae6fd', 4.0, 34);
          updateHUD();
        }
      }
    }
  } else if (boss.state === 'dive_approach') {
    const plungeDur = hard ? BOSS_CFG.hardDivePlungeDur : BOSS_CFG.divePlungeDur;
    const trackDur = hard
      ? boss.phase === 3
        ? BOSS_CFG.hardAmbushTrackDurP3
        : BOSS_CFG.hardAmbushTrackDur
      : boss.phase === 3
      ? BOSS_CFG.ambushTrackDurP3
      : BOSS_CFG.ambushTrackDur;
    const lockDur = noTel ? BOSS_CFG.hardAmbushLockDur : BOSS_CFG.ambushLockDur;

    boss.jumpH = 0;
    if (boss.diveSub === 'plunge') {
      const p = Math.min(1, boss.stateT / plungeDur);
      boss.diveRemainingSec = Math.max(0, plungeDur - boss.stateT + trackDur + lockDur);
      boss.spriteKey = 'bossDive';
      boss.submerge = 0.35 + p * 0.65;
      boss.depth = p;
      boss.tilt = 0.08 - p * 0.24;
      // Visually descend completely into the fixed waterline
      boss.y = boss.diveSurfaceY + p * 106;
      if (Math.random() < dt * 20) {
        spawnRipple(boss.x - 16, boss.diveSurfaceY + 8, 10, 52, 'rgba(224,247,255,0.68)', 2.4);
      }
      if (Math.random() < dt * 12) {
        spawnSplash(boss.x + (Math.random() - 0.5) * 68, boss.diveSurfaceY + 14, 1, 90, '#e0f7ff', 2.8, 14);
      }
      if (boss.stateT >= plungeDur) {
        boss.diveSub = 'track';
        boss.stateT = 0;
        boss.depth = 1;
        boss.submerge = 1;
        boss.y = boss.diveSurfaceY;
        boss.spriteKey = 'bossSwimA';
        boss.tilt = 0;
        if (!noTel) {
          spawnRipple(boss.x, boss.diveSurfaceY + 8, 14, 72, 'rgba(186,230,253,0.75)', 2.6);
        }
      }
    } else if (boss.diveSub === 'track') {
      boss.spriteKey = getBossSwimKey(boss.animTime, 6.0);
      boss.depth = 1;
      boss.submerge = 1;
      boss.diveRemainingSec = Math.max(0, trackDur - boss.stateT + lockDur);
      if (noTel) {
        const targetX = Math.max(BOAT_CFG.minX, Math.min(W - 90, b.x));
        const targetY = Math.max(getRiverTopY(targetX) + 24, Math.min(getRiverBottomY(targetX) - 26, b.y));
        boss.x += (targetX - boss.x) * Math.min(1, dt * 6.8 * pSpeed);
        boss.y += (targetY - boss.y) * Math.min(1, dt * 6.8 * pSpeed);
        // Track boat accurately right up until the final 0.24s lock shadow window
        boss.warnX = targetX;
        boss.warnY = targetY;
      } else {
        boss.x += (b.x - boss.x) * Math.min(1, dt * 3.8 * pSpeed);
        boss.y += (b.y - boss.y) * Math.min(1, dt * 3.8 * pSpeed);
        boss.warnX = boss.x;
        boss.warnY = boss.y;
        if (Math.random() < dt * 16) {
          spawnRipple(boss.x + (Math.random() - 0.5) * 34, boss.y + (Math.random() - 0.5) * 18, 6, 32, 'rgba(248,113,113,0.58)', 2);
        }
      }
      if (boss.stateT >= trackDur) {
        boss.diveSub = 'lock';
        boss.stateT = 0;
        if (noTel) {
          boss.x = boss.warnX;
          boss.y = boss.warnY;
        }
      }
    } else if (boss.diveSub === 'lock') {
      boss.depth = 1;
      boss.submerge = 1;
      boss.diveRemainingSec = Math.max(0, lockDur - boss.stateT);
      if (!noTel && Math.random() < dt * 18) {
        spawnRipple(boss.warnX + (Math.random() - 0.5) * 28, boss.warnY + 6, 6, 36, 'rgba(251,113,133,0.68)', 2.2);
      }
      if (boss.stateT >= lockDur) {
        boss.diveRemainingSec = 0;
        boss.depth = 0;
        boss.submerge = 0;
        boss.jumpH = 0;
        boss.x = boss.warnX;
        boss.y = boss.warnY;
        boss.scale = 1.18;
        boss.spriteKey = 'bossAttack';
        boss.tilt = 0.46;
        boss.breachDodgedByDash = false;
        const dashInvuln = b.shieldInvulnTimer > 0 || b.dashTimer > 0;
        if (dashInvuln) boss.breachDodgedByDash = true;
        if (
          state.mode === 'boss' &&
          isGameplayMode() &&
          !state.paused &&
          !isBoatGrabbed() &&
          !dashInvuln &&
          isBreachGrabContact(boss, b)
        ) {
          latchBossOntoBoat();
        } else {
          // Launch parabolic aerial breach jump!
          boss.state = 'breach_jump';
          boss.stateT = 0;
          state.shake = 15;
          SFX.roar();
          SFX.splash(true);
          spawnSplash(boss.warnX, boss.warnY + 18, 22, 225, '#e0f7ff', 4.2, 42);
          spawnRipple(boss.warnX, boss.warnY + 16, 18, 128, 'rgba(255,255,255,0.92)', 5);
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
      }
    }
  } else if (boss.state === 'breach_jump') {
    const p = Math.min(1, boss.stateT / BOSS_CFG.breachJumpDur);
    boss.depth = 0;
    boss.submerge = 0;
    boss.jumpH = Math.sin(p * Math.PI) * BOSS_CFG.breachJumpHeight;
    boss.scale = 1 + Math.sin(p * Math.PI) * 0.18;

    // Early emergence bite window catches boats that did not dodge or dash
    if (p <= 0.35 && !boss.breachDodgedByDash) {
      if (b.shieldInvulnTimer > 0 || b.dashTimer > 0) {
        boss.breachDodgedByDash = true;
      } else if (
        state.mode === 'boss' &&
        isGameplayMode() &&
        !state.paused &&
        !isBoatGrabbed() &&
        isBreachGrabContact(boss, b)
      ) {
        latchBossOntoBoat();
        return;
      }
    }

    // Left-facing sprite rotation: +rad tilts snout UP, -rad tilts snout DOWN
    if (p < 0.45) {
      const k = p / 0.45;
      boss.spriteKey = 'bossAttack';
      boss.tilt = 0.46 * (1 - k);
    } else if (p < 0.62) {
      const k = (p - 0.45) / 0.17;
      boss.spriteKey = 'bossAttack';
      boss.tilt = -0.14 * k;
    } else {
      const k = (p - 0.62) / 0.38;
      boss.spriteKey = 'bossDive';
      // boss_pike_dive.png is naturally angled ~32 deg nose-down-left
      boss.tilt = 0.18 - k * 0.32;
    }

    if (Math.random() < dt * 14) {
      spawnSplash(boss.x + (Math.random() - 0.5) * 60, boss.y - boss.jumpH + 26, 1, 78, '#e0f7ff', 2.8, 12);
    }

    if (p >= 1) {
      boss.state = 'stun';
      boss.stateT = 0;
      boss.jumpH = 0;
      boss.scale = 1;
      boss.tilt = 0;
      boss.submerge = 0.46;
      boss.breachDodgedByDash = false;
      boss.grabQuickApproach = false;
      boss.grabCd = Math.max(boss.grabCd, BOAT_GRAB_CFG.cooldown);
      boss.stunDurOverride = hard ? BOAT_GRAB_CFG.breachStunDurHard : BOAT_GRAB_CFG.breachStunDur;
      boss.stunDmgMult = hard ? BOAT_GRAB_CFG.breachStunDmgMultHard : 1.0;
      boss.spriteKey = isImgReady('bossStun') ? 'bossStun' : 'bossSmug';
      state.shake = Math.max(state.shake, 9);
      SFX.splash(true);
      spawnSplash(boss.x, boss.warnY + 18, 20, 195, '#e0f7ff', 4.0, 38);
      spawnRipple(boss.x, boss.warnY + 14, 20, 118, 'rgba(224,247,255,0.88)', 4.2);
      spawnPopup(
        boss.x,
        boss.y - 78,
        hard ? '×2! СТРІЛЯЙ!' : 'ВІДКРИТА! СТРІЛЯЙ!',
        hard ? '#fde047' : '#86efac',
        hard ? 19 : 16
      );
    }
  } else if (boss.state === 'stun') {
    boss.spriteKey = isImgReady('bossStun') ? 'bossStun' : 'bossSmug';
    boss.depth = 0;
    boss.jumpH = 0;
    boss.submerge += (0.46 - boss.submerge) * Math.min(1, dt * 6);
    boss.tilt = Math.sin(boss.stateT * 7.5) * 0.08;
    if (boss.stateT >= (boss.stunDurOverride || diff.stunDur)) {
      boss.state = 'stalk';
      boss.stateT = 0;
      boss.stunDurOverride = 0;
      boss.stunDmgMult = 1.0;
      boss.tilt = 0;
    }
  }

  // Clamp boss lightly inside river vertically while cruising on surface
  if (boss.state === 'stalk') {
    boss.y = Math.max(getRiverTopY(boss.x) + 36, Math.min(getRiverBottomY(boss.x) - 32, boss.y));
  }
}

function updateEnemies(dt) {
  const b = state.boat;
  const speedMult = getDifficultyConfig().speedMult;
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    e.phase += dt * 5.8;
    e.animTime += dt;
    if (e.hurt > 0) e.hurt = Math.max(0, e.hurt - dt);
    if (e.snapTimer > 0) e.snapTimer = Math.max(0, e.snapTimer - dt);
    if (e.snapCd > 0) e.snapCd = Math.max(0, e.snapCd - dt);
    if (e.spitAnimTimer > 0) e.spitAnimTimer = Math.max(0, e.spitAnimTimer - dt);

    if (e.type === 'perch') {
      const toBoat = Math.atan2(b.y - e.y, b.x - e.x);
      const dist = Math.hypot(b.x - e.x, b.y - e.y);
      const spd = ENEMY_CFG.perch.speed * speedMult;
      const launchPerchDash = () => {
        const dx = Math.max(120, e.x - b.x);
        const steerY = Math.max(-0.42, Math.min(0.42, (b.y - e.y) / dx));
        const len = Math.hypot(-1, steerY);
        const dSpd = PERCH_DASH_CFG.speed * speedMult;
        e.dashVx = (-1 / len) * dSpd;
        e.dashVy = (steerY / len) * dSpd;
        e.vx = e.dashVx;
        e.vy = e.dashVy;
        e.dashT = PERCH_DASH_CFG.dur;
        spawnRipple(e.x + 26, e.y + 4, 4, 22, 'rgba(224,247,255,0.68)', 1.8);
        spawnSplash(e.x + 28, e.y + 4, 3, 74, '#e0f7ff', 2.4);
      };

      if (e.dashWarnT > 0) {
        e.dashWarnT = Math.max(0, e.dashWarnT - dt);
        e.vx *= Math.exp(-8 * dt);
        e.vy *= Math.exp(-8 * dt);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.dashWarnT <= 0) launchPerchDash();
      } else if (e.dashT > 0) {
        e.dashT = Math.max(0, e.dashT - dt);
        e.x += e.dashVx * dt;
        e.y += e.dashVy * dt;
        e.tilt = Math.max(-0.22, Math.min(0.22, e.dashVy * -0.0009));
        if (Math.random() < dt * 16) {
          spawnSplash(e.x + 28, e.y + 5 + (Math.random() - 0.5) * 6, 1, 64, '#e0f7ff', 2.1);
        }
        if (e.dashT <= 0) {
          e.vx = e.dashVx * 0.42;
          e.vy = e.dashVy * 0.42;
        }
      } else {
        e.vx += (Math.min(-60 * speedMult, Math.cos(toBoat) * spd) - e.vx) * Math.min(1, dt * 2.2);
        e.vy += (Math.sin(toBoat) * spd * 0.72 - e.vy) * Math.min(1, dt * 2.2);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.tilt = Math.max(-0.18, Math.min(0.18, e.vy * -0.001));
        if (e.dashCd > 0) e.dashCd -= dt;
        if (
          e.dashCd <= 0 &&
          e.x >= PERCH_DASH_CFG.minX &&
          e.x <= PERCH_DASH_CFG.maxX &&
          dist >= PERCH_DASH_CFG.minBoatDist &&
          e.x > b.x + 55
        ) {
          e.dashCd = PERCH_DASH_CFG.cdMin + Math.random() * (PERCH_DASH_CFG.cdMax - PERCH_DASH_CFG.cdMin);
          if (!hasNoTelegraphs()) {
            e.dashWarnT = PERCH_DASH_CFG.warnDur;
            spawnRipple(e.x + 12, e.y + 4, 4, 20, 'rgba(186,230,253,0.62)', 1.6);
          } else {
            launchPerchDash();
          }
        }
      }
      if (dist < 180 && e.snapCd <= 0) {
        e.snapCd = 0.78;
        if (!hasNoTelegraphs()) {
          e.snapTimer = 0.18;
          spawnRipple(e.x - 18, e.y + 4, 4, 20, 'rgba(224,247,255,0.68)', 1.8);
        }
      }
    } else if (e.type === 'pike') {
      const toBoat = Math.atan2(b.y - e.y, b.x - e.x);
      const spd = ENEMY_CFG.pike.speed * speedMult;
      e.vx += (Math.min(-90 * speedMult, Math.cos(toBoat) * spd) - e.vx) * Math.min(1, dt * 2.5);
      e.vy += (Math.sin(toBoat) * spd * 0.65 - e.vy) * Math.min(1, dt * 2.4);
      const weaveY = Math.sin(e.phase * 1.4) * 52;
      e.x += e.vx * dt;
      e.y += (e.vy + weaveY) * dt;
      e.tilt = Math.max(-0.22, Math.min(0.22, (e.vy + weaveY) * -0.0012));
    } else if (e.type === 'spitter') {
      if (e.x > e.targetX) {
        e.x -= ENEMY_CFG.spitter.speed * speedMult * dt;
      } else {
        e.x -= 18 * speedMult * dt;
        e.y += Math.sin(e.phase * 0.5) * 44 * dt;
      }
      e.fireCd -= dt;
      if (e.fireCd <= 0 && e.x > 160 && e.x < W - 20) {
        const mouth = getSpitterMouthWorld(e);
        const a = Math.atan2(b.y - mouth.y, b.x - mouth.x);
        state.enemyBullets.push({
          type: 'spit',
          x: mouth.x,
          y: mouth.y,
          vx: Math.cos(a) * ENEMY_CFG.spitter.spitSpeed,
          vy: Math.sin(a) * ENEMY_CFG.spitter.spitSpeed,
          r: 9,
          life: 4.0
        });
        spawnRipple(mouth.x, mouth.y, 4, 24, 'rgba(34, 211, 238, 0.85)', 2.2);
        spawnSplash(mouth.x, mouth.y, 3, 72, '#a5f3fc', 2.2);
        e.spitAnimTimer = SPITTER_SPIT_ANIM_DUR;
        e.fireCd = ENEMY_CFG.spitter.fireCd;
      }
    } else if (e.type === 'torpedo') {
      if (e.warnT > 0) {
        e.warnT -= dt;
      } else {
        e.x += e.vx * dt;
        if (Math.random() < 0.92) {
          spawnRipple(e.x + 48, e.y + 6, 4, 28, 'rgba(224,247,255,0.68)', 1.9);
        }
        if (Math.random() < 0.88) {
          spawnSplash(e.x + 52 + Math.random() * 8, e.y + 5 + (Math.random() - 0.5) * 10, 2, 92, '#e0f7ff', 2.7);
        }
        if (Math.random() < 0.55) {
          spawnSplash(e.x + 64 + Math.random() * 12, e.y + 6 + (Math.random() - 0.5) * 12, 1, 48, '#bae6fd', 2.1);
        }
      }
    }

    if (e.type !== 'torpedo' || e.warnT <= 0) {
      e.y = Math.max(getEnemyMinY(e.x, e.type), Math.min(getEnemyMaxY(e.x), e.y));
    }
  }

  // Soft pairwise separation so enemies (especially spitters) never stack in one spot
  for (let i = 0; i < state.enemies.length; i++) {
    const a = state.enemies[i];
    if (a.type === 'torpedo' && a.warnT > 0) continue;
    for (let j = i + 1; j < state.enemies.length; j++) {
      const bEn = state.enemies[j];
      if (bEn.type === 'torpedo' && bEn.warnT > 0) continue;
      const bothSpitter = a.type === 'spitter' && bEn.type === 'spitter';
      const oneSpitter = a.type === 'spitter' || bEn.type === 'spitter';
      const minDist = bothSpitter
        ? Math.max(a.r + bEn.r + 34, 86)
        : oneSpitter
        ? a.r + bEn.r + 22
        : a.r + bEn.r + 14;
      let dx = bEn.x - a.x;
      let dy = bEn.y - a.y;
      let dist = Math.hypot(dx, dy);
      if (dist < minDist) {
        let nx;
        let ny;
        if (dist < 0.001) {
          nx = 0;
          ny = (i + j) % 2 === 0 ? 1 : -1;
        } else {
          nx = dx / dist;
          ny = dy / dist;
        }
        const overlapFrac = (minDist - dist) / minDist;
        const push = (bothSpitter ? 145 : 95) * overlapFrac * dt;
        const px = nx * push * 0.75;
        const py = ny * push * 1.15;
        const aOnScreen = a.x < W - 18;
        const bOnScreen = bEn.x < W - 18;
        a.x -= px;
        bEn.x += px;
        a.y -= py;
        bEn.y += py;
        if (aOnScreen) a.x = Math.min(W - 18, a.x);
        if (bOnScreen) bEn.x = Math.min(W - 18, bEn.x);
        a.y = Math.max(getEnemyMinY(a.x, a.type), Math.min(getEnemyMaxY(a.x), a.y));
        bEn.y = Math.max(getEnemyMinY(bEn.x, bEn.type), Math.min(getEnemyMaxY(bEn.x), bEn.y));
      }
    }
  }

  // Keep perches cleanly separated from teaser boss tail and river rocks
  const teaser = state.mode === 'approach' && state.approach.teaser && state.approach.teaser.active && state.approach.teaser.phase !== 'dive'
    ? state.approach.teaser
    : null;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.type !== 'perch') continue;
    let nudged = false;
    if (teaser) {
      const tx = teaser.x + 76 * teaser.scale * BOSS_SIZE_MULT;
      const ty = teaser.y;
      const minD = e.r + 58;
      const dx = e.x - tx;
      const dy = e.y - ty;
      const dist = Math.hypot(dx, dy);
      if (dist < minD) {
        const nx = dist < 0.001 ? -0.6 : dx / dist;
        const ny = dist < 0.001 ? (e.y < ty ? -0.8 : 0.8) : dy / dist;
        const push = 130 * ((minD - dist) / minD) * dt;
        e.x += nx * push * 0.85;
        e.y += ny * push * 1.15;
        nudged = true;
      }
    }
    for (let k = 0; k < state.obstacles.length; k++) {
      const o = state.obstacles[k];
      if (o.type !== 'rock') continue;
      const minD = e.r + o.r + 22;
      const dx = e.x - o.x;
      const dy = e.y - o.y;
      const dist = Math.hypot(dx, dy);
      if (dist < minD) {
        const nx = dist < 0.001 ? 0 : dx / dist;
        const ny = dist < 0.001 ? (e.y < o.y ? -1 : 1) : dy / dist;
        const push = 135 * ((minD - dist) / minD) * dt;
        e.x += nx * push * 0.65;
        e.y += ny * push * 1.25;
        nudged = true;
      }
    }
    if (nudged) {
      e.y = Math.max(getEnemyMinY(e.x, e.type), Math.min(getEnemyMaxY(e.x), e.y));
    }
  }

  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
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

    // Teaser boss during Level 1 approach
    if (!remove && state.mode === 'approach' && state.approach.teaser.active) {
      const t = state.approach.teaser;
      const tInfo = getTeaserHitInfo();
      if (hitTestCircles(bul.x, bul.y, bul.r, tInfo.circles)) {
        remove = true;
        const perAppearCap = state.boss.maxHp * LEVEL1_PACE.teaserDamageCapPerAppear;
        const totalCap = state.boss.maxHp * LEVEL1_PACE.teaserTotalDamageCap;
        const remAppear = Math.max(0, perAppearCap - t.damageTakenThisAppear);
        const remTotal = Math.max(0, totalCap - state.approach.teaserTotalDamage);
        const applied = Math.min(bul.dmg, remAppear, remTotal);
        if (applied > 0) {
          t.damageTakenThisAppear += applied;
          if (dev.enabled && t.damageTakenThisAppear > testStats.maxTeaserAppearDamage) {
            testStats.maxTeaserAppearDamage = t.damageTakenThisAppear;
          }
          state.approach.teaserTotalDamage += applied;
          state.boss.hp = Math.max(1, state.boss.maxHp - state.approach.teaserTotalDamage);
          state.score += Math.round(applied);
        } else if (!t.capReachedPopupShown) {
          t.capReachedPopupShown = true;
          spawnPopup(t.x, t.y - 68, 'ЛУСКА ТРИМАЄ!', '#7dd3fc', 15);
        }
        t.hurtFlash = applied > 0 ? 0.12 : 0.06;
        SFX.hit();
        spawnSplash(
          bul.x,
          bul.y,
          applied > 0 ? 4 : 3,
          95,
          applied > 0 ? (bul.buckshot ? '#fde047' : '#fecdd3') : '#7dd3fc',
          applied > 0 ? 2.4 : 2.1,
          10
        );
        if (!state.specialActive && !bul.buckshot) {
          if (addSpecialCharge(SPECIAL.chargePerBossHit)) {
            SFX.specialReady();
            spawnPopup(state.boat.x, state.boat.y - 62, 'СПЕЦ ГОТОВИЙ! 🔥', '#fde047', 16);
          }
        }
      }
    }

    // Boss
    const boss = state.boss;
    if (!remove && boss.active) {
      const info = getBossHitInfo();
      if (hitTestCircles(bul.x, bul.y, bul.r, info.circles)) {
        remove = true;
        const mult = info.isDeepDive ? BOSS_CFG.diveDmgMult : info.isStun ? (boss.stunDmgMult || 1.0) : 1;
        const actual = Math.max(BOSS_CFG.minHitDmg, bul.dmg * mult);
        boss.hp = Math.max(0, boss.hp - actual);
        boss.hurtFlash = info.isDeepDive ? 0.06 : 0.12;
        state.score += Math.round(actual);
        SFX.hit();
        if (info.isDeepDive) {
          spawnSplash(bul.x, bul.y, 3, 85, 'rgba(125,211,252,0.78)', 2.1, 10);
          if (boss._divePopupCd <= 0) {
            boss._divePopupCd = 0.65;
            spawnPopup(info.x, info.y - 36, 'ПІД ВОДОЮ!', '#7dd3fc', 13);
          }
        } else {
          spawnSplash(bul.x, bul.y, 4, 95, bul.buckshot ? '#fde047' : '#fecdd3', 2.4, 10);
        }

        if (!state.specialActive && !bul.buckshot && !info.isDeepDive) {
          if (addSpecialCharge(SPECIAL.chargePerBossHit)) {
            SFX.specialReady();
            spawnPopup(state.boat.x, state.boat.y - 62, 'СПЕЦ ГОТОВИЙ! 🔥', '#fde047', 16);
          }
        }

        if (bul.buckshot && !info.isDeepDive && boss.state !== 'lunge_dash' && boss.state !== 'breach_jump') {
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
          spawnPopup(boss.x, info.y - 72, 'ЛЮТЬ!', '#fb923c', 22);
        } else if (boss.phase === 2 && pct <= BOSS_CFG.phase3Threshold) {
          boss.phase = 3;
          state.hitStop = 0.1;
          state.shake = 17;
          SFX.roar();
          showBanner('ФАЗА 3: ОСТАННІЙ ШАЛЕНИЙ БІЙ!', 2.3);
          spawnPopup(boss.x, info.y - 72, 'ШАЛЕНСТВО!', '#f43f5e', 24);
        } else if (boss.hp <= 0) {
          state.score += BOSS_CFG.killScore;
          boss.active = false;
          state.enemies = [];
          state.enemyBullets = [];
          spawnSplash(boss.x, info.y + 12, 32, 260, '#e0f7ff', 4.6, 48);
          spawnSplash(boss.x, info.y + 6, 18, 195, '#fde047', 3.8, 36);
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
    e.y = Math.max(getEnemyMinY(e.x, e.type), Math.min(getEnemyMaxY(e.x), e.y + (kb.vy / len) * kb.dist));
  }

  if (
    pendingBossNudge &&
    state.boss.active &&
    state.boss.state !== 'lunge_dash' &&
    state.boss.state !== 'breach_jump' &&
    state.boss.state !== 'dive_approach'
  ) {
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
    const speedMult = state.mode === 'boss' && o.type === 'log' ? BOSS_LOG_SPEED_MULT : 1;
    o.x -= OBSTACLE_CFG.speed * speedMult * dt;
    if (o.type === 'log') o.bob += dt * 3.2;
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
    for (let k = 0; k < state.obstacles.length; k++) {
      const o = state.obstacles[k];
      if (o.type !== 'log') continue;
      const minD = p.r + o.r + 22;
      const dy = p.y - o.y;
      const dist = Math.hypot(p.x - o.x, dy);
      if (dist < minD) {
        const dirY = Math.abs(dy) < 0.5 ? (p.y < getRiverSpan(p.x).mid ? 1 : -1) : Math.sign(dy);
        p.y += dirY * 130 * ((minD - dist) / minD) * dt;
      }
    }
    p.y = Math.max(getPickupMinY(p.x), Math.min(getRiverBottomY(p.x) - (24 + TOUCH_BOTTOM_CLEARANCE), p.y));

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
// 3/4 RENDERING — LIVING WATER "SANDWICH" & ANIMATED SPRITES
// =========================================================================
// Two reusable offscreen scratch canvases (never allocated per frame!)
const scratchMain = document.createElement('canvas');
const scratchSub = document.createElement('canvas');
scratchMain.width = scratchSub.width = 512;
scratchMain.height = scratchSub.height = 512;
const scratchMainCtx = scratchMain.getContext('2d');
const scratchSubCtx = scratchSub.getContext('2d');

function ensureScratchSize(bw, bh) {
  if (bw > scratchMain.width || bh > scratchMain.height) {
    const nw = Math.max(scratchMain.width, Math.ceil(bw / 64) * 64);
    const nh = Math.max(scratchMain.height, Math.ceil(bh / 64) * 64);
    scratchMain.width = scratchSub.width = nw;
    scratchMain.height = scratchSub.height = nh;
  }
}

function drawWaterClippedSprite(
  key,
  cx,
  cy,
  drawW,
  {
    scale = 1,
    alpha = 1,
    tilt = 0,
    flipX = false,
    submerge = 0,
    refH = null,
    surfaceY = null,
    undulate = null,
    hitFlash = false,
    hitFlashMode = 'fill',
    softEdge = false,
    outlineKey = null,
    outlinePad = 0,
    tintAlpha = null,
    submergedAlpha = 0.78,
    rippleAmp = 2.2,
    rippleStep = 3,
    collar = true,
    collarWake = 1,
    collarAlpha = 1,
    collarWidthScale = 1,
    collarHalfW = null,
    collarOffsetX = 0,
    groundedRock = false
  } = {}
) {
  if (!isImgReady(key)) return null;
  const img = assets[key];
  const align = SPRITE_ALIGN[key] || { drawScale: 1, anchorX: 0.5, anchorY: 0.5 };
  const aspect = img.naturalHeight / img.naturalWidth;
  const w = drawW * scale * align.drawScale;
  const h = w * aspect;
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;

  // Offset sprite geometric center so the anchor point sits at (cx, cy)
  const drawCenterX = cx + (0.5 - align.anchorX) * w;
  const drawCenterY = cy + (0.5 - align.anchorY) * h;

  const extraPad =
    (outlineKey ? outlinePad + 14 : 0) +
    (undulate ? Math.ceil(undulate.amp * (undulate.tailBoost || 1)) * 2 + 8 : 0) +
    18;
  const rotBound = tilt ? Math.ceil(Math.hypot(w, h)) : Math.ceil(Math.max(w, h));
  const bw = Math.min(960, Math.max(Math.ceil(w) + extraPad, rotBound + extraPad));
  const bh = Math.min(720, Math.max(Math.ceil(h) + extraPad, rotBound + extraPad));
  ensureScratchSize(bw + 4, bh + 4);

  // 1. Compose sprite (optional armor outline, procedural undulation, hit flash) onto scratchMain
  const sctx = scratchMainCtx;
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = 1;
  sctx.shadowBlur = 0;
  sctx.clearRect(0, 0, scratchMain.width, scratchMain.height);
  sctx.save();
  sctx.translate(bw / 2, bh / 2);
  if (tilt) sctx.rotate(tilt);
  if (flipX) sctx.scale(-1, 1);

  if (outlineKey && silhouetteCache[outlineKey]) {
    const padRatioX = outlinePad / img.naturalWidth;
    const padRatioY = outlinePad / img.naturalHeight;
    const ow = w * (1 + padRatioX * 2);
    const oh = h * (1 + padRatioY * 2);
    sctx.shadowColor = '#22d3ee';
    sctx.shadowBlur = 9;
    sctx.drawImage(silhouetteCache[outlineKey], -ow / 2, -oh / 2, ow, oh);
    sctx.shadowBlur = 0;
  }

  if (undulate && undulate.amp > 0.05) {
    // Fish sprites face LEFT in local space (head u=0, tail tip u=1): lock head/jaw (0..0.35) completely
    const headLock = undulate.headLock !== undefined ? undulate.headLock : 0.35;
    const headSrcW = img.naturalWidth * headLock;
    const headDstW = w * headLock;
    sctx.drawImage(img, 0, 0, Math.min(img.naturalWidth, headSrcW + 0.9), img.naturalHeight, -w / 2, -h / 2, headDstW + 0.9, h);

    const tailSlices = Math.max(24, Math.min(36, undulate.slices || 28));
    const tailSrcSpan = img.naturalWidth - headSrcW;
    const tailDstSpan = w - headDstW;
    const sw = tailSrcSpan / tailSlices;
    const baseDw = tailDstSpan / tailSlices;
    const phase = undulate.phase || 0;
    const maxAmp = undulate.amp * (undulate.tailBoost || 1);
    const waveK = undulate.waveK || 3.4;
    const foreshorten = undulate.foreshorten !== undefined ? undulate.foreshorten : 0.08;
    let curDx = -w / 2 + headDstW;
    for (let i = 0; i < tailSlices; i++) {
      const t = (i + 0.5) / tailSlices;
      const env = t * t;
      const wave = Math.sin(phase - t * waveK);
      const dy = wave * maxAmp * env;
      const squeeze = 1 - foreshorten * env * (wave * wave);
      const sliceDw = baseDw * squeeze;
      const sx = headSrcW + i * sw;
      const sSliceW = Math.min(img.naturalWidth - sx, sw + 0.9);
      sctx.drawImage(img, sx, 0, sSliceW, img.naturalHeight, curDx, -h / 2 + dy, sliceDw + 1.05, h);
      curDx += sliceDw;
    }
  } else {
    sctx.drawImage(img, -w / 2, -h / 2, w, h);
  }
  sctx.restore();

  if (hitFlash && hitFlashMode !== 'rim') {
    sctx.save();
    sctx.globalCompositeOperation = 'source-atop';
    sctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    sctx.fillRect(0, 0, bw, bh);
    sctx.restore();
  } else if (hitFlash && hitFlashMode === 'rim') {
    sctx.save();
    sctx.globalCompositeOperation = 'source-atop';
    sctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    sctx.fillRect(0, 0, bw, bh);
    sctx.restore();
  }

  // 2. Dynamic waterline (living sine wave)
  const clampedSub = Math.max(0, Math.min(1, submerge));
  const waveDy = Math.sin(state.time * 4.2 + cx * 0.028) * 2.2;
  let worldWaterY;
  if (surfaceY !== null) {
    worldWaterY = surfaceY + waveDy;
  } else if (refH !== null) {
    worldWaterY = cy + (0.5 - clampedSub) * refH + waveDy;
  } else {
    worldWaterY = drawCenterY - h / 2 + h * (1 - clampedSub) + waveDy;
  }

  if (dev.enabled && dev.debugOverlay) {
    dbgWaterLines.push({ x1: drawCenterX - w * 0.45, x2: drawCenterX + w * 0.45, y: worldWaterY });
  }

  const leftX = drawCenterX - bw / 2;
  const topY = drawCenterY - bh / 2;
  const localWaterY = Math.max(0, Math.min(bh, worldWaterY - topY));

  const getClipWaveY = (px) => {
    if (softEdge) {
      return (
        worldWaterY +
        Math.sin(state.time * 5.2 + px * 0.075) * 3.0 +
        Math.sin(state.time * 3.7 - px * 0.14) * 1.4
      );
    }
    return worldWaterY + Math.sin(state.time * 4.8 + px * 0.09) * 1.9;
  };

  // 3. Lower submerged half: river teal-green tint + narrow horizontal ripple strips
  if (localWaterY < bh - 1) {
    const subCtx = scratchSubCtx;
    subCtx.setTransform(1, 0, 0, 1, 0, 0);
    subCtx.globalCompositeOperation = 'source-over';
    subCtx.globalAlpha = 1;
    subCtx.clearRect(0, 0, scratchSub.width, scratchSub.height);
    subCtx.drawImage(scratchMain, 0, 0, bw, bh, 0, 0, bw, bh);
    subCtx.save();
    subCtx.globalCompositeOperation = 'source-atop';
    const baseTint = tintAlpha !== null ? tintAlpha : 0.56 + Math.min(0.16, Math.max(0, clampedSub - 0.35) * 0.28);
    const tg = subCtx.createLinearGradient(0, Math.max(0, localWaterY - 4), 0, bh);
    if (groundedRock) {
      tg.addColorStop(0, 'rgba(8, 44, 52, 0.68)');
      tg.addColorStop(0.35, 'rgba(8, 42, 50, 0.78)');
      tg.addColorStop(1, 'rgba(6, 30, 38, 0.90)');
    } else {
      tg.addColorStop(0, `rgba(11, 78, 88, ${Math.min(0.76, baseTint).toFixed(2)})`);
      tg.addColorStop(1, `rgba(6, 52, 62, ${Math.min(0.84, baseTint + 0.12).toFixed(2)})`);
    }
    subCtx.fillStyle = tg;
    subCtx.fillRect(0, 0, bw, bh);
    subCtx.restore();

    if (groundedRock) {
      // Narrow wet-stone dark band clipped strictly inside the rock sprite's own alpha silhouette
      sctx.save();
      sctx.globalCompositeOperation = 'source-atop';
      const wetBandG = sctx.createLinearGradient(0, Math.max(0, localWaterY - 8), 0, Math.min(bh, localWaterY + 3));
      wetBandG.addColorStop(0, 'rgba(8, 44, 52, 0)');
      wetBandG.addColorStop(0.55, 'rgba(8, 44, 52, 0.54)');
      wetBandG.addColorStop(1, 'rgba(6, 32, 40, 0.66)');
      sctx.fillStyle = wetBandG;
      sctx.fillRect(0, Math.max(0, localWaterY - 8), bw, 12);
      sctx.restore();
    }

    const step = Math.max(2, Math.min(4, rippleStep));
    const subSpan = Math.max(1, bh - localWaterY);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha * submergedAlpha;
    for (let sy = Math.floor(localWaterY); sy < bh; sy += step) {
      const sh = Math.min(step, bh - sy);
      const depthFrac = (sy - localWaterY) / subSpan;
      const dx = Math.sin(state.time * 6.5 + sy * 0.22 + cx * 0.05) * rippleAmp * (0.4 + 0.6 * depthFrac);
      ctx.drawImage(scratchSub, 0, sy, bw, sh, leftX + dx, topY + sy, bw, sh);
    }
    ctx.restore();
  }

  // Upper/back arm of upstream-right horseshoe bow surge (drawn beneath dry upper rock in 3/4 view)
  if (groundedRock && collar && localWaterY > 2 && localWaterY < bh - 2) {
    const hw = collarHalfW !== null ? collarHalfW : Math.min(w * 0.44, 96);
    const rx = hw * 1.04;
    const ry = Math.max(8, hw * 0.25);
    const colX = drawCenterX + collarOffsetX - hw * 0.02;
    const wave = Math.sin(state.time * 5.2 + cx * 0.06) * 1.2;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.62 * alpha;
    ctx.strokeStyle = 'rgba(186, 246, 255, 0.85)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(colX, worldWaterY + wave * 0.35, rx, ry, 0, -Math.PI * 0.78, 0.08);
    ctx.stroke();
    ctx.globalAlpha = 0.78 * alpha;
    ctx.strokeStyle = 'rgba(245, 254, 255, 0.92)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(colX + 1.5, worldWaterY - 0.6 + wave * 0.35, rx * 0.98, ry * 0.95, 0, -Math.PI * 0.68, 0.06);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Upper above-water half: crisp untinted sprite clipped above wavy waterline
  if (localWaterY > 1) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(leftX - 8, topY - 8);
    ctx.lineTo(leftX + bw + 8, topY - 8);
    ctx.lineTo(leftX + bw + 8, worldWaterY + (softEdge ? 4 : 1));
    const segs = softEdge ? 18 : 6;
    for (let i = segs; i >= 0; i--) {
      const px = leftX + (bw * i) / segs;
      ctx.lineTo(px, getClipWaveY(px));
    }
    ctx.closePath();
    ctx.clip();
    if (hitFlash && hitFlashMode === 'rim') {
      ctx.shadowColor = 'rgba(224, 247, 255, 0.95)';
      ctx.shadowBlur = 10;
    }
    ctx.drawImage(scratchMain, 0, 0, bw, bh, leftX, topY, bw, bh);
    ctx.restore();
  }

  // 5. Living white-turquoise waterline collar, elliptical rings, and right -> left foam wake
  if (collar && localWaterY > 2 && localWaterY < bh - 2) {
    const hw = collarHalfW !== null ? collarHalfW : Math.min(w * 0.44, 96);
    const collarX = drawCenterX + collarOffsetX;
    const ringPulse = (state.time * 1.15 + (cx % 17) * 0.13) % 1;
    ctx.save();

    if (groundedRock) {
      const rx = hw * 1.04;
      const ry = Math.max(8, hw * 0.25);
      const colX = collarX - hw * 0.02;
      const wave = Math.sin(state.time * 5.2 + cx * 0.06) * 1.2;
      ctx.lineCap = 'round';
      // Narrow dark wet contact crease strictly hugging the front waterline (no floating oval shadow)
      ctx.globalAlpha = 0.50 * alpha;
      ctx.strokeStyle = 'rgba(8, 44, 52, 0.95)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(colX, worldWaterY + 1.2 + wave * 0.25, rx * 0.95, ry * 0.92, 0, -0.04, Math.PI * 0.74);
      ctx.stroke();

      // Upstream-RIGHT horseshoe foam bow surge wrapping cleanly back-left along lower flank
      ctx.globalAlpha = 0.76 * alpha;
      ctx.strokeStyle = 'rgba(186, 246, 255, 0.92)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(colX, worldWaterY + wave * 0.35, rx, ry, 0, -0.10, Math.PI * 0.76);
      ctx.stroke();

      ctx.globalAlpha = 0.92 * alpha;
      ctx.strokeStyle = 'rgba(245, 254, 255, 0.96)';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.ellipse(colX + 1.5, worldWaterY - 0.3 + wave * 0.35, rx * 0.98, ry * 0.94, 0, -0.12, Math.PI * 0.68);
      ctx.stroke();

      // Bright churning nose crest right against incoming right->left current
      ctx.globalAlpha = (0.78 + Math.sin(state.time * 7.2 + cx * 0.09) * 0.16) * alpha;
      ctx.strokeStyle = '#f8feff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(colX + 2.2, worldWaterY + wave * 0.3, rx * 1.01, ry * 0.98, 0, -0.28, 0.36);
      ctx.stroke();

      // Downstream LEFT foam filaments peeling off both horseshoe shoulders
      const tips = [
        { tx: colX - rx * 0.68, ty: worldWaterY - ry * 0.72, dy: -2.2 },
        { tx: colX - rx * 0.66, ty: worldWaterY + ry * 0.74, dy: 2.4 },
        { tx: colX - rx * 0.48, ty: worldWaterY + ry * 0.88, dy: 3.4 }
      ];
      for (let k = 0; k < tips.length; k++) {
        const tp = tips[k];
        const shift = (state.time * 58 + k * 14 + (cx % 13)) % 24;
        const len = 14 + k * 5;
        const fade = Math.max(0.12, 1 - shift / 24);
        ctx.globalAlpha = 0.42 * fade * alpha;
        ctx.strokeStyle = k === 0 ? 'rgba(224, 247, 255, 0.9)' : 'rgba(240, 253, 255, 0.9)';
        ctx.lineWidth = k === 2 ? 1.3 : 1.7;
        ctx.beginPath();
        ctx.moveTo(tp.tx - shift * 0.7, tp.ty);
        ctx.lineTo(tp.tx - shift * 0.7 - len, tp.ty + tp.dy);
        ctx.stroke();
      }

      ctx.restore();
      return { worldWaterY, w, h, drawCenterX, drawCenterY };
    }

    if (softEdge) {
      // Soft teal mist feather along the wavy chin waterline so straight horizontal cuts vanish
      const mistG = ctx.createLinearGradient(0, worldWaterY - 6, 0, worldWaterY + 14);
      mistG.addColorStop(0, 'rgba(19, 108, 120, 0)');
      mistG.addColorStop(0.5, 'rgba(26, 128, 138, 0.42)');
      mistG.addColorStop(1, 'rgba(16, 98, 110, 0)');
      ctx.fillStyle = mistG;
      ctx.beginPath();
      const mSegs = 14;
      for (let i = 0; i <= mSegs; i++) {
        const fx = collarX - hw * 1.06 + hw * 2.12 * (i / mSegs);
        const fy = getClipWaveY(fx) - 4;
        if (i === 0) ctx.moveTo(fx, fy);
        else ctx.lineTo(fx, fy);
      }
      for (let i = mSegs; i >= 0; i--) {
        const fx = collarX - hw * 1.06 + hw * 2.12 * (i / mSegs);
        ctx.lineTo(fx, getClipWaveY(fx) + 12);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Subtle expanding surface ring around intersection
    ctx.globalAlpha = (1 - ringPulse) * 0.26 * alpha * collarAlpha * Math.min(1.4, collarWake);
    ctx.strokeStyle = 'rgba(186, 246, 255, 0.9)';
    ctx.lineWidth = 1.6 * collarWidthScale;
    ctx.beginPath();
    ctx.ellipse(collarX, worldWaterY, hw * (0.86 + ringPulse * 0.36), Math.max(4, hw * 0.11 * (0.9 + ringPulse * 0.3)), 0, 0, Math.PI * 2);
    ctx.stroke();

    // Wavy foam crest directly on worldWaterY
    const rockOrganic = collarWidthScale < 1;
    ctx.globalAlpha = Math.min(0.9, 0.68 * alpha * collarAlpha * Math.min(1.3, collarWake));
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.85)';
    ctx.lineWidth = (softEdge ? 4.4 : 3.2) * collarWidthScale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const crestSegs = softEdge ? 16 : rockOrganic ? 12 : 8;
    for (let i = 0; i <= crestSegs; i++) {
      const f = i / crestSegs;
      const fx = collarX - hw + hw * 2 * f;
      const fy = softEdge
        ? getClipWaveY(fx)
        : worldWaterY +
          Math.sin(state.time * 6.2 + f * 7.5 + cx * 0.04) * 2.1 +
          (rockOrganic ? Math.sin(state.time * 4.7 - f * 12.5 + cx * 0.07) * 1.1 : 0);
      if (i === 0) ctx.moveTo(fx, fy);
      else ctx.lineTo(fx, fy);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(240, 253, 255, 0.9)';
    ctx.lineWidth = (softEdge ? 2.1 : 1.5) * collarWidthScale;
    ctx.beginPath();
    for (let i = 0; i <= crestSegs; i++) {
      const f = i / crestSegs;
      const fx = collarX - hw * 0.92 + hw * 1.84 * f;
      const fy = softEdge
        ? getClipWaveY(fx) - 0.8 + Math.sin(state.time * 7 + f * 11) * 1.1
        : worldWaterY -
          0.8 +
          Math.sin(state.time * 6.2 + f * 7.5 + cx * 0.04 + 0.5) * 1.7 +
          (rockOrganic ? Math.sin(state.time * 4.7 - f * 12.5 + cx * 0.07 + 0.4) * 0.9 : 0);
      if (i === 0) ctx.moveTo(fx, fy);
      else ctx.lineTo(fx, fy);
    }
    ctx.stroke();

    // Trailing foam wisps carried downstream (right -> left)
    if (collarWake > 0.1) {
      const streakCount = collarWake >= 1.2 ? 3 : 2;
      ctx.lineWidth = 1.8 * collarWidthScale;
      for (let k = 0; k < streakCount; k++) {
        const shift = ((state.time * 52 + k * 21) % 34) * Math.min(1.4, collarWake);
        const sx = collarX + hw * (0.45 + k * 0.16) + shift * 0.6;
        const sy = worldWaterY + (k - 0.5) * 4.5 + Math.sin(state.time * 5 + k) * 1.2;
        const len = 14 + k * 7 * Math.min(1.4, collarWake);
        ctx.strokeStyle = `rgba(224, 247, 255, ${(0.36 - k * 0.08) * collarAlpha * Math.min(1.2, collarWake)})`;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + len, sy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  return { worldWaterY, w, h, drawCenterX, drawCenterY };
}

function drawCoveWaterfallsAndShoreFoam(coveX) {
  if (coveX >= W + 40) return;
  const t = state.time;
  ctx.save();
  ctx.lineCap = 'round';

  // Left waterfall (x=334..398, y=118..172) — gentle shimmer over painted foam
  const lwX = coveX + 334;
  if (lwX < W + 40 && lwX + 90 > -40) {
    for (let i = 0; i < 6; i++) {
      const fx = lwX + 8 + i * 9.5;
      const shift = (t * 95 + i * 19) % 48;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(240,253,255,0.36)' : 'rgba(165,243,252,0.28)';
      ctx.lineWidth = i % 2 === 0 ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.moveTo(fx, 118 + shift * 0.25);
      ctx.quadraticCurveTo(fx + 6, 144, fx + 12, Math.min(173, 134 + shift * 0.88));
      ctx.stroke();
    }
    const pulse = 0.78 + Math.sin(t * 7.2) * 0.2;
    ctx.fillStyle = `rgba(224,247,255,${(0.24 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(coveX + 374, 173, 28 + Math.sin(t * 5.8) * 3, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Light mist
    ctx.fillStyle = `rgba(240,253,255,${(0.10 + Math.sin(t * 2.9) * 0.03).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(coveX + 372, 152, 32, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Right waterfall upper tier (x=728..788, y=74..106)
  const ruX = coveX + 728;
  if (ruX < W + 40 && ruX + 90 > -40) {
    for (let i = 0; i < 5; i++) {
      const fx = ruX + 8 + i * 11;
      const shift = (t * 88 + i * 13) % 30;
      ctx.strokeStyle = 'rgba(240,253,255,0.34)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(fx, 74 + shift * 0.2);
      ctx.lineTo(fx + 5, Math.min(106, 86 + shift * 0.7));
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(224,247,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(coveX + 754, 108, 26 + Math.sin(t * 6.4) * 3, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Right waterfall main tier (x=816..916, y=92..134)
  const rmX = coveX + 816;
  if (rmX < W + 40 && rmX + 120 > -40) {
    for (let i = 0; i < 8; i++) {
      const fx = rmX + 6 + i * 12;
      const shift = (t * 108 + i * 17) % 38;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(240,253,255,0.40)' : 'rgba(186,230,253,0.28)';
      ctx.lineWidth = i % 2 === 0 ? 2.8 : 1.8;
      ctx.beginPath();
      ctx.moveTo(fx, 92 + shift * 0.22);
      ctx.quadraticCurveTo(fx - 2, 114, fx + 4, Math.min(134, 108 + shift * 0.78));
      ctx.stroke();
    }
    const pulse2 = 0.8 + Math.sin(t * 6.8 + 1.2) * 0.2;
    ctx.fillStyle = `rgba(224,247,255,${(0.26 * pulse2).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(coveX + 858, 134, 46 + Math.sin(t * 5.2) * 4, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Light mist
    ctx.fillStyle = `rgba(240,253,255,${(0.12 + Math.sin(t * 2.5 + 0.8) * 0.04).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(coveX + 856, 118, 48, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gentle shoreline foam at willow roots, left mossy rock, and bank stones
  const foamSpots = [
    { x: coveX + 10, y: 301, rx: 40, ry: 6.5, phase: 0.9 },
    { x: coveX + 56, y: 301, rx: 46, ry: 7, phase: 0.4 },
    { x: coveX + 188, y: 232, rx: 52, ry: 7.5, phase: 1.7 },
    { x: coveX + 474, y: 166, rx: 28, ry: 5, phase: 2.8 },
    { x: coveX + 696, y: 102, rx: 24, ry: 4.5, phase: 4.1 }
  ];
  ctx.lineWidth = 1.8;
  for (const fs of foamSpots) {
    if (fs.x + fs.rx < -20 || fs.x - fs.rx > W + 20) continue;
    const wave = 0.5 + 0.5 * Math.sin(t * 3.1 + fs.phase);
    ctx.strokeStyle = `rgba(224,247,255,${(0.16 + wave * 0.14).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(fs.x, fs.y, fs.rx * (0.94 + wave * 0.08), fs.ry, -0.06, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  ctx.restore();
}

function getCoveWaterAtten(x, y) {
  const coveX = state.river ? state.river.coveX : 0;
  if (x < coveX) return 1.0;
  const inCove = Math.min(1, (x - coveX) / 64);
  let atten = 1 - inCove * 0.48;
  const rx = x - coveX;
  if ((rx > 610 && y < 225) || (rx > 310 && rx < 440 && y < 210)) {
    atten *= 0.55;
  }
  return atten;
}

// Clips water streaks, sheen, debris, and algae strictly to open water (never over bridge bank, bg_river boulder, or bank)
function clipToVisualWater(coveX) {
  const bridgeActive = isCoveBridgeActive();
  ctx.beginPath();
  ctx.moveTo(0, getVisualShoreContourY(0, coveX, bridgeActive));
  if (coveX > 0) {
    if (bridgeActive) {
      const bridgeLeftX = coveX - COVE_BRIDGE_ADVANCE;
      const bridgeLimit = Math.min(W, coveX);
      for (let i = 0; i < BRIDGE_SHORE_CONTOUR.length; i++) {
        const px = bridgeLeftX + BRIDGE_SHORE_CONTOUR[i][0];
        if (px > 0 && px < bridgeLimit) {
          ctx.lineTo(px, BRIDGE_SHORE_CONTOUR[i][1]);
        }
      }
    }
    if (coveX < W) {
      ctx.lineTo(coveX, getVisualShoreContourY(coveX - 0.01, coveX, bridgeActive));
      ctx.lineTo(coveX, COVE_SHORE_CONTOUR[0][1]);
    }
  }
  if (coveX < W) {
    const startX = Math.max(0, coveX);
    for (let i = 1; i < COVE_SHORE_CONTOUR.length; i++) {
      const px = coveX + COVE_SHORE_CONTOUR[i][0];
      if (px > startX && px < W) {
        ctx.lineTo(px, COVE_SHORE_CONTOUR[i][1]);
      }
    }
  }
  ctx.lineTo(W, getVisualShoreContourY(W, coveX, bridgeActive));
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.clip();
}

function drawRiverDebris() {
  const coveX = state.river ? state.river.coveX : 0;
  ctx.save();
  clipToVisualWater(coveX);
  for (const d of riverDebris) {
    const clampedX = Math.max(0, Math.min(W, d.x));
    const topY = getVisualRiverTopY(clampedX);
    const botY = getVisualRiverBottomY(clampedX);
    const y = topY + (botY - topY) * d.laneT + Math.sin(state.time * 2.5 + d.phase) * 2.2;
    ctx.save();
    ctx.translate(d.x, y);
    ctx.rotate(d.rot);
    if (d.kind === 'leaf') {
      ctx.fillStyle = 'rgba(132, 169, 76, 0.62)';
      ctx.beginPath();
      ctx.ellipse(0, 0, d.size * 1.45, d.size * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'twig') {
      ctx.strokeStyle = 'rgba(92, 64, 38, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-d.size * 2.0, 0);
      ctx.lineTo(d.size * 2.0, d.size * 0.25);
      ctx.stroke();
    } else if (d.kind === 'foam') {
      ctx.fillStyle = 'rgba(224, 247, 255, 0.34)';
      ctx.beginPath();
      ctx.arc(0, 0, d.size * 0.75, 0, Math.PI * 2);
      ctx.arc(d.size * 0.75, -0.6, d.size * 0.52, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'bubble') {
      ctx.strokeStyle = 'rgba(224, 247, 255, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, d.size * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // duckweed
      ctx.fillStyle = 'rgba(110, 158, 80, 0.5)';
      ctx.beginPath();
      ctx.arc(-1.5, 0, d.size * 0.44, 0, Math.PI * 2);
      ctx.arc(2.1, 1.2, d.size * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawCoveLeftAnchor(coveX) {
  // Permanent cove-locked shore fern + mossy rock cluster (no white lilypad; stays tucked at left cove edge at coveX=0)
  if (isImgReady('fgFernBush')) {
    const fern = assets.fgFernBush;
    const fw = 88;
    const fh = fw * (fern.naturalHeight / fern.naturalWidth);
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.drawImage(fern, coveX + 12 - fw * 0.5, 214 - fh * 0.5, fw, fh);
    ctx.restore();
  }
  if (isImgReady('obstacleRock4')) {
    const rock = assets.obstacleRock4;
    const rw = 98;
    const rh = rw * (rock.naturalHeight / rock.naturalWidth);
    ctx.save();
    ctx.globalAlpha = 0.98;
    ctx.translate(coveX + 10, 278);
    ctx.scale(-1, 1);
    ctx.drawImage(rock, -rw * 0.5, -rh * 0.5, rw, rh);
    ctx.restore();
  }
}

function drawBackground() {
  const river = state.river;
  const coveX = river ? river.coveX : 0;
  const postSettleFrac =
    state.mode === 'approach' && river && river.bridgeEntered && coveX <= 0.5
      ? Math.max(0, Math.min(1, (state.approach.progress - COVE_SETTLE_END) / 0.022))
      : 1;
  const postSettleBlending =
    coveX <= 0.5 &&
    postSettleFrac < 1 &&
    isImgReady('bgCoveTransition') &&
    Boolean(riverCache.coveLeftEdge);
  const bridgeActive =
    Boolean(river && river.bridgeEntered) &&
    isImgReady('bgCoveTransition') &&
    (coveX > 0.5 || postSettleBlending);
  const bridgeLeftX = bridgeActive ? coveX - COVE_BRIDGE_ADVANCE : W;
  const scrollClipRight = Math.min(W, bridgeActive ? bridgeLeftX + COVE_BRIDGE_LEFT_FEATHER : coveX + COVE_SEAM_W);

  if (coveX > 0.5 && scrollClipRight > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, scrollClipRight, H);
    ctx.clip();

    if (isImgReady('bgWaterScroll')) {
      const wx = -(river.waterScrollX % WATER_TILE_W);
      ctx.drawImage(assets.bgWaterScroll, wx, WATER_TOP_Y, WATER_TILE_W, WATER_DRAW_H);
      ctx.drawImage(assets.bgWaterScroll, wx + WATER_TILE_W - 1, WATER_TOP_Y, WATER_TILE_W + 2, WATER_DRAW_H);
    } else {
      const g = ctx.createLinearGradient(0, WATER_TOP_Y, 0, H);
      g.addColorStop(0, '#126474');
      g.addColorStop(1, '#083a49');
      ctx.fillStyle = g;
      ctx.fillRect(0, WATER_TOP_Y, W, WATER_DRAW_H);
    }

    const bankSrc = riverCache.bankFeathered || (isImgReady('bgBankScroll') ? assets.bgBankScroll : null);
    if (bankSrc) {
      const bx = -(river.bankScrollX % BANK_TILE_W);
      ctx.drawImage(bankSrc, bx, 0, BANK_TILE_W, BANK_DRAW_H);
      ctx.drawImage(bankSrc, bx + BANK_TILE_W - 1, 0, BANK_TILE_W + 2, BANK_DRAW_H);
    } else {
      ctx.fillStyle = '#3f5f3b';
      ctx.fillRect(0, 0, W, RIVER_SCROLL_SHORE_Y);
    }
    ctx.restore();
  }

  // Transition bridge locked to bg_river.jpg at 1.0x speed
  if (bridgeActive && bridgeLeftX < W) {
    const bImg = assets.bgCoveTransition;
    if (riverCache.coveBridgeLeftEdge) {
      const solidCut = COVE_BRIDGE_LEFT_FEATHER - 2;
      const srcCut = Math.floor(bImg.naturalWidth * (solidCut / COVE_BRIDGE_W));
      const dstX = bridgeLeftX + solidCut;
      const dstW = COVE_BRIDGE_W - solidCut;
      ctx.drawImage(bImg, srcCut, 0, bImg.naturalWidth - srcCut, bImg.naturalHeight, dstX, 0, dstW, H);
      ctx.drawImage(riverCache.coveBridgeLeftEdge, bridgeLeftX, 0, COVE_BRIDGE_LEFT_FEATHER, H);
    } else {
      ctx.drawImage(bImg, bridgeLeftX, 0, COVE_BRIDGE_W, H);
    }
  }

  if (coveX < W && isImgReady('bgRiver')) {
    if (coveX <= 0.5 && !postSettleBlending) {
      ctx.drawImage(assets.bgRiver, 0, 0, W, H);
    } else if (riverCache.coveLeftEdge) {
      const img = assets.bgRiver;
      const solidCut = COVE_SEAM_W - 2;
      const srcCut = Math.floor(img.naturalWidth * (solidCut / W));
      const dstX = coveX + solidCut;
      if (dstX < W) {
        ctx.drawImage(
          img,
          srcCut,
          0,
          img.naturalWidth - srcCut,
          img.naturalHeight,
          dstX,
          0,
          W - solidCut,
          H
        );
      }
      ctx.drawImage(riverCache.coveLeftEdge, coveX, 0, COVE_SEAM_W, H);
      if (postSettleBlending) {
        const seamSrcW = Math.ceil(img.naturalWidth * (COVE_SEAM_W / W));
        const settleAlpha = postSettleFrac * postSettleFrac * (3 - 2 * postSettleFrac);
        ctx.save();
        ctx.globalAlpha = settleAlpha;
        ctx.drawImage(img, 0, 0, seamSrcW, img.naturalHeight, 0, 0, COVE_SEAM_W, H);
        ctx.restore();
      }
    } else {
      ctx.drawImage(assets.bgRiver, coveX, 0, W, H);
    }
  } else if (coveX <= 0.5) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#126474');
    g.addColorStop(1, '#083a49');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  const showCoveAnchor =
    isImgReady('bgRiver') &&
    (state.mode !== 'approach' || (Boolean(river && river.bridgeEntered) && coveX < W + 45));
  if (showCoveAnchor) {
    drawCoveLeftAnchor(coveX);
  }

  drawCoveWaterfallsAndShoreFoam(coveX);

  // Multi-layer depth-scaled turquoise-white current streaks flowing right -> left (clipped to open water)
  ctx.save();
  clipToVisualWater(coveX);
  ctx.lineCap = 'round';
  for (const s of flowStreaks) {
    const clampedX = Math.max(0, Math.min(W, s.x));
    const topY = getVisualRiverTopY(clampedX);
    const botY = getVisualRiverBottomY(clampedX);
    const y = topY + (botY - topY) * s.laneT;
    const wave = Math.sin(state.time * 2.4 + s.phase) * (2.2 + s.laneT * 2.4);
    const widthScale = 0.72 + s.laneT * 0.85;
    const atten = getCoveWaterAtten(clampedX, y);
    if (s.tier === 0) {
      ctx.strokeStyle = `rgba(224, 247, 255, ${((0.16 + s.laneT * 0.14) * atten).toFixed(3)})`;
      ctx.lineWidth = 1.6 * widthScale;
    } else if (s.tier === 1) {
      ctx.strokeStyle = `rgba(103, 232, 249, ${((0.12 + s.laneT * 0.12) * atten).toFixed(3)})`;
      ctx.lineWidth = 2.4 * widthScale;
    } else {
      ctx.strokeStyle = `rgba(240, 253, 255, ${((0.10 + s.laneT * 0.14) * atten).toFixed(3)})`;
      ctx.lineWidth = 1.9 * widthScale;
    }
    ctx.beginPath();
    ctx.moveTo(s.x, y);
    ctx.quadraticCurveTo(s.x + s.len * 0.5, y + wave, s.x + s.len, y);
    ctx.stroke();
  }
  ctx.restore();

  drawRiverDebris();
}

// Translucent teal veil drawn OVER deeply submerged shadows so the boss reads as underwater
function drawSubsurfaceSheen() {
  const coveX = state.river ? state.river.coveX : 0;
  ctx.save();
  clipToVisualWater(coveX);
  for (let i = 0; i < 6; i++) {
    const x = ((W + 120 - ((state.time * (55 + i * 11) + i * 170) % (W + 240))) - 60);
    const clampedX = Math.max(0, Math.min(W, x));
    const topY = getVisualRiverTopY(clampedX);
    const botY = getVisualRiverBottomY(clampedX);
    const y = topY + (botY - topY) * (0.14 + (i * 0.15) % 0.72);
    ctx.fillStyle = 'rgba(16, 108, 122, 0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y, 68 + i * 8, 10 + (i % 3) * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Light translucent surface sheen & foam ribbons wrapping AROUND/OVER objects without hiding bullets
function drawForegroundWaterSheen() {
  const coveX = state.river ? state.river.coveX : 0;
  ctx.save();
  clipToVisualWater(coveX);
  ctx.lineCap = 'round';
  for (const s of foregroundSheen) {
    const clampedX = Math.max(0, Math.min(W, s.x));
    const topY = getVisualRiverTopY(clampedX);
    const botY = getVisualRiverBottomY(clampedX);
    const y = topY + (botY - topY) * s.laneT;
    const wave = Math.sin(state.time * 3.1 + s.phase) * 2.8;
    const atten = getCoveWaterAtten(clampedX, y);
    if (s.kind === 0) {
      // Sunlit surface glint
      ctx.strokeStyle = `rgba(240, 253, 255, ${(0.17 * atten).toFixed(3)})`;
      ctx.lineWidth = 1.6;
    } else if (s.kind === 1) {
      // Translucent turquoise sheen band
      ctx.strokeStyle = `rgba(103, 232, 249, ${(0.12 * atten).toFixed(3)})`;
      ctx.lineWidth = 3.2;
    } else {
      // Thin drifting foam ribbon
      ctx.strokeStyle = `rgba(207, 250, 254, ${(0.2 * atten).toFixed(3)})`;
      ctx.lineWidth = 2.0;
    }
    ctx.beginPath();
    ctx.moveTo(s.x, y);
    ctx.quadraticCurveTo(s.x + s.len * 0.5, y + wave, s.x + s.len, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawForegroundCattails() {
  if (!state.river) return;
  ctx.save();
  for (const c of state.river.cattails) {
    if (!c.active) continue;
    const kind = FG_KINDS[c.kind] ? c.kind : 'fgCattails';
    if (!isImgReady(kind)) continue;
    const cfg = FG_KINDS[kind];
    const img = assets[kind];
    const aspect = img.naturalWidth / img.naturalHeight;
    const h = Math.round(H * cfg.h) * c.scale;
    const w = h * aspect;
    const sway = Math.sin(state.time * 2.3 + c.swayPhase) * 0.032 * cfg.sway;
    let alpha = cfg.alpha;
    if (isGameplayMode() && state.boat) {
      const bx = state.boat.x;
      const by = state.boat.y;
      const dx = Math.abs(bx - c.x);
      const topEdge = c.y - h;
      const overlapX = Math.max(0, 1 - dx / (w * 0.55 + 56));
      const overlapY = by + 32 > topEdge && by - 24 < c.y ? 1 : 0;
      if (overlapX > 0 && overlapY > 0) {
        alpha = cfg.alpha - (cfg.alpha - 0.55) * Math.min(1, overlapX * 1.4);
      }
    }
    ctx.globalAlpha = alpha;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(sway);
    if (c.flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
  }
  ctx.restore();
}

// Muted underwater algae (under enemies/bullets/boat) and rare surface lily pads
function drawAmbientWater() {
  const river = state.river;
  if (!river || !river.ambient) return;
  ctx.save();
  clipToVisualWater(river.coveX);
  for (const a of river.ambient) {
    if (!isImgReady(a.type)) continue;
    if (a.x > river.coveX + 40) continue;
    const cx = Math.max(0, Math.min(W, a.x));
    const img = assets[a.type];
    const isLily = a.type === 'envLilypadSmall';
    const isAlgaeRibbon = a.type === 'envAlgaeRibbon';
    const topY = isLily ? getVisualRiverTopY(cx) : RIVER_SCROLL_SHORE_Y;
    const botY = isLily ? getVisualRiverBottomY(cx) : H - 14;
    const baseW = isAlgaeRibbon ? 210 : a.type === 'envAlgaeBush' ? 96 : 76;
    const w = baseW * a.scale;
    const h = w * (img.naturalHeight / img.naturalWidth);
    const bob = isLily ? Math.sin(state.time * 1.6 + a.phase) * 2.2 : 0;
    const y = topY + (botY - topY) * a.laneT + bob;
    const edge = Math.min(1, Math.max(0, Math.min(a.x + 120, W + 140 - a.x) / 120));
    ctx.globalAlpha = a.alpha * edge;
    ctx.save();
    ctx.translate(a.x, y);
    ctx.rotate(Math.sin(state.time * 0.9 + a.phase) * (isLily ? 0.05 : 0.09));
    if (a.flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  ctx.restore();
}

function drawTelegraphs() {
  const noTel = hasNoTelegraphs();
  const boss = state.boss;
  if (boss.active && !noTel) {
    if (boss.state === 'lunge_warn') {
      const bobY = Math.sin(state.time * 3.1) * 4;
      const lungeY = boss.y + bobY + 4;
      const snoutX = Math.max(80, boss.x - 118 * boss.scale);
      ctx.save();
      ctx.fillStyle = `rgba(244, 63, 94, ${0.16 + Math.sin(state.time * 24) * 0.09})`;
      ctx.fillRect(0, lungeY - 34, snoutX, 68);
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.88)';
      ctx.setLineDash([16, 10]);
      ctx.lineWidth = 2.6;
      ctx.strokeRect(0, lungeY - 34, snoutX, 68);
      ctx.beginPath();
      ctx.moveTo(snoutX, lungeY);
      ctx.lineTo(0, lungeY);
      ctx.strokeStyle = 'rgba(254, 205, 211, 0.92)';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fecdd3';
      ctx.font = '900 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('! ТАРАН !', Math.max(180, snoutX * 0.5), lungeY + 6);
      ctx.restore();
    } else if (boss.state === 'dive_approach' && (boss.diveSub === 'track' || boss.diveSub === 'lock')) {
      const locked = boss.diveSub === 'lock';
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

  if (!noTel) {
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
}

function drawShadow(x, y, rx, ry, alpha = 0.28) {
  ctx.save();
  ctx.fillStyle = `rgba(3, 22, 30, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawOarRipples() {
  ctx.save();
  for (const or of oarRipples) {
    if (!or.active) continue;
    const t = Math.min(1, or.life / Math.max(0.01, or.dur));
    const fade = 1 - t;
    if (fade <= 0.02) continue;
    if (or.kind === 'ring') {
      const ease = 1 - fade * fade;
      const rx = or.rx + (or.maxRx - or.rx) * ease;
      const ry = Math.max(2.5, rx * 0.38);
      ctx.globalAlpha = or.alpha * fade;
      ctx.strokeStyle = or.boost ? '#e0f7ff' : '#bae6fd';
      ctx.lineWidth = Math.max(0.8, 1.65 * (1 - t * 0.45));
      ctx.beginPath();
      ctx.ellipse(or.x, or.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Subtle inner swirl crescent
      ctx.globalAlpha = or.alpha * fade * 0.55;
      ctx.strokeStyle = '#f0fdff';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(or.x, or.y, rx * 0.62, ry * 0.62, 0, 0.25, Math.PI * 0.92);
      ctx.stroke();
    } else {
      ctx.globalAlpha = or.alpha * fade;
      ctx.fillStyle = '#f0fdff';
      ctx.beginPath();
      ctx.ellipse(or.x, or.y, or.rx * (1 - t * 0.3), or.rx * 0.62 * (1 - t * 0.3), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBoat() {
  const b = state.boat;
  if (
    b.invuln > 0 &&
    Math.floor(b.invuln * 14) % 2 === 0 &&
    b.dashTimer <= 0 &&
    b.shieldInvulnTimer <= 0 &&
    !(dev.enabled && dev.god)
  ) {
    return;
  }

  const bobY = Math.sin(state.time * 2.8) * 3.5;
  const grabbed = isBoatGrabbed();
  const grabShakeScale = grabbed ? (b.oarBonkTimer > 0 ? 4.2 : 2.2) : 0;
  const gx = grabbed ? Math.sin(state.time * 42) * grabShakeScale : 0;
  const gy = grabbed ? Math.cos(state.time * 36) * (grabShakeScale * 0.55) : 0;
  const rx = -b.recoil * 7 + gx;
  const isDashing = b.dashTimer > 0;
  const isBoosted = isDashing || b.shieldInvulnTimer > 0;

  // Reusable stern foam puffs drifting downstream
  ctx.save();
  for (const wp of boatWakePool) {
    if (!wp.active) continue;
    const k = 1 - wp.life / wp.dur;
    if (k <= 0.02) continue;
    ctx.globalAlpha = k * (wp.boost ? 0.56 : 0.34);
    ctx.fillStyle = wp.boost ? '#e0f7ff' : '#cffafe';
    ctx.beginPath();
    ctx.ellipse(wp.x, wp.y, wp.r * 1.45, wp.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // V-shaped bow wake curving back around hull + richer stern foam ribbons
  ctx.save();
  const bowX = b.x + rx + 62;
  const waterY = b.y + bobY + 28;
  ctx.strokeStyle = isBoosted ? 'rgba(224, 247, 255, 0.9)' : 'rgba(207, 250, 254, 0.68)';
  ctx.lineWidth = isBoosted ? 4.2 : 3.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bowX, waterY - 2);
  ctx.quadraticCurveTo(bowX - 38, waterY - 20, b.x - 94 - (isBoosted ? 34 : 0), waterY - 30);
  ctx.moveTo(bowX, waterY + 2);
  ctx.quadraticCurveTo(bowX - 36, waterY + 22, b.x - 92 - (isBoosted ? 34 : 0), waterY + 28);
  ctx.stroke();

  // Continuous churned stern ribbons
  const ribbonCount = isBoosted ? 4 : 2;
  ctx.lineWidth = isBoosted ? 3.2 : 2.1;
  for (let i = 0; i < ribbonCount; i++) {
    const spread = ribbonCount === 1 ? 0 : (i / (ribbonCount - 1) - 0.5) * (isBoosted ? 30 : 14);
    const sy = b.y + bobY + 20 + spread;
    const len = (isBoosted ? 56 : 30) + ((state.time * 130 + i * 19) % 24);
    ctx.strokeStyle = i % 2 === 0
      ? (isBoosted ? 'rgba(240, 253, 255, 0.85)' : 'rgba(224, 247, 255, 0.55)')
      : (isBoosted ? 'rgba(103, 232, 249, 0.78)' : 'rgba(165, 243, 252, 0.42)');
    ctx.beginPath();
    ctx.moveTo(b.x - 58, sy);
    ctx.lineTo(b.x - 58 - len, sy + Math.sin(state.time * 12 + i) * 2.5);
    ctx.stroke();
  }
  ctx.restore();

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

  const rowSeq = ['boatRowA', 'boatRowB', 'boatRowC', 'boatRowB'];
  const desiredBoatKey = grabbed
    ? b.oarBonkTimer > 0
      ? 'boatOarBonk'
      : 'boatOarUp'
    : b.shootAnimTimer > 0
    ? 'boatShoot'
    : rowSeq[Math.floor(b.rowPhase) % 4];
  const boatKey = isImgReady(desiredBoatKey) ? desiredBoatKey : 'boat';
  const boatOutlineKey =
    b.armor > 0 ? (silhouetteCache[boatKey + 'Armor'] ? boatKey + 'Armor' : 'boatArmor') : null;

  const drew = drawWaterClippedSprite(boatKey, b.x + rx, b.y + bobY + gy, BOAT_CFG.drawW, {
    tilt: b.tilt,
    submerge: 0.18,
    surfaceY: b.y + bobY + 29,
    tintAlpha: 0.56,
    submergedAlpha: 0.82,
    rippleAmp: 1.6,
    collarHalfW: 66,
    collarWake: isDashing ? 1.55 : 1.0,
    outlineKey: boatOutlineKey,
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
  if (b.muzzleTimer > 0 && !grabbed) {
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

  // Compact grab escape prompt pill above boat during boat_grab
  if (grabbed) {
    const boss = state.boss;
    const py = Math.max(getRiverTopY(b.x) + 26, b.y - 84);
    const pillW = 148;
    const pillH = 30;
    const frac = Math.max(0, Math.min(1, boss.grabTimer / getBoatGrabHoldDur()));
    const pulse = 0.82 + Math.sin(state.time * 18) * 0.18;
    ctx.save();
    ctx.translate(b.x, py);
    ctx.fillStyle = 'rgba(2, 12, 20, 0.86)';
    ctx.strokeStyle = `rgba(251, 191, 36, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🪵 ВЕСЛО! ${boss.grabTaps}/${boss.grabTapsNeeded}`, 0, -3);

    const barW = pillW - 18;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(-barW / 2, 7, barW, 4);
    ctx.fillStyle = frac < 0.35 ? '#fb7185' : '#fbbf24';
    ctx.fillRect(-barW / 2, 7, barW * frac, 4);
    ctx.restore();
  }
}

function drawBossDeepShadow() {
  const boss = state.boss;
  if (!boss.active) return;
  const key = boss.spriteKey || 'bossSwimA';
  const poseScaleMult = getBossPoseScaleMult(key);
  const undulAmp = boss.state === 'dive_approach' && boss.diveSub === 'track' ? 8 : 5;
  const drew = drawWaterClippedSprite(key, boss.x, boss.y, BOSS_CFG.drawW, {
    scale: boss.scale * 0.86 * poseScaleMult,
    alpha: 0.42,
    submerge: 1.0,
    surfaceY: boss.y - 260, // force 100% below waterline
    tintAlpha: 0.8,
    submergedAlpha: 0.86,
    rippleAmp: 3.4,
    rippleStep: 3,
    collar: false,
    hitFlash: boss.hurtFlash > 0,
    hitFlashMode: 'rim',
    undulate: { slices: 28, amp: undulAmp, phase: boss.animTime * 9.5, waveK: 3.5, foreshorten: 0.08 }
  });
  if (!drew) {
    drawShadow(boss.x, boss.y, 76 * poseScaleMult, 26 * poseScaleMult, 0.35);
  }
}

function drawBoss() {
  const boss = state.boss;
  if (!boss.active) return;
  if (boss.state === 'dive_approach' && (boss.diveSub === 'track' || boss.diveSub === 'lock')) {
    return; // rendered beneath subsurface sheen layer
  }

  const key = boss.spriteKey || 'bossSwimA';
  const poseScaleMult = getBossPoseScaleMult(key);
  const bobY =
    boss.state === 'dive_approach' || boss.state === 'breach_jump' || boss.state === 'lunge_dash'
      ? 0
      : Math.sin(state.time * 3.1) * 4;

  // Full airborne parabolic profile ONLY during breach_jump
  if (boss.state === 'breach_jump') {
    const drawY = boss.y - boss.jumpH;
    const drew = drawWaterClippedSprite(key, boss.x, drawY, BOSS_CFG.drawW, {
      scale: boss.scale * poseScaleMult,
      alpha: 1,
      tilt: boss.tilt,
      submerge: 0,
      surfaceY: boss.warnY + 14, // clips cleanly only as snout re-enters water!
      tintAlpha: 0.62,
      collar: true,
      collarWake: 1.45,
      collarHalfW: Math.round(72 * poseScaleMult),
      hitFlash: boss.hurtFlash > 0,
      hitFlashMode: 'rim'
    });
    if (!drew) {
      ctx.save();
      ctx.fillStyle = '#2e7d3b';
      ctx.beginPath();
      ctx.ellipse(boss.x, drawY, 72 * boss.scale * poseScaleMult, 42 * boss.scale * poseScaleMult, boss.tilt, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  // Visible nose-down plunge across fixed diveSurfaceY
  if (boss.state === 'dive_approach' && boss.diveSub === 'plunge') {
    drawWaterClippedSprite(key, boss.x, boss.y, BOSS_CFG.drawW, {
      scale: boss.scale * poseScaleMult,
      alpha: Math.max(0.45, 1 - boss.depth * 0.42),
      tilt: boss.tilt,
      submerge: boss.submerge,
      surfaceY: boss.diveSurfaceY + 8,
      tintAlpha: 0.68,
      submergedAlpha: 0.72,
      rippleAmp: 2.8,
      collar: true,
      collarWake: 1.4,
      collarHalfW: Math.round(66 * poseScaleMult),
      hitFlash: boss.hurtFlash > 0,
      hitFlashMode: 'rim'
    });
    return;
  }

  const isSwimPair = isBossSwimKey(key);
  const isSmug = key === 'bossSmug';
  const isStunPose = key === 'bossStun';
  const isTailSlamPose = key === 'bossTailSlam';
  const isGrabPose = key === 'bossGrabA' || key === 'bossGrabB';
  const isLatched = boss.state === 'boat_grab' && boss.grabSub === 'latch';
  const isLunge = boss.state === 'lunge_dash' || boss.state === 'lunge_warn';
  const isVolley = boss.state === 'wave_volley';
  const isIntro = boss.introTimer > 0;
  const bossUndul = isSwimPair
    ? isLunge
      ? { slices: 32, amp: 9.5, phase: boss.animTime * 15.0, waveK: 4.0, foreshorten: 0.11 }
      : isIntro
      ? { slices: 32, amp: 11.5, phase: boss.animTime * 11.5, waveK: 3.8, foreshorten: 0.10 }
      : isVolley
      ? { slices: 32, amp: 10.5, phase: boss.animTime * 10.8, waveK: 3.6, foreshorten: 0.10 }
      : { slices: 32, amp: 8.5, phase: boss.animTime * 6.8, waveK: 3.4, foreshorten: 0.08 }
    : isStunPose
    ? { slices: 24, amp: 1.8, phase: boss.animTime * 5.0, waveK: 2.8, foreshorten: 0.02 }
    : null;
  const wake = boss.state === 'lunge_dash' ? 1.65 : isIntro ? 1.55 : boss.state === 'wave_volley' ? 1.35 : isLatched ? 1.45 : 1.05;
  const poseRefH = isSwimPair || isStunPose ? 92 : isTailSlamPose || isGrabPose ? 110 : 165;
  const poseCollarW = isSwimPair || isSmug || isStunPose ? 96 : isTailSlamPose ? 92 : isGrabPose ? 88 : 68;

  const drew = drawWaterClippedSprite(key, boss.x, boss.y + bobY, BOSS_CFG.drawW, {
    scale: boss.scale * poseScaleMult,
    alpha: 1,
    tilt: boss.tilt,
    submerge: boss.submerge,
    surfaceY: isLatched ? state.boat.y + Math.sin(state.time * 2.8) * 3.5 + 29 : null,
    refH: Math.round(poseRefH * poseScaleMult),
    tintAlpha: boss.state === 'stalk' ? 0.68 : 0.6,
    submergedAlpha: 0.76,
    rippleAmp: boss.state === 'lunge_dash' ? 2.6 : 2.1,
    collar: true,
    collarWake: wake,
    collarHalfW: Math.round(poseCollarW * poseScaleMult),
    collarOffsetX: isSmug ? -6 : isGrabPose ? 16 : 0,
    softEdge: isSmug,
    hitFlash: boss.hurtFlash > 0,
    hitFlashMode: 'rim',
    undulate: bossUndul
  });
  if (!drew) {
    ctx.save();
    ctx.fillStyle = '#2e7d3b';
    ctx.beginPath();
    ctx.ellipse(boss.x, boss.y + bobY, 72 * boss.scale * poseScaleMult, 42 * boss.scale * poseScaleMult, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (boss.state === 'stun' && key !== 'bossStun') {
    ctx.save();
    ctx.translate(boss.x, boss.y - 74);
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⭐  ⭐', Math.sin(state.time * 8) * 10, 0);
    ctx.restore();
  }

  if (boss.state === 'stun' && isHardMode() && boss.stunDmgMult > 1.01) {
    const label = boss.stunDmgMult >= 1.9 ? '×2!' : `×${Number(boss.stunDmgMult.toFixed(2))}!`;
    const pulse = 1 + Math.sin(state.time * 18) * 0.08;
    ctx.save();
    ctx.translate(boss.x, boss.y - 84);
    ctx.scale(pulse, pulse);
    ctx.font = '900 20px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(2, 12, 20, 0.92)';
    ctx.strokeText(label, 0, 0);
    ctx.fillStyle = boss.stunDmgMult >= 1.9 ? '#fde047' : '#fdba74';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }
}

function drawEnemyEntity(e) {
  const bobY = Math.sin(e.phase) * (e.type === 'torpedo' ? 2.0 : 3.2);
  let key;
  let scale = 1;
  let perspScale = 1;
  let submerge = 0.5;
  let undul = null;
  let wake = 1.0;
  let recoilX = 0;
  let extraFlash = false;

  if (e.type === 'perch') {
    key = 'enemyPerch';
    const depthT = Math.max(0, Math.min(1, (e.y - 190) / 300));
    perspScale = 0.90 + depthT * 0.18;
    scale = perspScale * (e.snapTimer > 0 ? 1 + Math.sin((e.snapTimer / 0.18) * Math.PI) * 0.025 : 1);
    submerge = 0.5;
    if (e.dashT > 0) {
      undul = { slices: 24, amp: 6.4, phase: e.animTime * 18.0, waveK: 3.8, foreshorten: 0.10 };
      wake = 1.45;
    } else {
      undul = { slices: 24, amp: 4.8, phase: e.animTime * 10.5, waveK: 3.2, foreshorten: 0.09 };
      wake = 0.85;
    }
    if (e.dashWarnT > 0 && Math.floor(e.dashWarnT * 24) % 2 === 0) {
      extraFlash = true;
    }
  } else if (e.type === 'torpedo') {
    key = 'enemyTorpedo';
    submerge = 0.55;
    undul = { slices: 26, amp: 5.2, phase: e.animTime * 17.5, waveK: 4.0, foreshorten: 0.10 };
    wake = 1.55;
    if (e.warnT <= 0) {
      // Lightweight zero-allocation foam ribbon + trailing bubbles behind fast torpedo tail
      const wy = e.y + bobY + 5;
      ctx.save();
      ctx.lineCap = 'round';
      const trailG = ctx.createLinearGradient(e.x + 36, wy, e.x + 104, wy);
      trailG.addColorStop(0, 'rgba(240, 253, 255, 0.72)');
      trailG.addColorStop(0.55, 'rgba(186, 230, 253, 0.36)');
      trailG.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.strokeStyle = trailG;
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(e.x + 40, wy);
      ctx.lineTo(e.x + 98, wy + Math.sin(e.animTime * 28) * 2.2);
      ctx.stroke();
      ctx.lineWidth = 2.0;
      ctx.strokeStyle = 'rgba(224, 247, 255, 0.52)';
      ctx.beginPath();
      ctx.moveTo(e.x + 42, wy - 6);
      ctx.lineTo(e.x + 86, wy - 9);
      ctx.moveTo(e.x + 42, wy + 6);
      ctx.lineTo(e.x + 86, wy + 9);
      ctx.stroke();
      ctx.fillStyle = 'rgba(240, 253, 255, 0.75)';
      for (let k = 0; k < 3; k++) {
        const px = e.x + 54 + ((e.animTime * 140 + k * 19) % 44);
        const py = wy + Math.sin(e.animTime * 22 + k * 2.1) * (4 + k);
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1.2, 2.7 - k * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  } else if (e.type === 'pike') {
    key = 'enemyPike';
    submerge = 0.57;
    undul = { slices: 26, amp: 6.2, phase: e.animTime * 10.0, waveK: 3.5, foreshorten: 0.09 };
    wake = 1.15;
  } else {
    key = e.spitAnimTimer > 0 ? 'enemySpitterSpit' : 'enemySpitterIdle';
    if (e.spitAnimTimer > 0) {
      recoilX = Math.sin((e.spitAnimTimer / SPITTER_SPIT_ANIM_DUR) * Math.PI) * 2.8;
    }
    submerge = 0.5;
    undul = { slices: 24, amp: 3.4, phase: e.animTime * 7.4, waveK: 3.0, foreshorten: 0.06 };
    wake = 0.9;
  }

  drawWaterClippedSprite(key, e.x + recoilX, e.y + bobY, e.drawW, {
    scale,
    tilt: e.tilt || 0,
    flipX: ENEMY_CFG[e.type].flipX,
    submerge,
    refH: e.type === 'perch' ? ENEMY_REF_H.perch * perspScale : ENEMY_REF_H[e.type],
    tintAlpha: 0.62,
    submergedAlpha: 0.76,
    rippleAmp: e.type === 'torpedo' ? 2.6 : 2.0,
    collar: true,
    collarWake: wake,
    collarHalfW: e.drawW * (e.type === 'perch' ? perspScale : 1) * 0.4,
    hitFlash: e.hurt > 0 || extraFlash,
    undulate: undul
  });
}

function drawHardFinalShadow(x, y, frac = 0.5) {
  const p = Math.max(0, Math.min(1, frac));
  ctx.save();
  ctx.translate(x, y);
  const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 68 * (0.75 + p * 0.35));
  grad.addColorStop(0, `rgba(2, 18, 26, ${(0.58 + p * 0.25).toFixed(2)})`);
  grad.addColorStop(0.65, `rgba(4, 34, 44, ${(0.34 + p * 0.2).toFixed(2)})`);
  grad.addColorStop(1, 'rgba(4, 34, 44, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 74 * (0.75 + p * 0.35), 34 * (0.75 + p * 0.35), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawApproachCalmShadow(x, y) {
  const key = getBossSwimKey(state.time, 5.0);
  const drew = drawWaterClippedSprite(key, x, y, BOSS_CFG.drawW, {
    scale: 0.88 * BOSS_SIZE_MULT,
    alpha: 0.42,
    submerge: 1.0,
    surfaceY: y - 260,
    tintAlpha: 0.8,
    submergedAlpha: 0.86,
    rippleAmp: 3.2,
    rippleStep: 3,
    collar: false,
    undulate: { slices: 28, amp: 7.5, phase: state.time * 8.2, waveK: 3.4, foreshorten: 0.08 }
  });
  if (!drew) {
    drawShadow(x, y, 76 * BOSS_SIZE_MULT, 26 * BOSS_SIZE_MULT, 0.35);
  }
}

function drawTeaserBoss() {
  const t = state.approach.teaser;
  if (!t.active) return;
  const key = t.spriteKey || 'bossSmug';
  const poseScaleMult = getBossPoseScaleMult(key);

  if (t.phase === 'dive') {
    drawWaterClippedSprite(key, t.x, t.y, BOSS_CFG.drawW, {
      scale: t.scale * poseScaleMult,
      alpha: Math.max(0.35, 1 - t.depth * 0.55),
      tilt: t.tilt,
      submerge: t.submerge,
      surfaceY: t.diveSurfaceY + 8,
      tintAlpha: 0.68,
      submergedAlpha: 0.72,
      rippleAmp: 2.8,
      collar: true,
      collarWake: 1.4,
      collarHalfW: Math.round(66 * poseScaleMult),
      hitFlash: t.hurtFlash > 0,
      hitFlashMode: 'rim'
    });
    return;
  }

  const isSwimPair = isBossSwimKey(key);
  const isSmug = key === 'bossSmug';
  const isTailSlamPose = key === 'bossTailSlam';
  const isWindupOrStrike = t.phase === 'windup' || t.phase === 'strike';
  const teaserUndul = isSwimPair
    ? {
        slices: 32,
        amp: isWindupOrStrike ? 11.5 : 8.5,
        phase: t.animTime * (isWindupOrStrike ? 13.0 : 7.5),
        waveK: isWindupOrStrike ? 3.8 : 3.4,
        foreshorten: isWindupOrStrike ? 0.11 : 0.08
      }
    : null;

  const bobY = Math.sin(state.time * 3.4) * 3.5;
  const drew = drawWaterClippedSprite(key, t.x, t.y + bobY, BOSS_CFG.drawW, {
    scale: t.scale * poseScaleMult,
    alpha: 1,
    tilt: t.tilt,
    submerge: t.submerge,
    refH: Math.round((isSwimPair ? 92 : isTailSlamPose ? 110 : 165) * poseScaleMult),
    tintAlpha: 0.62,
    submergedAlpha: 0.76,
    rippleAmp: isWindupOrStrike ? 2.6 : 2.1,
    collar: true,
    collarWake: isWindupOrStrike ? 1.55 : 1.15,
    collarHalfW: Math.round((isSwimPair || isSmug ? 96 : isTailSlamPose ? 92 : 70) * poseScaleMult),
    collarOffsetX: isSmug ? -6 : 0,
    softEdge: isSmug,
    hitFlash: t.hurtFlash > 0,
    hitFlashMode: 'rim',
    undulate: teaserUndul
  });
  if (!drew) {
    ctx.save();
    ctx.fillStyle = '#2e7d3b';
    ctx.beginPath();
    ctx.ellipse(t.x, t.y + bobY, 72 * t.scale * poseScaleMult, 42 * t.scale * poseScaleMult, t.tilt, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawWhirlpools() {
  for (const wp of state.whirlpools) {
    const isTelegraph = !wp.active && wp.age < wp.telegraphDur;
    const activeAge = Math.max(0, wp.age - wp.telegraphDur);
    const fadeOut = activeAge > wp.activeDur ? Math.max(0, 1 - (activeAge - wp.activeDur) / wp.fadeDur) : 1;
    const fadeIn = Math.min(1, 0.65 + (wp.age / 0.14) * 0.35);
    const baseAlpha = fadeIn * fadeOut * (isTelegraph ? 0.66 : 0.94);
    if (baseAlpha <= 0.02) continue;

    ctx.save();
    ctx.translate(wp.x, wp.y);
    ctx.globalAlpha = baseAlpha;

    // 3/4 elliptical outer basin gradient
    const ry = wp.ry;
    const rx = wp.rx;
    ctx.save();
    ctx.scale(rx / ry, 1);
    const grad = ctx.createRadialGradient(0, 0, wp.eyeRy * 0.35, 0, 0, ry);
    if (isTelegraph) {
      grad.addColorStop(0, 'rgba(2, 24, 38, 0.52)');
      grad.addColorStop(0.55, 'rgba(14, 116, 144, 0.24)');
      grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    } else {
      grad.addColorStop(0, 'rgba(2, 14, 24, 0.95)');
      grad.addColorStop(0.28, 'rgba(6, 78, 95, 0.78)');
      grad.addColorStop(0.7, 'rgba(56, 189, 248, 0.28)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, ry, 0, Math.PI * 2);
    ctx.fill();

    // Dark vortex core beneath the painted spiral for depth
    ctx.fillStyle = isTelegraph ? 'rgba(2, 18, 30, 0.45)' : 'rgba(2, 12, 20, 0.94)';
    ctx.beginPath();
    ctx.arc(0, 0, wp.eyeRy * (isTelegraph ? 0.78 : 1.15), 0, Math.PI * 2);
    ctx.fill();

    // Painted spiral sprite in both telegraph and active (no double alpha attenuation)
    const spiralReady = isImgReady('fxWhirlpoolSpiral');
    if (spiralReady) {
      const d = ry * (isTelegraph ? 2.12 : 2.16);
      ctx.save();
      ctx.globalAlpha = baseAlpha;
      ctx.rotate(wp.rot);
      ctx.drawImage(assets.fxWhirlpoolSpiral, -d / 2, -d / 2, d, d);
      ctx.restore();
    }

    // Procedural foam arms strictly as fallback if sprite is not loaded
    const armCount = spiralReady ? 0 : isTelegraph ? 3 : 4;
    ctx.lineCap = 'round';
    for (let arm = 0; arm < armCount; arm++) {
      const baseAngle = wp.rot + (arm / armCount) * Math.PI * 2;
      ctx.strokeStyle = arm % 2 === 0 ? 'rgba(224, 247, 255, 0.85)' : 'rgba(103, 232, 249, 0.7)';
      ctx.lineWidth = isTelegraph ? 2.1 : 3.0;
      ctx.beginPath();
      const segs = 14;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const rr = wp.eyeRy * 0.7 + (ry * 0.94 - wp.eyeRy * 0.7) * t;
        const ang = baseAngle + t * 2.5;
        const px = Math.cos(ang) * rr;
        const py = Math.sin(ang) * rr;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Dark center "eye" accent when active; light outer dashed rim during telegraph
    if (!isTelegraph) {
      ctx.fillStyle = 'rgba(2, 10, 18, 0.78)';
      ctx.beginPath();
      ctx.arc(0, 0, wp.eyeRy * 0.86, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 247, 255, 0.48)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.48)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, ry * 0.93, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
    ctx.restore();
  }
}

function drawTailWaves() {
  for (const tw of state.tailWaves) {
    const isTelegraph = !tw.active && tw.age < tw.telegraphDur;
    const halfH = tw.height * 0.5;
    const halfW = tw.width * 0.5;

    ctx.save();
    ctx.translate(tw.x, tw.y);

    const waveReady = isImgReady('fxTailWave');
    const drawWaveCrests = (waveAlpha, bobAmp, freq) => {
      const img = assets.fxTailWave;
      const natAspect = img.naturalWidth / img.naturalHeight;
      const crestCount = tw.height <= 95 ? 2 : tw.height <= 125 ? 3 : 4;
      const crestH = Math.max(66, (tw.height * 1.2) / (crestCount * 0.5 + 0.5));
      const crestW = crestH * natAspect;
      const spanY = Math.max(0, tw.height - crestH * 0.68);
      const bw = Math.min(960, Math.ceil(Math.max(tw.width + 130, crestW + 130)));
      const bh = Math.min(720, Math.ceil(Math.max(tw.height + 104, crestH + 104)));
      ensureScratchSize(bw + 4, bh + 4);
      const sctx = scratchMainCtx;
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.globalCompositeOperation = 'source-over';
      sctx.globalAlpha = 1;
      sctx.shadowBlur = 0;
      sctx.clearRect(0, 0, bw + 4, bh + 4);
      sctx.save();
      try {
        sctx.translate(bw * 0.5, bh * 0.5);

        for (let i = 0; i < crestCount; i++) {
          const f = crestCount === 1 ? 0.5 : i / (crestCount - 1);
          const cy = -spanY * 0.5 + spanY * f + Math.sin(state.time * freq + i * 2.1) * bobAmp;
          const staggerX = -Math.sin(f * Math.PI) * 14 + (i % 2 === 0 ? -3 : 4);
          const pulseScale = 1 + Math.sin(state.time * 10 + i * 1.7) * 0.03;
          const dw = crestW * pulseScale;
          const dh = crestH * pulseScale;
          const rot = -0.24 + (f - 0.5) * 0.16 + Math.sin(state.time * 7 + i * 1.9) * 0.035;
          const flipY = i === crestCount - 1 || i % 2 === 1;
          sctx.save();
          sctx.translate(-halfW + crestW * 0.38 + staggerX, cy);
          sctx.rotate(rot);
          if (flipY) sctx.scale(1, -1);
          sctx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
          sctx.restore();
        }

        // Soft horizontal & vertical feather masks dissolve hard side/top edges
        sctx.globalCompositeOperation = 'destination-in';
        const hMask = sctx.createLinearGradient(-halfW - 36, 0, halfW + 52, 0);
        hMask.addColorStop(0.0, 'rgba(255,255,255,0)');
        hMask.addColorStop(0.26, 'rgba(255,255,255,0.92)');
        hMask.addColorStop(0.38, 'rgba(255,255,255,1)');
        hMask.addColorStop(0.58, 'rgba(255,255,255,0.88)');
        hMask.addColorStop(0.8, 'rgba(255,255,255,0.28)');
        hMask.addColorStop(1.0, 'rgba(255,255,255,0)');
        sctx.fillStyle = hMask;
        sctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);

        const vMask = sctx.createLinearGradient(0, -halfH - 28, 0, halfH + 28);
        vMask.addColorStop(0.0, 'rgba(255,255,255,0)');
        vMask.addColorStop(0.24, 'rgba(255,255,255,0.95)');
        vMask.addColorStop(0.34, 'rgba(255,255,255,1)');
        vMask.addColorStop(0.66, 'rgba(255,255,255,1)');
        vMask.addColorStop(0.76, 'rgba(255,255,255,0.95)');
        vMask.addColorStop(1.0, 'rgba(255,255,255,0)');
        sctx.fillStyle = vMask;
        sctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
      } finally {
        sctx.globalCompositeOperation = 'source-over';
        sctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = waveAlpha;
      ctx.drawImage(scratchMain, 0, 0, bw, bh, -bw * 0.5, -bh * 0.5, bw, bh);
      ctx.restore();
    };

    if (isTelegraph) {
      const pulse = 0.55 + Math.sin(state.time * 24) * 0.15;
      ctx.globalAlpha = pulse;
      ctx.fillStyle = 'rgba(125, 211, 252, 0.16)';
      ctx.strokeStyle = 'rgba(224, 247, 255, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.roundRect(-halfW * 0.7, -halfH, tw.width * 0.7, tw.height, 14);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      if (waveReady) {
        drawWaveCrests(0.63 + Math.sin(state.time * 18) * 0.05, 1.4, 7);
      }
      ctx.restore();
      continue;
    }

    const alpha = Math.min(1, tw.life / 0.35);
    ctx.globalAlpha = alpha;

    if (waveReady) {
      drawWaveCrests(alpha * 0.93, 2.4, 12);
      // Light leading foam accent moving left
      ctx.globalAlpha = alpha * 0.48;
      ctx.strokeStyle = 'rgba(240, 253, 255, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-halfW + 4, -halfH * 0.62);
      ctx.quadraticCurveTo(-halfW - 10, 0, -halfW + 4, halfH * 0.62);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    // Translucent cyan water body behind crest
    const bodyGrad = ctx.createLinearGradient(-halfW, 0, halfW + 18, 0);
    bodyGrad.addColorStop(0, 'rgba(224, 247, 255, 0.95)');
    bodyGrad.addColorStop(0.32, 'rgba(56, 189, 248, 0.78)');
    bodyGrad.addColorStop(0.75, 'rgba(14, 116, 144, 0.38)');
    bodyGrad.addColorStop(1, 'rgba(14, 116, 144, 0)');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-halfW + 10, -halfH);
    ctx.quadraticCurveTo(-halfW - 14, 0, -halfW + 10, halfH);
    ctx.lineTo(halfW + 16, halfH * 0.88);
    ctx.quadraticCurveTo(halfW + 4, 0, halfW + 16, -halfH * 0.88);
    ctx.closePath();
    ctx.fill();

    // Foamy leading wave ridge (right -> left crescent)
    ctx.strokeStyle = 'rgba(240, 253, 255, 0.95)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const segs = 12;
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const py = -halfH + tw.height * f;
      const curve = Math.sin(f * Math.PI) * -18;
      const ripple = Math.sin(state.time * 16 + f * 9) * 3;
      const px = -halfW + 14 + curve + ripple;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Secondary crest highlight
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.82)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const py = -halfH * 0.94 + tw.height * 0.94 * f;
      const curve = Math.sin(f * Math.PI) * -11;
      const px = -halfW + 28 + curve + Math.sin(state.time * 14 + f * 7 + 1) * 2.5;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.restore();
  }
}

function drawDebugOverlay() {
  const b = state.boat;
  ctx.save();
  ctx.lineWidth = 1.4;

  // River top/bottom bounds
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  for (let x = 0; x <= W; x += 24) {
    const y = getRiverTopY(x);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.beginPath();
  for (let x = 0; x <= W; x += 24) {
    const y = getRiverBottomY(x);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Recorded entity waterY lines
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
  for (const wl of dbgWaterLines) {
    ctx.beginPath();
    ctx.moveTo(wl.x1, wl.y);
    ctx.lineTo(wl.x2, wl.y);
    ctx.stroke();
  }

  // Boat hitboxes
  ctx.strokeStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(b.x, b.y, BOAT_CFG.hitRadiusEnemy, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(134, 239, 172, 0.6)';
  ctx.beginPath();
  ctx.arc(b.x, b.y, BOAT_CFG.hitRadiusObstacle, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
  ctx.beginPath();
  ctx.arc(b.x, b.y, BOAT_CFG.hitRadiusProj, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.35)';
  ctx.beginPath();
  ctx.arc(b.x, b.y, BOAT_CFG.pickupRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Obstacles
  ctx.strokeStyle = '#f59e0b';
  for (const o of state.obstacles) {
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Enemies + SPITTER_MOUTH_NORM marker
  for (const e of state.enemies) {
    ctx.strokeStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.stroke();
    if (e.type === 'spitter') {
      const m = getSpitterMouthWorld(e);
      ctx.strokeStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(m.x - 6, m.y);
      ctx.lineTo(m.x + 6, m.y);
      ctx.moveTo(m.x, m.y - 6);
      ctx.lineTo(m.x, m.y + 6);
      ctx.stroke();
    }
  }

  // Bullets
  ctx.strokeStyle = '#fde047';
  for (const bul of state.bullets) {
    ctx.beginPath();
    ctx.arc(bul.x, bul.y, bul.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#38bdf8';
  for (const eb of state.enemyBullets) {
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, eb.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Whirlpools pull zone & eye
  for (const wp of state.whirlpools) {
    ctx.strokeStyle = wp.active ? '#22d3ee' : 'rgba(186, 230, 253, 0.55)';
    ctx.beginPath();
    ctx.ellipse(wp.x, wp.y, wp.rx, wp.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#f43f5e';
    ctx.beginPath();
    ctx.ellipse(wp.x, wp.y, wp.eyeRx + 8, wp.eyeRy + 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // TailWaves rectangles
  for (const tw of state.tailWaves) {
    ctx.strokeStyle = tw.active ? '#f97316' : 'rgba(253, 186, 116, 0.6)';
    ctx.strokeRect(tw.x - tw.width * 0.5, tw.y - tw.height * 0.5, tw.width, tw.height);
  }

  // Boss or Teaser hitboxes & breach target
  if (state.mode === 'approach' && state.approach.teaser.active) {
    const t = state.approach.teaser;
    const tInfo = getTeaserHitInfo();
    ctx.strokeStyle = '#f43f5e';
    for (const c of tInfo.circles) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.7)';
    ctx.beginPath();
    ctx.arc(t.x, t.y, BOSS_CFG.bumpRadius * t.scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.boss.active) {
    const info = getBossHitInfo();
    ctx.strokeStyle = '#f43f5e';
    for (const c of info.circles) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.7)';
    ctx.beginPath();
    ctx.arc(state.boss.x, state.boss.y, BOSS_CFG.bumpRadius * state.boss.scale, 0, Math.PI * 2);
    ctx.stroke();
    if (state.boss.state === 'dive_approach' || state.boss.state === 'breach_jump') {
      ctx.strokeStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(state.boss.warnX, state.boss.warnY, BOSS_CFG.grabHitRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(state.boss.warnX - 10, state.boss.warnY);
      ctx.lineTo(state.boss.warnX + 10, state.boss.warnY);
      ctx.moveTo(state.boss.warnX, state.boss.warnY - 10);
      ctx.lineTo(state.boss.warnX, state.boss.warnY + 10);
      ctx.stroke();
    }
  }

  // Compact bottom-left diagnostic bar
  const pct = Math.round((state.mode === 'approach' ? state.approach.progress : 1) * 100);
  const bossStateStr =
    state.mode === 'approach'
      ? state.approach.teaser.active
        ? `teaser#${state.approach.teaser.which}:${state.approach.teaser.phase} dmg:${Math.round(state.approach.teaserTotalDamage)}/${Math.round(state.boss.maxHp * LEVEL1_PACE.teaserTotalDamageCap)}`
        : 'approach'
      : `${state.boss.state}${state.boss.state === 'dive_approach' ? '/' + state.boss.diveSub : ''} P${state.boss.phase}`;
  const diveStr = state.boss.state === 'dive_approach' ? ` dive:${state.boss.diveRemainingSec.toFixed(2)}s` : '';
  const targetStr =
    state.mode === 'boss' && (state.boss.state === 'dive_approach' || state.boss.state === 'breach_jump')
      ? ` target:(${Math.round(state.boss.warnX)},${Math.round(state.boss.warnY)})`
      : '';
  const boatSpd = Math.round(Math.hypot(state.boat.vx, state.boat.vy));
  const dbgJoyX = Math.abs(joystick.smoothX) < 0.005 ? 0 : joystick.smoothX;
  const dbgJoyY = Math.abs(joystick.smoothY) < 0.005 ? 0 : joystick.smoothY;
  const joyStr = ` | spd:${boatSpd}/${BOAT_BASE_SPEED} joy:(${dbgJoyX.toFixed(2)},${dbgJoyY.toFixed(2)})`;
  const diag = `DIFF:${state.difficulty} | MODE:${state.mode} ${pct}% | ${bossStateStr} | HP:${Math.round(state.boss.hp)}/${state.boss.maxHp}${diveStr}${targetStr}${joyStr}`;

  ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  const tw = Math.min(W - 16, ctx.measureText(diag).width + 14);
  ctx.fillStyle = 'rgba(2, 12, 20, 0.82)';
  ctx.fillRect(8, H - 26, tw, 20);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.strokeRect(8, H - 26, tw, 20);
  ctx.fillStyle = '#e0f2fe';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(diag, 15, H - 16);

  ctx.restore();
}

function render() {
  if (dev.enabled && dev.debugOverlay) dbgWaterLines.length = 0;

  ctx.save();
  if (state.shake > 0.2 && !isSimFrozen()) {
    ctx.translate((Math.random() - 0.5) * state.shake * 1.4, (Math.random() - 0.5) * state.shake * 1.4);
  }

  drawBackground();
  drawTelegraphs();

  // Deeply submerged diving boss silhouette UNDER the subsurface water sheen
  const boss = state.boss;
  const bossDeep =
    boss.active &&
    boss.state === 'dive_approach' &&
    (boss.diveSub === 'track' || boss.diveSub === 'lock');
  if (bossDeep) {
    if (hasNoTelegraphs()) {
      // On "Рибалка" and "Хижак", hide shadow completely until final lock window (~0.24s before breach)
      if (boss.diveSub === 'lock') {
        const lockFrac = Math.min(1, boss.stateT / Math.max(0.01, BOSS_CFG.hardAmbushLockDur));
        drawHardFinalShadow(boss.warnX, boss.warnY + 12, lockFrac);
      }
    } else {
      drawBossDeepShadow();
    }
  } else if (state.mode === 'approach' && state.approach.progress >= LEVEL1_PACE.onslaughtEnd) {
    const remainingSec = Math.max(0, LEVEL1_PACE.approachDuration - state.approach.elapsed);
    if (hasNoTelegraphs()) {
      if (remainingSec <= LEVEL1_PACE.calmShadow.hardFinalShadowSec) {
        const frac = 1 - remainingSec / Math.max(0.01, LEVEL1_PACE.calmShadow.hardFinalShadowSec);
        drawHardFinalShadow(BOSS_CFG.homeX, BOSS_CFG.homeY + 12, frac);
      }
    } else {
      drawApproachCalmShadow(state.approach.calmShadowX, state.approach.calmShadowY);
    }
  }
  drawAmbientWater();
  drawSubsurfaceSheen();
  drawWhirlpools();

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

  drawOarRipples();

  // Soft water-surface contact shadows (aerial boss keeps shadow pinned on surface)
  for (const o of state.obstacles) {
    if (o.type === 'rock') {
      const hw = o.drawW * (o.collarHalfWScale || 0.42);
      const wy = o.y + 5;
      ctx.save();
      // 1) Downstream (LEFT) darkened leeward water slipstream matching right->left river flow
      const leeG = ctx.createLinearGradient(o.x - o.r * 0.1, wy, o.x - o.r * 2.9, wy);
      leeG.addColorStop(0, 'rgba(7, 46, 56, 0.34)');
      leeG.addColorStop(0.55, 'rgba(7, 46, 56, 0.16)');
      leeG.addColorStop(1, 'rgba(7, 46, 56, 0)');
      ctx.fillStyle = leeG;
      ctx.beginPath();
      ctx.moveTo(o.x - o.r * 0.08, wy - 9);
      ctx.lineTo(o.x - o.r * 2.9, wy - 20);
      ctx.lineTo(o.x - o.r * 2.9, wy + 21);
      ctx.lineTo(o.x - o.r * 0.08, wy + 10);
      ctx.closePath();
      ctx.fill();

      // 2) Diverging V-shaped downstream (LEFT) wake/ripple arms with gentle shimmer
      ctx.lineCap = 'round';
      const shim = Math.sin(state.time * 4.4 + o.y * 0.08) * 1.4;
      const vTopG = ctx.createLinearGradient(o.x + hw * 0.18, wy - 7, o.x - hw * 2.35, wy - 19);
      vTopG.addColorStop(0, 'rgba(224, 247, 255, 0.48)');
      vTopG.addColorStop(0.55, 'rgba(186, 230, 253, 0.24)');
      vTopG.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.strokeStyle = vTopG;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(o.x + hw * 0.18, wy - 7);
      ctx.quadraticCurveTo(o.x - hw * 1.05, wy - 13 + shim * 0.5, o.x - hw * 2.35, wy - 19 + shim);
      ctx.stroke();

      const vBotG = ctx.createLinearGradient(o.x + hw * 0.18, wy + 8, o.x - hw * 2.35, wy + 20);
      vBotG.addColorStop(0, 'rgba(224, 247, 255, 0.52)');
      vBotG.addColorStop(0.55, 'rgba(186, 230, 253, 0.26)');
      vBotG.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.strokeStyle = vBotG;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(o.x + hw * 0.18, wy + 8);
      ctx.quadraticCurveTo(o.x - hw * 1.05, wy + 14 - shim * 0.5, o.x - hw * 2.35, wy + 20 - shim);
      ctx.stroke();

      // 3) Subtle drifting leeward eddy arcs inside the calm wake
      for (let k = 0; k < 2; k++) {
        const phase = (state.time * 42 + k * 20 + (o.x % 11)) % 36;
        const fade = Math.max(0.08, 1 - phase / 36);
        const ex = o.x - hw * 0.85 - phase * 0.95;
        const ey = wy + (k === 0 ? -3 : 4) + Math.sin(state.time * 5 + k * 2) * 1.5;
        ctx.strokeStyle = `rgba(224, 247, 255, ${(0.24 * fade).toFixed(2)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 6 + phase * 0.14, 2.2 + phase * 0.04, 0, k === 0 ? 0.3 : Math.PI + 0.3, k === 0 ? Math.PI - 0.3 : Math.PI * 2 - 0.3);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  for (const p of state.pickups) drawShadow(p.x, p.y + 16, 21, 8, 0.2);
  for (const e of state.enemies) if (e.type !== 'torpedo' || e.warnT <= 0) drawShadow(e.x, e.y + 16, e.r * 1.3, 8, 0.2);
  drawShadow(state.boat.x, state.boat.y + 30, 62, 16, 0.28);
  if (state.mode === 'approach' && state.approach.teaser.active) {
    const t = state.approach.teaser;
    drawShadow(t.x, (t.phase === 'dive' ? t.diveSurfaceY : t.y) + 24, 72 * t.scale, 16 * t.scale, 0.24);
  }
  if (boss.active && !bossDeep) {
    if (boss.state === 'breach_jump') {
      const shrink = 1 - Math.min(0.45, boss.jumpH / 260);
      drawShadow(boss.x, boss.warnY + 18, 76 * shrink, 20 * shrink, 0.34 * shrink);
    } else {
      drawShadow(boss.x, boss.y + 14, 68 * boss.scale, 13 * boss.scale, 0.18);
    }
  }

  // Depth-sorted 3/4 render queue (true waterline Y + stable type tie-breaker)
  const drawList = [];
  for (const o of state.obstacles) {
    drawList.push({
      y: o.y + (o.type === 'log' ? 6 : 10),
      order: 0,
      fn: () => {
        const isLog = o.type === 'log';
        const oy = isLog ? o.y + Math.sin(o.bob) * 2.5 : o.y;
        const key = isLog ? 'obstacleLog' : resolveRockSpriteKey(o.spriteKey);
        const drew = drawWaterClippedSprite(key, o.x, oy, o.drawW, {
          submerge: typeof o.submerge === 'number' ? o.submerge : (isLog ? 0.38 : 0.42),
          tintAlpha: 0.6,
          submergedAlpha: 0.78,
          rippleAmp: isLog ? 1.8 : 1.1,
          collar: true,
          collarWake: isLog ? 1.05 : 0.72,
          collarAlpha: isLog ? 1.0 : 0.56,
          collarWidthScale: isLog ? 1.0 : 0.65,
          collarHalfW: o.drawW * (o.collarHalfWScale || 0.42),
          groundedRock: !isLog
        });
        if (!drew) {
          ctx.save();
          ctx.translate(o.x, oy);
          if (isLog) {
            ctx.fillStyle = '#784824';
            ctx.strokeStyle = '#3b210e';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-o.drawW * 0.46, -12, o.drawW * 0.92, 24, 11);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillStyle = '#6f746f';
            ctx.strokeStyle = '#2d332d';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-o.r * 1.35, o.r * 0.55);
            ctx.lineTo(-o.r * 1.05, -o.r * 0.45);
            ctx.lineTo(-o.r * 0.25, -o.r * 0.92);
            ctx.lineTo(o.r * 0.75, -o.r * 0.65);
            ctx.lineTo(o.r * 1.32, o.r * 0.35);
            ctx.lineTo(o.r * 0.85, o.r * 0.72);
            ctx.lineTo(-o.r * 0.95, o.r * 0.75);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = 'rgba(116, 152, 72, 0.72)';
            ctx.beginPath();
            ctx.ellipse(-o.r * 0.1, -o.r * 0.48, o.r * 0.68, o.r * 0.26, -0.1, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
    });
  }
  for (const p of state.pickups) {
    drawList.push({
      y: p.y + 10,
      order: 1,
      fn: () => {
        const isHeal = p.type === 'heal';
        const key = isHeal ? 'pickupHeal' : 'pickupSpecial';
        const by = p.y + Math.sin(p.bob) * 4;
        // Soft pulsing beacon glow so pickups stay clearly readable above river shimmer
        ctx.save();
        const glowPulse = 0.26 + Math.sin(state.time * 5.2 + p.bob) * 0.1;
        ctx.fillStyle = isHeal ? `rgba(134, 239, 172, ${glowPulse.toFixed(2)})` : `rgba(253, 224, 71, ${glowPulse.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, by - 4, 26 + Math.sin(state.time * 5.2) * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        drawWaterClippedSprite(key, p.x, by, p.drawW, {
          submerge: 0.25,
          tintAlpha: 0.56,
          submergedAlpha: 0.82,
          rippleAmp: 1.5,
          collar: true,
          collarWake: 0.75,
          collarHalfW: 22
        });
      }
    });
  }
  for (const e of state.enemies) {
    if (e.type === 'torpedo' && e.warnT > 0) continue;
    drawList.push({
      y: e.y + 6,
      order: 2,
      fn: () => drawEnemyEntity(e)
    });
  }
  drawList.push({ y: state.boat.y + 24, order: 3, fn: drawBoat });
  if (state.mode === 'approach' && state.approach.teaser.active) {
    const t = state.approach.teaser;
    drawList.push({
      y: (t.phase === 'dive' ? t.diveSurfaceY : t.y) + 12,
      order: 4,
      fn: drawTeaserBoss
    });
  }
  if (boss.active && !bossDeep) {
    drawList.push({
      y:
        boss.state === 'breach_jump'
          ? H + 200
          : boss.state === 'boat_grab' && boss.grabSub === 'latch'
          ? state.boat.y + 22
          : boss.state === 'dive_approach' && boss.diveSub === 'plunge'
          ? boss.diveSurfaceY + 12
          : boss.y + 10,
      order: 4,
      fn: drawBoss
    });
  }
  drawList.sort((a, b) => a.y - b.y || a.order - b.order);
  for (const item of drawList) item.fn();

  // Procedural tail waves, foreground water sheen, and foreground cattails
  drawTailWaves();
  drawForegroundWaterSheen();
  drawForegroundCattails();

  // Enemy projectiles (dark contrast halo/rim + short motion tail for readability)
  for (const eb of state.enemyBullets) {
    const angle = Math.atan2(eb.vy, eb.vx);
    ctx.save();
    ctx.translate(eb.x, eb.y);
    ctx.rotate(angle);

    // Tapered motion trail + two micro-droplets behind projectile
    const tailLen = eb.type === 'wave' ? 24 : 22;
    const tailHalf = eb.type === 'wave' ? 6.5 : Math.max(4, eb.r * 0.62);
    const tailGrad = ctx.createLinearGradient(-tailLen, 0, -2, 0);
    tailGrad.addColorStop(0, 'rgba(8, 47, 73, 0)');
    tailGrad.addColorStop(0.55, 'rgba(8, 47, 73, 0.55)');
    tailGrad.addColorStop(1, 'rgba(34, 211, 238, 0.68)');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(-2, -tailHalf);
    ctx.lineTo(-tailLen, 0);
    ctx.lineTo(-2, tailHalf);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(8, 47, 73, 0.68)';
    ctx.beginPath();
    ctx.arc(-tailLen * 0.72, -tailHalf * 0.55, 2.2, 0, Math.PI * 2);
    ctx.arc(-tailLen * 0.92, tailHalf * 0.48, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(165, 243, 252, 0.85)';
    ctx.beginPath();
    ctx.arc(-tailLen * 0.72, -tailHalf * 0.55, 1.1, 0, Math.PI * 2);
    ctx.arc(-tailLen * 0.92, tailHalf * 0.48, 0.85, 0, Math.PI * 2);
    ctx.fill();

    if (eb.type === 'wave') {
      ctx.beginPath();
      ctx.arc(-6, 0, 15, -0.95, 0.95);
      ctx.quadraticCurveTo(0, 0, -6 + Math.cos(-0.95) * 15, Math.sin(-0.95) * 15);
      ctx.strokeStyle = 'rgba(4, 22, 38, 0.74)';
      ctx.lineWidth = 5.5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.fillStyle = 'rgba(224, 247, 255, 0.92)';
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 2.6;
      ctx.fill();
      ctx.stroke();
    } else {
      // Spitter turquoise orb with dark contrast halo and crisp border
      ctx.fillStyle = 'rgba(4, 20, 38, 0.80)';
      ctx.beginPath();
      ctx.arc(0, 0, eb.r + 3, 0, Math.PI * 2);
      ctx.fill();

      const grad = ctx.createRadialGradient(-2, -2, 1, 0, 0, eb.r);
      grad.addColorStop(0, '#ecfeff');
      grad.addColorStop(0.55, '#22d3ee');
      grad.addColorStop(1, '#0891b2');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, eb.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-eb.r * 0.3, -eb.r * 0.3, Math.max(1.5, eb.r * 0.24), 0, Math.PI * 2);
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
    const rr = p.r * (0.4 + k * 0.6);
    ctx.save();
    ctx.fillStyle = p.color;
    if (p.isDroplet) {
      ctx.globalAlpha = Math.max(0, k) * 0.82;
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.beginPath();
      ctx.ellipse(0, 0, rr * 1.35, rr * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = Math.max(0, k);
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Desktop crosshair
  if (!state.isTouch && pointer.active && isGameplayMode()) {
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
    if (pop.text.includes('СПЕЦ ГОТОВИЙ')) {
      const tw = ctx.measureText(pop.text).width;
      const padX = 10;
      const boxH = pop.size + 10;
      const boxY = pop.y - pop.size - 2;
      ctx.fillStyle = 'rgba(2, 12, 20, 0.78)';
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pop.x - tw * 0.5 - padX, boxY, tw + padX * 2, boxH, 999);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 4.5;
    } else {
      ctx.lineWidth = 4;
    }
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

  if (dev.enabled && dev.debugOverlay) {
    drawDebugOverlay();
  }

  ctx.restore();
}

// =========================================================================
// MAIN LOOP
// =========================================================================
let lastTs = performance.now();

function stepSimulation(dt) {
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    return;
  }

  state.time += dt;
  updateWaterFlow(dt);

  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) hideBanner();
  }

  if (state.mode === 'title') {
    state.boat.x = BOAT_CFG.startX + Math.sin(state.time * 0.9) * 18;
    state.boat.y = BOAT_CFG.startY + Math.sin(state.time * 1.4) * 14;
    const prevTitleStep = Math.floor(state.boat.rowPhase) % 4;
    state.boat.rowPhase = (state.boat.rowPhase + dt * 2.6) % 4;
    const nextTitleStep = Math.floor(state.boat.rowPhase) % 4;
    if (nextTitleStep !== prevTitleStep && (nextTitleStep === 1 || nextTitleStep === 3)) {
      emitOarStrokeRipples(state.boat, 0.1, false, nextTitleStep === 3);
    }
    state.boss.animTime += dt;
    state.boss.x = BOSS_CFG.homeX + Math.sin(state.time * 1.0) * 32;
    state.boss.y = BOSS_CFG.homeY + Math.sin(state.time * 1.5) * 26;
    const cycle = state.time % 5.5;
    if (cycle > 3.6) {
      state.boss.state = 'surface_taunt';
      state.boss.spriteKey = 'bossSmug';
      state.boss.submerge += (0.45 - state.boss.submerge) * Math.min(1, dt * 4);
    } else {
      state.boss.state = 'stalk';
      state.boss.spriteKey = getBossSwimKey(state.boss.animTime, 4.8);
      state.boss.submerge += (0.72 - state.boss.submerge) * Math.min(1, dt * 4);
    }
    state.boss.tilt = Math.sin(state.time * 1.8) * 0.03;
  } else if (state.mode === 'approach') {
    updateBoat(dt);
    updateWhirlpools(dt);
    updateTailWaves(dt);
    updateApproach(dt);
    updateTeaser(dt);
    if (!updateBullets(dt)) {
      updateEnemyBullets(dt);
      updateEnemies(dt);
      updateObstacles(dt);
      updatePickups(dt);
      updateHUD();
    }
  } else if (state.mode === 'boss') {
    updateBoat(dt);
    updateWhirlpools(dt);
    updateTailWaves(dt);
    updateBoss(dt);
    if (!updateBullets(dt)) {
      updateEnemyBullets(dt);
      updateEnemies(dt);
      updateObstacles(dt);
      updatePickups(dt);

      const diff = getDifficultyConfig();
      state.enemySpawnTimer -= dt;
      if (state.enemySpawnTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.34) spawnEnemy('perch');
        else if (roll < 0.62) spawnEnemy('pike');
        else if (roll < 0.84) spawnEnemy('spitter');
        else spawnEnemy('torpedo');
        state.enemySpawnTimer = (2.6 - (state.boss.phase - 1) * 0.3 + Math.random() * 1.1) / diff.spawnRateMult;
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

function loop(ts) {
  const dt = Math.min(Math.max(0, (ts - lastTs) / 1000), MAX_DT);
  lastTs = ts;

  if (!state.paused) {
    if (dev.enabled && dev.frozen) {
      if (dev.stepQueue > 0) {
        dev.stepQueue -= 1;
        if (isGameplayMode()) captureRewindSnapshot();
        stepSimulation(1 / 60);
        updateHUD();
        syncDevUI();
      }
    } else {
      if (dev.enabled && isGameplayMode()) {
        captureRewindSnapshot();
      }
      stepSimulation(dt);
    }
  }

  render();
  requestAnimationFrame(loop);
}

// =========================================================================
// PAUSE & INPUT HANDLERS
// =========================================================================
function setPaused(paused) {
  if (!isGameplayMode()) return;
  if (state.paused === paused) return;
  state.paused = paused;
  pauseOverlay.classList.toggle('hidden', !state.paused);
  if (state.paused) {
    stopDevBackHold();
    resetInput();
    btnFire.classList.remove('is-pressed');
    btnDash.classList.remove('is-pressed');
    btnSpecial.classList.remove('is-pressed');
    SFX.suspend();
  } else {
    lastTs = performance.now();
    SFX.resume();
  }
  updateFireVisibility();
}

function handleAutoPause() {
  stopDevBackHold();
  if (dev.enabled && dev.frozen) {
    resetInput();
    btnFire.classList.remove('is-pressed');
    btnDash.classList.remove('is-pressed');
    btnSpecial.classList.remove('is-pressed');
    return;
  }
  if (isGameplayMode() && !state.paused) {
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

function isSimFrozen() {
  return dev.enabled && dev.frozen;
}

function setJoystickFloatingAnchor(clientX, clientY) {
  const zoneRect = joystickZone.getBoundingClientRect();
  if (!zoneRect.width || !zoneRect.height) return;
  const baseW = joystickBase.offsetWidth || 84;
  const half = baseW * 0.5;
  const pad = 4;
  const minLx = half + pad;
  const maxLx = Math.max(minLx, zoneRect.width - half - pad);
  const minLy = half + pad;
  const maxLy = Math.max(minLy, zoneRect.height - half - pad);
  const lx = Math.max(minLx, Math.min(maxLx, clientX - zoneRect.left));
  const ly = Math.max(minLy, Math.min(maxLy, clientY - zoneRect.top));

  joystickBase.style.left = `${(lx - half).toFixed(1)}px`;
  joystickBase.style.top = `${(ly - half).toFixed(1)}px`;
  joystickBase.style.bottom = 'auto';

  joystick.anchorClientX = zoneRect.left + lx;
  joystick.anchorClientY = zoneRect.top + ly;
  joystick.maxR = Math.max(20, baseW * 0.42);
}

function updateJoystickFromClient(clientX, clientY) {
  let cx = joystick.anchorClientX;
  let cy = joystick.anchorClientY;
  let maxR = joystick.maxR;
  if (cx === 0 && cy === 0) {
    const rect = joystickBase.getBoundingClientRect();
    cx = rect.left + rect.width * 0.5;
    cy = rect.top + rect.height * 0.5;
    maxR = Math.max(20, rect.width * 0.42);
  }
  const dx = clientX - cx;
  const dy = clientY - cy;
  const dist = Math.hypot(dx, dy);

  const clamped = Math.min(dist, maxR);
  const visX = dist > 0.001 ? (dx / dist) * clamped : 0;
  const visY = dist > 0.001 ? (dy / dist) * clamped : 0;
  joystickStick.style.transform = `translate3d(${visX.toFixed(1)}px, ${visY.toFixed(1)}px, 0)`;

  const rawNorm = dist / maxR;
  if (rawNorm <= joystick.deadzone || dist <= 0.001) {
    joystick.moveX = 0;
    joystick.moveY = 0;
  } else {
    const norm = Math.min(1, (rawNorm - joystick.deadzone) / (joystick.fullRadius - joystick.deadzone));
    const mag = Math.min(1, Math.pow(norm, joystick.curveExp));
    joystick.moveX = (dx / dist) * mag;
    joystick.moveY = (dy / dist) * mag;
  }
}

joystickZone.addEventListener('pointerdown', (e) => {
  if (isSimFrozen() || state.paused || !isGameplayMode()) return;
  if (e.pointerId === pointer.firePointerId || e.pointerId === pointer.dashPointerId) return;
  if (pointer.boatPointerId !== null && pointer.boatPointerId !== e.pointerId) return;
  e.preventDefault();
  e.stopPropagation();
  SFX.init();
  try {
    joystickZone.setPointerCapture(e.pointerId);
  } catch {
    // ignore pointer capture failures on synthetic/unsupported events
  }
  state.isTouch = true;
  updateFireVisibility();
  pointer.boatPointerId = e.pointerId;
  joystick.active = true;
  joystickBase.classList.add('is-active');
  setJoystickFloatingAnchor(e.clientX, e.clientY);
  updateJoystickFromClient(e.clientX, e.clientY);
});

joystickZone.addEventListener('pointermove', (e) => {
  if (joystick.active && e.pointerId === pointer.boatPointerId) {
    updateJoystickFromClient(e.clientX, e.clientY);
  }
});

joystickZone.addEventListener('lostpointercapture', releasePointer);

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
  if (isSimFrozen()) return;
  if (e.pointerType === 'touch') {
    state.isTouch = true;
    updateFireVisibility();
    return;
  }
  const pos = toGameCoords(e.clientX, e.clientY);
  if (e.button !== 0) return;
  state.isTouch = false;
  updateFireVisibility();
  pointer.x = pos.x;
  pointer.y = pos.y;
  pointer.down = true;
  pointer.downId = e.pointerId;
  pointer.active = true;
  if (!state.paused && isGameplayMode()) {
    const m = getMuzzleWorld();
    state.boat.aimAngle = Math.max(-0.95, Math.min(0.95, Math.atan2(pos.y - m.y, pos.x - m.x)));
    requestFireShot(state.boat.aimAngle);
  }
});

window.addEventListener('pointermove', (e) => {
  if (joystick.active && e.pointerId === pointer.boatPointerId) {
    updateJoystickFromClient(e.clientX, e.clientY);
    return;
  }
  if (e.pointerType !== 'touch') {
    const pos = toGameCoords(e.clientX, e.clientY);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.active = true;
    pointer.moved = true;
  }
});

function releasePointer(e) {
  if (e.pointerId === pointer.boatPointerId) {
    resetJoystick(false);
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
  if (dev.enabled && dev.frozen && !state.paused) {
    if (e.code === 'ArrowLeft' || e.code === 'BracketLeft') {
      e.preventDefault();
      stepRewindBack();
      return;
    }
    if (e.code === 'ArrowRight' || e.code === 'BracketRight') {
      e.preventDefault();
      dev.stepQueue += 1;
      return;
    }
  }
  if (!state.paused && isGameplayMode() && !isSimFrozen()) {
    if (isBoatGrabbed()) {
      if (!e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF')) {
        performOarBonk();
      }
    } else if (!e.repeat) {
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') triggerDash();
      if (e.code === 'KeyR') startReload();
      if (e.code === 'KeyE') activateSpecial();
    }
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
  if (isSimFrozen()) return;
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
  if (isSimFrozen()) return;
  if (e.pointerId === pointer.boatPointerId || e.pointerId === pointer.firePointerId) return;
  pointer.dashPointerId = e.pointerId;
  btnDash.classList.add('is-pressed');
  if (!state.paused && isGameplayMode()) triggerDash();
});
btnDash.addEventListener('lostpointercapture', releasePointer);

btnSpecial.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  SFX.init();
  if (isSimFrozen()) return;
  if (e.pointerId === pointer.boatPointerId) return;
  if (!btnSpecial.disabled && !state.paused && isGameplayMode()) {
    btnSpecial.classList.add('is-pressed');
    activateSpecial();
  }
});
btnSpecial.addEventListener('lostpointercapture', releasePointer);

btnReload.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  SFX.init();
  if (isSimFrozen()) return;
  if (e.pointerId === pointer.boatPointerId) return;
  if (!state.paused && isGameplayMode()) startReload();
});

btnStart.addEventListener('click', startLevel1);
btnStartBossDirect.addEventListener('click', startBossDirect);
btnRestartQuick.addEventListener('click', startBattle);
btnRestartPause.addEventListener('click', startBattle);
btnRestartEnd.addEventListener('click', startBattle);
btnMenuPause.addEventListener('click', returnToMenu);
btnMenuEnd.addEventListener('click', returnToMenu);
btnPause.addEventListener('click', () => setPaused(!state.paused));
btnResume.addEventListener('click', () => setPaused(false));

difficultyPicker.querySelectorAll('[data-difficulty]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setDifficulty(btn.dataset.difficulty);
  });
});

btnMenuTestToggle.addEventListener('click', () => {
  setTestMode(!dev.enabled);
});

// Prevent DEV panel interactions from leaking into boat drag or #fireZone
function bindDevButton(el, onClick) {
  el.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
}

bindDevButton(btnDevToggle, () => {
  dev.panelOpen = !dev.panelOpen;
  syncDevUI();
});
bindDevButton(btnDevGod, () => {
  dev.god = !dev.god;
  syncDevUI();
});
bindDevButton(btnDevFreeze, () => {
  stopDevBackHold();
  dev.frozen = !dev.frozen;
  dev.stepQueue = 0;
  if (dev.frozen) {
    resetInput();
    btnFire.classList.remove('is-pressed');
    btnDash.classList.remove('is-pressed');
    btnSpecial.classList.remove('is-pressed');
  } else {
    resetBotInput();
    lastTs = performance.now();
  }
  syncDevUI();
});
if (btnDevBack) {
  btnDevBack.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dev.enabled || !dev.frozen || rewindBuf.length === 0) return;
    stopDevBackHold();
    devBackPointerId = e.pointerId;
    try {
      btnDevBack.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic/unsupported pointer capture errors
    }
    if (!stepRewindBack()) {
      stopDevBackHold();
      return;
    }
    devBackDelayTimer = setTimeout(() => {
      devBackDelayTimer = null;
      if (!dev.enabled || !dev.frozen || devBackPointerId === null) {
        stopDevBackHold();
        return;
      }
      devBackRepeatTimer = setInterval(() => {
        if (!dev.enabled || !dev.frozen || !stepRewindBack()) {
          stopDevBackHold();
        }
      }, 55);
    }, 240);
  });
  const endDevBackHold = (e) => {
    e.stopPropagation();
    if (devBackPointerId === null || e.pointerId === devBackPointerId) {
      stopDevBackHold();
    }
  };
  btnDevBack.addEventListener('pointerup', endDevBackHold);
  btnDevBack.addEventListener('pointercancel', endDevBackHold);
  btnDevBack.addEventListener('lostpointercapture', endDevBackHold);
  btnDevBack.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.detail === 0 && dev.enabled && dev.frozen) {
      stepRewindBack();
    }
  });
}
bindDevButton(btnDevStep, () => {
  if (dev.enabled && dev.frozen) {
    dev.stepQueue += 1;
  }
});
bindDevButton(btnDevSnap, captureSnapshot);
bindDevButton(btnDevDbg, () => {
  dev.debugOverlay = !dev.debugOverlay;
  syncDevUI();
});
bindDevButton(btnDevTeaser, devJumpToTeaser);
bindDevButton(btnDevBoss, devJumpToBoss);

btnMute.addEventListener('click', () => {
  const muted = SFX.setMuted(!SFX.muted);
  btnMute.textContent = muted ? '🔇' : '🔊';
});

btnFullscreen.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', syncFullscreenBtn);
document.addEventListener('webkitfullscreenchange', syncFullscreenBtn);

// =========================================================================
// TEST TELEMETRY & BOT BRIDGE (active ONLY when dev.enabled is true)
// =========================================================================
function buildTestSnapshot() {
  const b = state.boat;
  const assetKeys = Object.keys(ASSET_PATHS);
  let loadedCount = 0;
  for (const k of assetKeys) {
    const img = assets[k];
    if (img && img.complete && img.naturalWidth > 0) loadedCount += 1;
  }

  const rect = joystickBase ? joystickBase.getBoundingClientRect() : null;
  const isTeaser = state.mode === 'approach' && state.approach.teaser.active;
  const teaserAppearCap = state.boss.maxHp * LEVEL1_PACE.teaserDamageCapPerAppear;
  const teaserTotalCap = state.boss.maxHp * LEVEL1_PACE.teaserTotalDamageCap;

  let bossSnap;
  if (isTeaser) {
    const t = state.approach.teaser;
    const tInfo = getTeaserHitInfo();
    bossSnap = {
      active: true,
      state: t.phase,
      diveSub: null,
      phase: t.which,
      hp: state.boss.hp,
      maxHp: state.boss.maxHp,
      isTeaser: true,
      teaserHitsCapped:
        t.damageTakenThisAppear >= teaserAppearCap - 1e-6 ||
        state.approach.teaserTotalDamage >= teaserTotalCap - 1e-6,
      teaserDamageThisAppear: t.damageTakenThisAppear,
      teaserTotalDamage: state.approach.teaserTotalDamage,
      diveTimer: 0,
      warnX: t.x,
      warnY: t.y,
      x: t.x,
      y: t.y,
      isDeepDive: t.phase === 'dive',
      shadowVisible: false,
      grabSuccess: 0,
      grabFail: 0,
      hitCircles: tInfo.circles.map((c) => ({ part: c.part, x: c.x, y: c.y, r: c.r }))
    };
  } else {
    const hitInfo = getBossHitInfo();
    const shadowVisible =
      state.boss.state === 'dive_approach' &&
      (hasNoTelegraphs()
        ? state.boss.diveSub === 'lock'
        : state.boss.diveSub === 'track' || state.boss.diveSub === 'lock');
    bossSnap = {
      active: Boolean(state.boss.active),
      state: state.boss.state,
      diveSub: state.boss.diveSub,
      grabSub: state.boss.grabSub || 'none',
      grabTaps: state.boss.grabTaps || 0,
      grabTapsNeeded: state.boss.grabTapsNeeded || 0,
      grabTimer: Number((state.boss.grabTimer || 0).toFixed(3)),
      grabSuccess: state.boss.grabSuccess || 0,
      grabFail: state.boss.grabFail || 0,
      phase: state.boss.phase,
      hp: state.boss.hp,
      maxHp: state.boss.maxHp,
      isTeaser: false,
      teaserHitsCapped: state.approach.teaserTotalDamage >= teaserTotalCap - 1e-6,
      teaserDamageThisAppear: state.approach.teaser.damageTakenThisAppear,
      teaserTotalDamage: state.approach.teaserTotalDamage,
      diveTimer: state.boss.diveRemainingSec,
      warnX: state.boss.warnX,
      warnY: state.boss.warnY,
      x: state.boss.x,
      y: state.boss.y,
      isDeepDive: hitInfo.isDeepDive,
      stunDmgMult: state.boss.stunDmgMult,
      shadowVisible,
      hitCircles: hitInfo.circles.map((c) => ({ part: c.part, x: c.x, y: c.y, r: c.r }))
    };
  }

  return {
    mode: state.paused
      ? 'paused'
      : state.mode === 'title'
      ? 'menu'
      : state.mode === 'victory'
      ? 'win'
      : state.mode === 'gameover'
      ? 'lose'
      : 'playing',
    rawMode: state.mode,
    paused: Boolean(state.paused),
    difficulty: state.difficulty,
    approachPct:
      state.mode === 'title'
        ? 0
        : Number((Math.max(0, Math.min(1, state.approach.progress)) * 100).toFixed(2)),
    phase: state.mode === 'boss' ? state.boss.phase : 0,
    score: state.score,
    time: state.time,
    frozen: Boolean(dev.frozen),
    god: Boolean(dev.god),
    debugOverlay: Boolean(dev.debugOverlay),
    coveX: state.river ? state.river.coveX : 0,
    assetsLoaded: {
      total: assetKeys.length,
      loaded: loadedCount,
      allLoaded: loadedCount === assetKeys.length
    },
    boat: {
      x: b.x,
      y: b.y,
      vx: b.vx,
      vy: b.vy,
      speed: Math.hypot(b.vx, b.vy),
      hp: b.hp,
      maxHp: b.maxHp,
      armor: b.armor,
      maxArmor: b.maxArmor,
      ammo: b.ammo,
      magSize: WEAPON.magSize,
      reloadTimer: b.reloading ? b.reloadTimer : 0,
      specialActive: Boolean(state.specialActive),
      specialAmmo: state.specialAmmo,
      specialCharge: state.specialCharge,
      dashCd: b.dashCd,
      invulnTimer: Math.max(b.invuln, b.shieldInvulnTimer)
    },
    joystick: {
      active: Boolean(joystick.active),
      joyX: joystick.moveX,
      joyY: joystick.moveY,
      smoothX: joystick.smoothX,
      smoothY: joystick.smoothY,
      boatPointerId: pointer.boatPointerId,
      firePointerId: pointer.firePointerId,
      dashPointerId: pointer.dashPointerId,
      baseRect: rect
        ? {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
            right: rect.right,
            bottom: rect.bottom
          }
        : null
    },
    boss: bossSnap,
    enemies: state.enemies.map((e) => ({
      type: e.type,
      x: e.x,
      y: e.y,
      r: e.r,
      hp: e.hp,
      warnT: e.warnT || 0,
      vx: e.vx || 0,
      vy: e.vy || 0,
      minY: getEnemyMinY(e.x, e.type),
      maxY: getEnemyMaxY(e.x)
    })),
    obstacles: state.obstacles.map((o) => ({
      type: o.type,
      x: o.x,
      y: o.y,
      r: o.r,
      destructible: Boolean(o.destructible),
      hp: o.hp || 0
    })),
    pickups: state.pickups.map((p) => ({
      type: p.type,
      x: p.x,
      y: p.y,
      r: p.r,
      maxY: getRiverBottomY(p.x) - (24 + TOUCH_BOTTOM_CLEARANCE)
    })),
    projectiles: state.enemyBullets.map((eb) => ({
      type: eb.type,
      x: eb.x,
      y: eb.y,
      r: eb.r,
      vx: eb.vx,
      vy: eb.vy
    })),
    whirlpools: state.whirlpools.map((wp) => ({
      x: wp.x,
      y: wp.y,
      outerR: Math.max(wp.rx, wp.ry),
      eyeR: Math.max(wp.eyeRx, wp.eyeRy),
      rx: wp.rx,
      ry: wp.ry,
      eyeRx: wp.eyeRx,
      eyeRy: wp.eyeRy,
      active: Boolean(wp.active),
      telegraphT: Math.max(0, wp.telegraphDur - wp.age)
    })),
    tailWaves: state.tailWaves.map((tw) => ({
      x: tw.x,
      y: tw.y,
      w: tw.width,
      h: tw.height,
      active: Boolean(tw.active),
      telegraphT: Math.max(0, tw.telegraphDur - tw.age),
      vx: tw.vx
    })),
    river: {
      width: W,
      height: H,
      topY: getRiverTopY(b.x),
      bottomY: getRiverBottomY(b.x),
      enemyMinYByType: {
        perch: getEnemyMinY(b.x, 'perch'),
        pike: getEnemyMinY(b.x, 'pike'),
        spitter: getEnemyMinY(b.x, 'spitter'),
        torpedo: getEnemyMinY(b.x, 'torpedo')
      },
      enemyMaxY: getEnemyMaxY(b.x),
      pickupMaxY: getRiverBottomY(W - 40) - (34 + TOUCH_BOTTOM_CLEARANCE),
      pickupDriftMaxY: getRiverBottomY(b.x) - (24 + TOUCH_BOTTOM_CLEARANCE),
      bottomClearance: TOUCH_BOTTOM_CLEARANCE
    },
    stats: {
      ...testStats,
      teaserTotalDamage: state.approach.teaserTotalDamage
    }
  };
}

const pikeTestBridge = Object.freeze({
  getState() {
    if (!dev.enabled) return null;
    return buildTestSnapshot();
  },
  startRun({ difficulty, skipToBoss = false, god = false } = {}) {
    if (!dev.enabled || !dev.frozen) return null;
    if (difficulty && DIFFICULTIES[difficulty]) {
      state.difficulty = difficulty;
      saveDifficulty(difficulty);
    }
    dev.god = Boolean(god);
    SFX.setMuted(true);
    resetMatch(skipToBoss ? 'boss' : 'approach');
    state.time = 0;
    if (skipToBoss) {
      state.river.coveX = 0;
      clearForegroundCattails();
    }
    dev.frozen = true;
    dev.stepQueue = 0;
    state.isTouch = true;
    pointer.active = false;
    pointer.moved = false;
    resetBotInput();
    syncDevUI();
    syncUI();
    updateHUD();
    return buildTestSnapshot();
  },
  setBotInput({
    moveX = 0,
    moveY = 0,
    fireTap = false,
    fireHold = false,
    specialTap = false,
    dashTap = false,
    reloadTap = false
  } = {}) {
    if (!dev.enabled || !dev.frozen) return false;
    let nx = Number.isFinite(moveX) ? moveX : 0;
    let ny = Number.isFinite(moveY) ? moveY : 0;
    const mag = Math.hypot(nx, ny);
    if (mag > 1) {
      nx /= mag;
      ny /= mag;
    }
    botInput.active = true;
    botInput.moveX = nx;
    botInput.moveY = ny;
    botInput.fireHold = Boolean(fireHold);
    if (fireTap) botInput.fireTap = true;
    if (specialTap) botInput.specialTap = true;
    if (dashTap) botInput.dashTap = true;
    if (reloadTap) botInput.reloadTap = true;
    return true;
  },
  step(frames = 1) {
    if (!dev.enabled || !dev.frozen) return null;
    const n = Math.max(0, Math.min(3600, Math.floor(Number(frames) || 0)));
    botStepping = true;
    try {
      for (let i = 0; i < n; i++) {
        if (botInput.active) {
          const hasMove = Math.hypot(botInput.moveX, botInput.moveY) > 0.0001;
          joystick.active = hasMove;
          joystick.moveX = hasMove ? botInput.moveX : 0;
          joystick.moveY = hasMove ? botInput.moveY : 0;
          pointer.fireBtnDown = botInput.fireHold;
          if (isGameplayMode() && !state.paused) {
            if (botInput.specialTap) {
              botInput.specialTap = false;
              activateSpecial();
            }
            if (botInput.dashTap) {
              botInput.dashTap = false;
              triggerDash();
            }
            if (botInput.reloadTap) {
              botInput.reloadTap = false;
              startReload();
            }
            if (botInput.fireTap) {
              botInput.fireTap = false;
              requestFireShot(getAutoAimAngle());
            }
          }
        }
        stepSimulation(1 / 60);
        if (!isGameplayMode()) break;
      }
      botInput.fireTap = false;
      botInput.dashTap = false;
      botInput.specialTap = false;
      botInput.reloadTap = false;
    } finally {
      botStepping = false;
    }
    return buildTestSnapshot();
  },
  renderNow() {
    if (!dev.enabled || !dev.frozen) return false;
    render();
    return true;
  }
});

function syncTestBridge() {
  if (dev.enabled) {
    window.__PIKE_TEST__ = pikeTestBridge;
  } else if ('__PIKE_TEST__' in window) {
    delete window.__PIKE_TEST__;
  }
}

// Boot
const demoVerEl = document.getElementById('demoVer');
if (demoVerEl) demoVerEl.textContent = ` · ${GAME_VERSION}`;
const versionBadgeEl = document.getElementById('versionBadge');
if (versionBadgeEl) versionBadgeEl.textContent = `${GAME_VERSION} • ${GAME_BUILD_DATE}`;
const pauseVersionBadgeEl = document.getElementById('pauseVersionBadge');
if (pauseVersionBadgeEl) pauseVersionBadgeEl.textContent = `Версія ${GAME_VERSION}`;
loadAssets();
dev.enabled = loadInitialTestMode();
syncTestBridge();
syncFullscreenBtn();
resetMatch('title');
requestAnimationFrame(loop);
