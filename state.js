import {
  W,
  H,
  SAVE_KEY,
  DEFAULT_DIFFICULTY,
  DIFFICULTIES,
  getDifficultyConfig,
  RIVER,
  BOAT,
  WEAPON,
  SPECIAL,
  TIMINGS
} from './config.js';

// =========================================================================
// SAFE STORAGE WRAPPERS
// =========================================================================
export function safeGet(key = SAVE_KEY, fallback = null) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  } catch {
    return fallback;
  }
}

export function safeSet(key = SAVE_KEY, value = null) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadSavedDifficulty() {
  const saved = safeGet(SAVE_KEY, null);
  if (saved && typeof saved === 'object' && typeof saved.difficulty === 'string' && DIFFICULTIES[saved.difficulty]) {
    return saved.difficulty;
  }
  return DEFAULT_DIFFICULTY;
}

export function setDifficulty(diffKey) {
  const validKey = typeof diffKey === 'string' && DIFFICULTIES[diffKey] ? diffKey : DEFAULT_DIFFICULTY;
  state.difficulty = validKey;
  const prev = safeGet(SAVE_KEY, null);
  const isPlainObject = prev !== null && typeof prev === 'object' && !Array.isArray(prev);
  const nextSave = {
    ...(isPlainObject ? prev : {}),
    difficulty: validKey
  };
  safeSet(SAVE_KEY, nextSave);
  return validKey;
}

export function getActiveDifficulty() {
  return getDifficultyConfig(state.difficulty);
}

// =========================================================================
// GAME STATE FACTORIES
// =========================================================================
export function createBoatState(yRatio = BOAT.startYRatio, diffKey = DEFAULT_DIFFICULTY) {
  const diff = getDifficultyConfig(diffKey);
  const maxHp = Math.max(1, BOAT.maxHp + diff.boatHpDelta);
  return {
    x: W / 2,
    y: H * yRatio,
    vx: 0,
    vy: 0,
    tilt: 0,
    angle: 0,
    hp: maxHp,
    maxHp,
    armor: 0,
    invuln: 0,
    ammo: WEAPON.magSize,
    reloading: false,
    reloadTimer: 0,
    reloadDur: WEAPON.reloadDur,
    fireCd: 0,
    fireBufferTimer: 0,
    fireBufferAngle: null,
    dryClickCd: 0,
    pumpAnim: 0,
    recoil: 0,
    gunAngle: -Math.PI / 2,
    oarPhase: 0,
    dashTimer: 0,
    dashCd: 0,
    shieldInvulnTimer: 0,
    muzzleTimer: 0
  };
}

export function createBossState(initialState = 'swim', diffKey = DEFAULT_DIFFICULTY) {
  const diff = getDifficultyConfig(diffKey);
  return {
    active: false,
    x: W / 2,
    y: 165,
    vx: 0,
    vy: 0,
    angle: Math.PI / 2,
    targetX: W / 2,
    targetY: 165,
    hp: diff.bossHp,
    maxHp: diff.bossHp,
    phase: 1,
    state: initialState, // swim | wave | lunge_warn | lunge | dive | ambush_track | ambush_lock | breach | summon | whirlpool | stunned | chase_swim | chase_wave | chase_debris | chase_lunge_warn | chase_lunge | defeated
    stateT: 0,
    didSummon: false,
    attackCd: 2.2,
    hurtFlash: 0,
    depth: 0, // 0 surface, 1 deep underwater
    scale: 1,
    jawOpen: 0,
    tailPhase: 0,
    warnX: W / 2,
    warnY: H * 0.6,
    lungeStartX: W / 2,
    lungeStartY: 150,
    lungeEndX: W / 2,
    lungeEndY: H + 120,
    waveCount: 0,
    chaseLane: W / 2
  };
}

export function createInitialState() {
  const isCoarsePointer =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  const difficulty = loadSavedDifficulty();

  return {
    mode: 'title', // title | intro | chase | transition | boss | victory | gameover
    paused: false,
    difficulty,
    time: 0,
    scrollY: 0,
    distance: 0,
    score: 0,
    kills: 0,
    shake: 0,
    hitStop: 0,
    flashAlpha: 0,
    bannerTimer: 0,
    isTouch: isCoarsePointer,
    introT: 0,
    introStage: 0,
    transitionT: 0,
    spawnTimer: 0,
    obstacleTimer: 0,
    pickupTimer: 0,
    riverPikeTimer: 3.5,
    fromBossShortcut: false,

    // Special ability ("Картеч")
    specialCharge: 0,
    specialActive: false,
    specialAmmo: 0,
    specialWasReady: false,
    specialPickups: [],
    specialSpawnTimer: SPECIAL.pickupSpawnChaseMin,

    // Lake visual morph factor (0 = narrow river, 1 = wide lake)
    lakeFactor: 0,

    // Boat / Players
    boat: createBoatState(0.72, difficulty),

    // Boss (Giant Pike)
    boss: createBossState('swim', difficulty),

    // Entity pools
    bullets: [],
    enemyBullets: [],
    enemies: [],
    obstacles: [],
    pickups: [],
    particles: [],
    ripples: [],
    shieldWaves: [],
    shells: [],
    popups: [],
    bankProps: []
  };
}

export const state = createInitialState();

export function getNextSpecialSpawnDelay(mode = state.mode) {
  if (mode === 'boss') {
    return SPECIAL.pickupSpawnBossMin + Math.random() * (SPECIAL.pickupSpawnBossMax - SPECIAL.pickupSpawnBossMin);
  }
  return SPECIAL.pickupSpawnChaseMin + Math.random() * (SPECIAL.pickupSpawnChaseMax - SPECIAL.pickupSpawnChaseMin);
}

