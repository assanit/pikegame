// Logical coordinate system (portrait Android-friendly 9:16)
export const W = 480;
export const H = 853;
export const MAX_DPR = 2;
export const MAX_DT = 0.05;
export const RIVER_LEN = 3800; // Distance to reach the lake
export const MAX_HP = 5;
export const MAG_SIZE = 8;
export const SAVE_KEY = 'pikegame_save_v1';
export const DEFAULT_DIFFICULTY = 'normal';
export const GAME_VERSION = 'v2.1d';

export const DIFFICULTIES = {
  easy: {
    key: 'easy',
    label: 'Новачок',
    enemyHp: {
      perch: 10,
      torpedo: 10,
      pike: 20, // maps to spec's smallPike
      spitter: 30
    },
    bossHp: 360,
    riverBossHpFloor: 0.65,
    speedMult: 0.85,
    spawnRateMult: 0.85,
    stunDur: 1.8,
    stunDmgMult: 1.35,
    boatHpDelta: 1,
    maxArmor: 0
  },
  normal: {
    key: 'normal',
    label: 'Рибалка',
    enemyHp: {
      perch: 20,
      torpedo: 20,
      pike: 30, // maps to spec's smallPike
      spitter: 40
    },
    bossHp: 580,
    riverBossHpFloor: 0.70,
    speedMult: 1.08,
    spawnRateMult: 1.08,
    stunDur: 1.45,
    stunDmgMult: 1.25,
    boatHpDelta: 0,
    maxArmor: 0
  },
  hard: {
    key: 'hard',
    label: 'Хижак',
    enemyHp: {
      perch: 30,
      torpedo: 30,
      pike: 40, // maps to spec's smallPike
      spitter: 60
    },
    bossHp: 720,
    riverBossHpFloor: 0.75,
    speedMult: 1.2,
    spawnRateMult: 1.2,
    stunDur: 1.15,
    stunDmgMult: 1.2,
    boatHpDelta: -1,
    maxArmor: 2
  }
};

export function getDifficultyConfig(key = DEFAULT_DIFFICULTY) {
  return DIFFICULTIES[key] || DIFFICULTIES[DEFAULT_DIFFICULTY];
}

export const RIVER = {
  bendFreq: 0.0022,
  bendAmp: 28,
  halfWidthBase: 178,
  halfWidthWaveFreq: 0.004,
  halfWidthWaveAmp: 14,
  lakeWiden: 260,
  minLeft: -40,
  maxRightExtra: 40,
  scrollSpeedTitle: 95,
  scrollSpeedChase: 195,
  scrollSpeedTransition: 145,
  scrollSpeedBoss: 70,
  transitionMorphDur: 2.8,
  transitionEndDur: 2.9,
  bankRowStep: 56
};

export const BOAT = {
  maxHp: MAX_HP,
  startYRatio: 0.73,
  introStartYRatio: 0.56,
  bossStartYRatio: 0.76,
  titleYRatio: 0.55,
  speed: 280,
  accelLerp: 12,
  dragLerp: 13,
  dragVelScale: 11,
  dragThumbResetDist: 130,
  dragThumbOffsetY: -58,
  hurtInvuln: 1.25,
  padRiver: 34,
  padLake: 32,
  minYChase: 250,
  minYBoss: 140,
  maxYBottomPad: 114,
  maxTilt: 0.24,
  tiltFactor: 0.00075,
  tiltLerp: 10,
  hitRadiusEnemy: 18,
  hitRadiusProjectile: 16,
  hitRadiusObstacle: 16,
  pickupRadius: 24
};

export const DASH = {
  speedMult: 2.0,
  boostDur: 0.38,
  invulnDur: 0.55,
  cooldown: 2.2,
  waveRadius: 145,
  wavePushPx: 85,
  waveVisualDur: 0.36
};

export const WEAPON = {
  magSize: MAG_SIZE,
  bulletDamage: 10,
  pelletsPerShot: 1,
  fireCooldown: 0.18,
  fireBufferDur: 0.12,
  dryClickCd: 0.22,
  reloadDur: 0.9,
  smallEnemyKnockback: 28,
  pellets: 1,
  spread: 0,
  pelletDmg: 10,
  pelletSpeed: 620,
  pelletRadius: 4.2,
  pelletLife: 0.72,
  fireCd: 0.18,
  muzzleOffset: 28,
  gunOffsetY: -14,
  muzzleTimer: 0.085,
  shake: 3.8,
  autoAimMaxDist: 520,
  autoAimBossDist: 260,
  autoAimBossPriorityEnemyDist: 210
};

export const SPECIAL = {
  maxCharge: 100,
  specialMagSize: 8,
  chargePerKill: {
    perch: 8,
    pike: 12,
    torpedo: 14,
    spitter: 18
  },
  chargePerBossHit: 1.5,
  pickups: {
    ammoBox: { type: 'ammoBox', label: '+25% СПЕЦ', charge: 25, r: 18, color: '#f59e0b' },
    powderBarrel: { type: 'powderBarrel', label: '+30% СПЕЦ', charge: 30, r: 19, color: '#dc2626' },
    goldenFish: { type: 'goldenFish', label: '+30% СПЕЦ', charge: 30, r: 18, color: '#facc15' }
  },
  pickupSpawnChaseMin: 7,
  pickupSpawnChaseMax: 9,
  pickupSpawnBossMin: 10,
  pickupSpawnBossMax: 13,
  pickupMaxOnScreen: 2,
  pickupSpeedChase: 118,
  pickupSpeedBoss: 92,
  buckshot: {
    pelletsPerShot: 6,
    pelletDamage: 6,
    spreadRad: 0.38,
    fireCooldown: 0.24,
    pelletSpeed: 680,
    pelletRadius: 4.8,
    pelletLife: 0.72,
    knockbackMult: 2.5,
    bossNudgePx: 14,
    shake: 5.5
  }
};