export function addSpecialCharge(amount) {
  if (state.specialActive || state.specialAmmo > 0 || amount <= 0) return false;
  state.specialCharge = Math.max(0, Math.min(SPECIAL.maxCharge, state.specialCharge + amount));
  if (state.specialCharge >= SPECIAL.maxCharge && !state.specialWasReady) {
    state.specialWasReady = true;
    return true;
  }
  return false;
}

// Input tracking (strict per-pointerId multi-touch separation)
export const keys = {};
export const pointer = {
  x: W / 2,
  y: H * 0.25,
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

export function resetInput() {
  for (const key of Object.keys(keys)) {
    delete keys[key];
  }
  pointer.down = false;
  pointer.downId = null;
  pointer.draggingBoat = false;
  pointer.boatPointerId = null;
  pointer.dashPointerId = null;
  pointer.fireBtnDown = false;
  pointer.firePointerId = null;
  if (state && state.boat) {
    state.boat.fireBufferTimer = 0;
    state.boat.fireBufferAngle = null;
  }
}

// =========================================================================
// SHARED ENVIRONMENT & VFX HELPERS
// =========================================================================
export function getRiverBounds(y) {
  // River bends softly and flares wide open when lakeFactor -> 1
  const worldY = y - state.scrollY;
  const bend = Math.sin(worldY * RIVER.bendFreq) * RIVER.bendAmp * (1 - state.lakeFactor);
  const halfWidth = RIVER.halfWidthBase + Math.sin(worldY * RIVER.halfWidthWaveFreq) * RIVER.halfWidthWaveAmp;
  const lakeWiden = state.lakeFactor * RIVER.lakeWiden;
  const left = Math.max(RIVER.minLeft, W / 2 + bend - halfWidth - lakeWiden);
  const right = Math.min(W + RIVER.maxRightExtra, W / 2 + bend + halfWidth + lakeWiden);
  return { left, right, center: (left + right) / 2 };
}

export function spawnPopup(x, y, text, color = '#fff', size = 16) {
  state.popups.push({ x, y, text, color, size, vy: -52, life: 0.78, maxLife: 0.78 });
}

export function spawnRipple(x, y, r = 8, maxR = 44, color = 'rgba(255,255,255,0.55)', lineW = 2) {
  state.ripples.push({ x, y, r, maxR, color, lineW, life: 0, dur: 0.65 });
}

export function spawnSplash(x, y, count = 12, speed = 140, color = '#e0f7ff', size = 4) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.3 + Math.random() * 0.9) * speed;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 20,
      r: size * (0.5 + Math.random() * 0.9),
      color,
      life: 0,
      dur: 0.35 + Math.random() * 0.35,
      gravity: 160
    });
  }
}

export function addBankRow(y) {
  const types = ['pine', 'bush', 'reed', 'rock', 'flower', 'willow'];
  ['left', 'right'].forEach((side) => {
    const count = 1 + (Math.random() < 0.6 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      state.bankProps.push({
        side,
        y: y + (Math.random() - 0.5) * 32,
        inset: 14 + Math.random() * 44,
        type: types[Math.floor(Math.random() * types.length)],
        scale: 0.75 + Math.random() * 0.55,
        seed: Math.random() * 100
      });
    }
  });
}

export function spawnBankProps() {
  state.bankProps = [];
  for (let y = -120; y < H + 140; y += RIVER.bankRowStep) {
    addBankRow(y);
  }
}

// =========================================================================
// STATE RESETS
// =========================================================================
export function resetCommon() {
  const diff = getDifficultyConfig(state.difficulty);
  state.paused = false;
  state.distance = 0;
  state.score = 0;
  state.kills = 0;
  state.shake = 0;
  state.hitStop = 0;
  state.flashAlpha = 0;
  state.bannerTimer = 0;
  state.lakeFactor = 0;
  state.spawnTimer = TIMINGS.initSpawnTimer / diff.spawnRateMult;
  state.obstacleTimer = TIMINGS.initObstacleTimer;
  state.pickupTimer = TIMINGS.initPickupTimer;
  state.riverPikeTimer = TIMINGS.initRiverPikeTimer;

  state.specialCharge = 0;
  state.specialActive = false;
  state.specialAmmo = 0;
  state.specialWasReady = false;
  state.specialPickups = [];
  state.specialSpawnTimer = getNextSpecialSpawnDelay('chase');

  state.boat = createBoatState(BOAT.startYRatio, state.difficulty);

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
  spawnBankProps();

  const boss = createBossState('chase_swim', state.difficulty);
  boss.y = -120;
  boss.attackCd = 2.5;
  boss.warnY = H * 0.6;
  boss.lungeStartY = 120;
  boss.lungeEndY = H + 100;
  boss.didSummon = false;
  state.boss = boss;

  resetInput();
}

export function resetToMenu() {
  resetCommon();
  state.mode = 'title';
  state.paused = false;
  state.bannerTimer = 0;
  state.fromBossShortcut = false;
  state.introT = 0;
  state.introStage = 0;
  state.transitionT = 0;

  state.boat.x = W / 2;
  state.boat.y = H * BOAT.titleYRatio;
  state.boat.tilt = 0;

  const boss = createBossState('swim', state.difficulty);
  boss.active = true;
  boss.x = W / 2;
  boss.y = H * 0.31;
  boss.depth = 0.08;
  boss.scale = 1;
  boss.hurtFlash = 0;
  boss.didSummon = false;
  state.boss = boss;
}