export const ENEMIES = {
  pike: {
    r: 17,
    hp: 22,
    score: 50,
    vyBase: 118,
    vyRand: 32,
    chaseSpeed: 122,
    bossSpeed: 132,
    chaseMinVy: 95,
    wobbleAmp: 38
  },
  perch: {
    r: 13,
    hp: 12,
    score: 35,
    vxRange: 90,
    vyBase: 165,
    vyRand: 35,
    speed: 168
  },
  spitter: {
    r: 19,
    hp: 32,
    score: 75,
    vy: 95,
    initFireCdBase: 1.1,
    initFireCdRand: 0.7,
    fireCdChase: 2.5,
    fireCdBoss: 2.1,
    targetYBase: 160,
    targetYRand: 190,
    strafeAmp: 65,
    chaseDriftVy: 28,
    spitSpeed: 230,
    spitRadius: 8,
    spitLife: 3.5,
    fireRange: 560
  },
  torpedo: {
    r: 16,
    hp: 18,
    score: 65,
    speed: 280,
    yBase: 260,
    yRand: 360,
    warnT: 0.75
  },
  dropChanceChase: 0.16,
  dropChanceBoss: 0.24
};

export const OBSTACLES = {
  logRoll: 0.42,
  logHp: 35,
  logRadius: 22,
  logScore: 20,
  logMinW: 72,
  logRandW: 36,
  logH: 24,
  rockRoll: 0.76,
  rockRadius: 21,
  rockW: 46,
  rockH: 42,
  whirlRadius: 36,
  whirlPullExtra: 48,
  whirlPullStrength: 185,
  whirlRotSpeed: 4.5
};

export const PICKUPS = {
  vyChase: 105,
  vyBoss: 55,
  r: 17,
  healChanceWhenHurt: 0.55,
  armorChanceWhenFullHp: 0.40
};

export const BOSS = {
  maxHp: 420,
  killBonusScore: 1000,
  chaseMinHpRatio: 0.68,
  chaseDmgMult: 0.35,
  stunnedDmgMult: 1.25,
  minHitDmg: 2,
  hitRadius: 46,
  hitRadiusStunned: 54,
  bumpRadius: 42,
  surfaceDepthLimit: 0.45,
  bumpDepthLimit: 0.35,
  phase2Threshold: 0.66,
  phase3Threshold: 0.33,
  phaseSpeedStep: 0.22,
  chaseInitY: 148,
  chaseInitAttackCd: 2.8,
  chaseAttackCdBase: 2.7,
  chaseAttackCdRand: 1.1,
  chaseWaveAngles: [-0.28, 0, 0.28],
  chaseWaveVx: 210,
  chaseWaveVy: 230,
  chaseWaveRadius: 16,
  chaseWaveLife: 4.5,
  chaseDebrisVyBase: 215,
  chaseDebrisVyRand: 45,
  chaseDebrisRadius: 14,
  chaseDebrisLife: 4.5,
  chaseLungeWarnDur: 0.85,
  chaseLungeSpeed: 520,
  chaseActionRecovery: 0.7,
  bossInitY: 170,
  bossDirectAttackCd: 1.6,
  bossFromTransitionAttackCd: 1.4,
  attackCdBase: 2.5,
  attackCdPhaseStep: 0.42,
  attackCdMin: 1.35,
  diveDur: 0.65,
  ambushTrackDur: 1.5,
  ambushTrackDurPhase3: 1.15,
  ambushLockDur: 0.62,
  breachDur: 0.55,
  breachScale: 1.42,
  breachHitRadius: 72,
  breachWaveSpeed: 195,
  breachWaveRadius: 13,
  breachWaveLife: 3.5,
  stunnedDur: 1.45,
  waveInterval: 0.46,
  waveIntervalPhase3: 0.34,
  waveSpeedBase: 205,
  waveSpeedPhaseStep: 18,
  waveRadius: 14,
  waveLife: 4.0,
  lungeTrackCutoff: 0.35,
  lungeWarnDur: 0.82,
  lungeWarnDurPhase3: 0.65,
  lungeSpeedBase: 520,
  lungeSpeedPhaseStep: 55,
  lungeDist: 920,
  summonTriggerT: 0.25,
  summonDur: 1.1
};

export const TIMINGS = {
  initSpawnTimer: 0.9,
  initObstacleTimer: 0.7,
  initPickupTimer: 7.5,
  initRiverPikeTimer: 3.2,
  spawnIntervalBase: 1.45,
  spawnIntervalRand: 0.9,
  obstacleIntervalBase: 1.15,
  obstacleIntervalRand: 0.75,
  pickupIntervalBase: 8.5,
  pickupIntervalRand: 4,
  introStage1End: 2.8,
  introStage2End: 4.3,
  introStage3End: 6.3,
  introEnd: 8.6,
  defaultBannerDur: 2.2,
  hitStopPhase2: 0.08,
  hitStopPhase3: 0.1
};
