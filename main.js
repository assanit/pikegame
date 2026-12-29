import {
  W,
  H,
  MAX_DPR,
  MAX_DT,
  RIVER_LEN,
  RIVER,
  BOAT,
  WEAPON,
  SPECIAL,
  BOSS,
  TIMINGS,
  GAME_VERSION,
  getDifficultyConfig
} from './config.js';
import {
  state,
  keys,
  pointer,
  resetInput,
  getRiverBounds,
  getNextSpecialSpawnDelay,
  spawnPopup,
  spawnRipple,
  spawnSplash,
  addBankRow,
  resetCommon,
  resetToMenu,
  setDifficulty
} from './state.js';
import { SFX } from './audio.js';
import {
  setCombatCallbacks,
  startReload,
  triggerDash,
  activateSpecial,
  getAutoAimAngle,
  fireShotgun,
  requestFireShot,
  handleFirePress,
  releaseFirePointer,
  spawnObstacle,
  spawnPickup,
  updateBoat,
  updateBullets,
  updateEnemyBullets,
  updateObstacles,
  updatePickups,
  updateSpecialPickups,
  updateParticles,
  drawObstacles,
  drawPickups,
  drawSpecialPickups,
  drawEnemyBullets,
  drawBoatAndFishermen,
  drawBulletsAndEffects
} from './combat.js';
import {
  spawnEnemy,
  updateEnemies,
  updateBoss,
  drawEnemies,
  drawBossTelegraphs,
  drawBoss
} from './pike.js';

// DOM refs
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const hudLeft = document.getElementById('hudLeft');
const hudCenter = document.getElementById('hudCenter');
const hpBar = document.getElementById('hpBar');
const armorBar = document.getElementById('armorBar');
const ammoBar = document.getElementById('ammoBar');
const hudDifficultyBadge = document.getElementById('hudDifficultyBadge');
const riverProgressWrap = document.getElementById('riverProgressWrap');
const riverProgressFill = document.getElementById('riverProgressFill');
const progressPct = document.getElementById('progressPct');
const bossBarWrap = document.getElementById('bossBarWrap');
const bossHpFill = document.getElementById('bossHpFill');
const bossPhaseTag = document.getElementById('bossPhaseTag');
const scoreText = document.getElementById('scoreText');
const btnFullscreen = document.getElementById('btnFullscreen');
const btnMute = document.getElementById('btnMute');
const btnPause = document.getElementById('btnPause');
const bottomControls = document.getElementById('bottomControls');
const fireZone = document.getElementById('fireZone');
const btnReload = document.getElementById('btnReload');
const btnSpecial = document.getElementById('btnSpecial');
const specialLabel = document.getElementById('specialLabel');
const specialSub = document.getElementById('specialSub');
const btnFire = document.getElementById('btnFire');
const btnDash = document.getElementById('btnDash');
const dashLabel = document.getElementById('dashLabel');
const cutsceneOverlay = document.getElementById('cutsceneOverlay');
const cutsceneCaption = document.getElementById('cutsceneCaption');
const btnSkipIntro = document.getElementById('btnSkipIntro');
const titleOverlay = document.getElementById('titleOverlay');
const versionBadge = document.getElementById('versionBadge');
const difficultyPicker = document.getElementById('difficultyPicker');
const diffButtons = Array.from(difficultyPicker.querySelectorAll('.diff-btn'));
const btnPlay = document.getElementById('btnPlay');
const btnStartBoss = document.getElementById('btnStartBoss');
const pauseOverlay = document.getElementById('pauseOverlay');
const pauseDifficultyBadge = document.getElementById('pauseDifficultyBadge');
const btnResume = document.getElementById('btnResume');
const btnRestartPause = document.getElementById('btnRestartPause');
const btnMenuPause = document.getElementById('btnMenuPause');
const endOverlay = document.getElementById('endOverlay');
const endEmoji = document.getElementById('endEmoji');
const endTitle = document.getElementById('endTitle');
const endSubtitle = document.getElementById('endSubtitle');
const endScore = document.getElementById('endScore');
const endKills = document.getElementById('endKills');
const btnRetry = document.getElementById('btnRetry');
const btnRetryBoss = document.getElementById('btnRetryBoss');
const btnMenuEnd = document.getElementById('btnMenuEnd');
const banner = document.getElementById('banner');
const bannerText = document.getElementById('bannerText');
const rotateOverlay = document.getElementById('rotateOverlay');

versionBadge.textContent = GAME_VERSION;

const FULLSCREEN_EXPAND_SVG =
  '<svg class="btn-fullscreen-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';
const FULLSCREEN_EXIT_SVG =
  '<svg class="btn-fullscreen-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>';

function isFullscreenSupported() {
  return Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
}

function isCurrentlyFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function syncFullscreenButton() {
  if (!btnFullscreen) return;
  if (!isFullscreenSupported()) {
    btnFullscreen.classList.add('hidden');
    return;
  }
  btnFullscreen.classList.remove('hidden');
  const active = isCurrentlyFullscreen();
  btnFullscreen.innerHTML = active ? FULLSCREEN_EXIT_SVG : FULLSCREEN_EXPAND_SVG;
  const label = active ? 'Вийти з повного екрана' : 'На весь екран';
  btnFullscreen.title = label;
  btnFullscreen.setAttribute('aria-label', label);
  btnFullscreen.setAttribute('aria-pressed', active ? 'true' : 'false');
}

function toggleFullscreen() {
  if (!isFullscreenSupported()) return;
  if (isCurrentlyFullscreen()) {
    const exit = document.exitFullscreen?.() || document.webkitExitFullscreen?.();
    if (exit && typeof exit.catch === 'function') exit.catch(() => {});
  } else {
    const el = document.documentElement;
    const req = el.requestFullscreen?.() || el.webkitRequestFullscreen?.();
    if (req && typeof req.catch === 'function') req.catch(() => {});
  }
}

// HiDPI canvas setup
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// =========================================================================
// BANNER & UI UPDATES
// =========================================================================
function showBanner(text, dur = TIMINGS.defaultBannerDur) {
  bannerText.textContent = text;
  banner.classList.remove('hidden');
  state.bannerTimer = dur;
}

function hideBanner() {
  state.bannerTimer = 0;
  bannerText.textContent = '';
  banner.classList.add('hidden');
}

function clearButtonVisualStates() {
  btnDash.classList.remove('is-pressed', 'is-active-dash');
  btnFire.classList.remove('is-pressed', 'is-special-mode');
  btnSpecial.classList.remove('is-pressed', 'is-ready', 'is-active-special');
  btnSpecial.classList.add('is-charging');
  btnSpecial.disabled = true;
  btnSpecial.style.setProperty('--special-pct', '0%');
  btnReload.classList.remove('is-locked');
  btnReload.disabled = false;
}

function syncDifficultyUI() {
  const diff = getDifficultyConfig(state.difficulty);
  for (const btn of diffButtons) {
    const active = btn.dataset.difficulty === diff.key;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  hudDifficultyBadge.textContent = diff.label;
  pauseDifficultyBadge.textContent = `Складність: ${diff.label}`;
}

function updateFireButtonVisibility() {
  const playing = state.mode === 'chase' || state.mode === 'transition' || state.mode === 'boss';
  const showManualFire = playing && state.isTouch;
  btnFire.classList.toggle('hidden', !showManualFire);
  fireZone.classList.toggle('hidden', !showManualFire);
  if (!showManualFire) {
    pointer.fireBtnDown = false;
    pointer.firePointerId = null;
    btnFire.classList.remove('is-pressed');
  }
}

function updateHUD() {
  const diff = getDifficultyConfig(state.difficulty);

  // HP hearts
  let hpHtml = '';
  for (let i = 0; i < state.boat.maxHp; i++) {
    const full = i < state.boat.hp;
    hpHtml += `<span class="hp-heart${full ? '' : ' hp-heart-empty'}">❤️</span>`;
  }
  hpBar.innerHTML = hpHtml;

  // Hard-mode exclusive overheal armor hearts (+ 💙💙)
  if (diff.maxArmor > 0) {
    let armorHtml = '<span class="armor-plus">+</span>';
    for (let i = 0; i < diff.maxArmor; i++) {
      const full = i < state.boat.armor;
      armorHtml += `<span class="armor-heart${full ? '' : ' armor-heart-empty'}">💙</span>`;
    }
    armorBar.innerHTML = armorHtml;
    armorBar.classList.remove('hidden');
  } else {
    armorBar.innerHTML = '';
    armorBar.classList.add('hidden');
  }

  // Ammo bar: switches to orange-gold buckshot shells during specialActive
  let ammoHtml = '';
  if (state.specialActive) {
    for (let i = 0; i < SPECIAL.specialMagSize; i++) {
      const has = i < state.specialAmmo;
      ammoHtml += `<span class="ammo-shell${has ? ' ammo-shell-special' : ''}"></span>`;
    }
  } else if (state.boat.reloading) {
    ammoHtml = '<span class="ammo-reloading">ПЕРЕЗАРЯД...</span>';
  } else {
    for (let i = 0; i < WEAPON.magSize; i++) {
      const has = i < state.boat.ammo;
      ammoHtml += `<span class="ammo-shell${has ? ' ammo-shell-full' : ''}"></span>`;
    }
  }
  ammoBar.innerHTML = ammoHtml;

  // Special circular gauge & mode styling
  const pct = state.specialActive
    ? Math.round((state.specialAmmo / SPECIAL.specialMagSize) * 100)
    : Math.round((state.specialCharge / SPECIAL.maxCharge) * 100);
  btnSpecial.style.setProperty('--special-pct', `${pct}%`);

  if (state.specialActive) {
    btnSpecial.disabled = true;
    btnSpecial.classList.add('is-active-special');
    btnSpecial.classList.remove('is-ready', 'is-charging');
    specialLabel.textContent = 'КАРТЕЧ';
    specialSub.textContent = `${state.specialAmmo}/${SPECIAL.specialMagSize}`;
  } else if (state.specialCharge >= SPECIAL.maxCharge) {
    btnSpecial.disabled = false;
    btnSpecial.classList.add('is-ready');
    btnSpecial.classList.remove('is-charging', 'is-active-special');
    specialLabel.textContent = 'СПЕЦ';
    specialSub.textContent = state.isTouch ? '100%' : '[E]';
  } else {
    btnSpecial.disabled = true;
    btnSpecial.classList.add('is-charging');
    btnSpecial.classList.remove('is-ready', 'is-active-special');
    specialLabel.textContent = 'СПЕЦ';
    specialSub.textContent = state.isTouch ? `${pct}%` : `${pct}% [E]`;
  }

  btnFire.classList.toggle('is-special-mode', state.specialActive);
  btnReload.classList.toggle('is-locked', state.specialActive);
  btnReload.disabled = state.specialActive;

  scoreText.textContent = `${state.score}`;

  if (state.mode === 'chase' || state.mode === 'transition') {
    riverProgressWrap.classList.remove('hidden');
    bossBarWrap.classList.add('hidden');
    const progPct = Math.min(100, Math.round((state.distance / RIVER_LEN) * 100));
    riverProgressFill.style.width = `${progPct}%`;
    progressPct.textContent = `${progPct}%`;
  } else if (state.mode === 'boss') {
    riverProgressWrap.classList.add('hidden');
    bossBarWrap.classList.remove('hidden');
    const hpPct = Math.max(0, (state.boss.hp / state.boss.maxHp) * 100);
    bossHpFill.style.width = `${hpPct}%`;
    bossPhaseTag.textContent = `ФАЗА ${state.boss.phase}`;
  }

  btnDash.classList.toggle('is-active-dash', state.boat.dashTimer > 0 || state.boat.shieldInvulnTimer > 0);
  if (state.boat.dashCd > 0) {
    dashLabel.textContent = `${state.boat.dashCd.toFixed(1)}с`;
    btnDash.classList.add('is-cooldown');
  } else {
    dashLabel.textContent = 'РИВОК!';
    btnDash.classList.remove('is-cooldown');
  }
}

function setModeUI(mode) {
  titleOverlay.classList.toggle('hidden', mode !== 'title');
  cutsceneOverlay.classList.toggle('hidden', mode !== 'intro');
  pauseOverlay.classList.toggle('hidden', !state.paused);
  endOverlay.classList.toggle('hidden', mode !== 'victory' && mode !== 'gameover');

  const playing = mode === 'chase' || mode === 'transition' || mode === 'boss';
  hudLeft.classList.toggle('hidden', !playing);
  hudLeft.classList.toggle('flex', playing);
  hudCenter.classList.toggle('hidden', !playing);
  hudCenter.classList.toggle('flex', playing);
  bottomControls.classList.toggle('hidden', !playing);
  btnPause.classList.toggle('hidden', !playing && mode !== 'intro');
  updateFireButtonVisibility();
}

// =========================================================================
// GAME FLOW & RESET
// =========================================================================
function goToMenu() {
  resetToMenu();
  hideBanner();
  clearButtonVisualStates();
  setModeUI('title');
  updateHUD();
  SFX.resume();
}

function startIntro() {
  SFX.init();
  resetCommon();
  hideBanner();
  clearButtonVisualStates();
  state.fromBossShortcut = false;
  state.mode = 'intro';
  state.introT = 0;
  state.introStage = 0;
  state.boat.x = W / 2;
  state.boat.y = H * BOAT.introStartYRatio;
  cutsceneCaption.textContent = 'Тихий ранок на річці… Два рибалки спокійно ловлять рибу.';
  setModeUI('intro');
}

function startChase() {
  SFX.init();
  resetCommon();
  hideBanner();
  clearButtonVisualStates();
  state.fromBossShortcut = false;
  state.mode = 'chase';
  state.specialSpawnTimer = getNextSpecialSpawnDelay('chase');
  state.boss.active = true;
  state.boss.x = W / 2;
  state.boss.y = BOSS.chaseInitY;
  state.boss.state = 'chase_swim';
  state.boss.stateT = 0;
  state.boss.didSummon = false;
  state.boss.attackCd = BOSS.chaseInitAttackCd;
  showBanner('ПОГОНЯ! СТРІЛЯЙ У ЩУК ТА УХИЛЯЙСЯ!', 2.4);
  SFX.splash(true);
  setModeUI('chase');
  updateHUD();
}

function startBossDirectly() {
  SFX.init();
  resetCommon();
  hideBanner();
  clearButtonVisualStates();
  state.fromBossShortcut = true;
  state.distance = RIVER_LEN;
  state.lakeFactor = 1;
  state.mode = 'boss';
  state.specialSpawnTimer = getNextSpecialSpawnDelay('boss');
  state.boat.y = H * BOAT.bossStartYRatio;
  state.boss.active = true;
  state.boss.x = W / 2;
  state.boss.y = BOSS.bossInitY;
  state.boss.state = 'swim';
  state.boss.stateT = 0;
  state.boss.didSummon = false;
  state.boss.attackCd = BOSS.bossDirectAttackCd;
  SFX.roar();
  spawnSplash(W / 2, BOSS.bossInitY, 26, 220, '#dcf7ff', 6);
  showBanner('ОЗЕРО! БИТВА З ГІГАНТСЬКОЮ ЩУКОЮ!', 2.6);
  setModeUI('boss');
  updateHUD();
}

function beginLakeTransition() {
  state.mode = 'transition';
  state.transitionT = 0;
  state.obstacles = [];
  state.boss.state = 'chase_swim';
  state.boss.depth = 0.7;
  state.boss.targetX = W / 2;
  state.boss.targetY = 175;
  showBanner('РІЧКА ВПАДАЄ В ОЗЕРО…', 2.4);
  SFX.roar();
  updateHUD();
}

function triggerEnd(victory) {
  state.mode = victory ? 'victory' : 'gameover';
  hideBanner();
  resetInput();
  setModeUI(state.mode);
  endScore.textContent = `${state.score}`;
  endKills.textContent = `${state.kills}`;
  btnRetryBoss.classList.toggle('hidden', victory || state.mode !== 'gameover');

  if (victory) {
    endEmoji.textContent = '🏆';
    endTitle.textContent = 'ЩУКУ ПЕРЕМОЖЕНО!';
    endTitle.className = 'end-title end-title-victory';
    endSubtitle.textContent = 'Два рибалки святкують! Юшка буде королівською!';
    SFX.victory();
  } else {
    endEmoji.textContent = '🛶';
    endTitle.textContent = 'ЧОВЕН ПЕРЕКИНУТО';
    endTitle.className = 'end-title end-title-gameover';
    endSubtitle.textContent = 'Цього разу зубата виявилася хитрішою… Спробуєш ще?';
    SFX.gameOver();
  }
}

setCombatCallbacks({
  onHudChange: updateHUD,
  onEnd: triggerEnd,
  onBanner: showBanner
});

// =========================================================================
// INTRO CUTSCENE LOGIC
// =========================================================================
function updateIntro(dt) {
  state.introT += dt;
  state.time += dt;
  state.boat.oarPhase += dt * 0.8;
  const t = state.introT;

  // Stage 0: Peaceful fishing (0 -> 2.8s)
  if (t < TIMINGS.introStage1End) {
    state.boat.x = W / 2 + Math.sin(t * 1.4) * 5;
    state.boat.y = H * 0.56 + Math.sin(t * 2.1) * 4;
    state.boat.tilt = Math.sin(t * 1.7) * 0.03;
    if (Math.random() < dt * 2.5) {
      spawnRipple(W / 2 - 75, H * 0.52, 4, 24, 'rgba(255,255,255,0.4)', 1.5);
      spawnRipple(W / 2 + 80, H * 0.50, 4, 24, 'rgba(255,255,255,0.4)', 1.5);
    }
    if (state.introStage < 1) {
      state.introStage = 1;
      cutsceneCaption.textContent = 'Тихий ранок на річці… Два рибалки спокійно ловлять рибу.';
    }
  }
  // Stage 1: Shadow & bubbles beneath the boat (2.8 -> 4.3s)
  else if (t < TIMINGS.introStage2End) {
    state.boss.active = true;
    state.boss.depth = 0.85;
    const p = (t - TIMINGS.introStage1End) / (TIMINGS.introStage2End - TIMINGS.introStage1End);
    state.boss.x = W / 2 - 20 + p * 25;
    state.boss.y = H * 0.78 - p * (H * 0.22);
    state.boss.angle = -Math.PI / 2;
    state.boat.tilt = Math.sin(t * 12) * 0.05;
    if (Math.random() < dt * 14) {
      spawnRipple(state.boss.x + (Math.random() - 0.5) * 40, state.boss.y + (Math.random() - 0.5) * 30, 5, 36, 'rgba(255,255,255,0.6)', 2);
    }
    if (state.introStage < 2) {
      state.introStage = 2;
      cutsceneCaption.textContent = '— Дивись, які бульбашки! Щось здоровенне під човном…';
      SFX.splash(false);
    }
  }
  // Stage 2: Giant pike breaches, nearly capsizes boat, snaps fishing lines! (4.3 -> 6.3s)
  else if (t < TIMINGS.introStage3End) {
    const p = (t - TIMINGS.introStage2End) / (TIMINGS.introStage3End - TIMINGS.introStage2End);
    if (state.introStage < 3) {
      state.introStage = 3;
      SFX.roar();
      SFX.splash(true);
      SFX.snap();
      state.shake = 18;
      state.flashAlpha = 0.45;
      spawnSplash(W / 2, H * 0.54, 42, 260, '#e0f7ff', 6.5);
      spawnPopup(W / 2, H * 0.42, 'ХРУСЬ! ОБІРВАЛА!', '#fde047', 22);
      cutsceneCaption.textContent = 'БАБАХ! Величезна щука мало не перекинула човен і обірвала снасті!';
    }
    state.boss.depth = Math.max(0, Math.sin(p * Math.PI) * -0.2);
    state.boss.scale = 1 + Math.sin(p * Math.PI) * 0.42;
    state.boss.jawOpen = Math.sin(p * Math.PI);
    state.boss.x = W / 2 + Math.sin(p * Math.PI) * 58;
    state.boss.y = H * 0.54 - p * 310;
    state.boss.angle = -Math.PI / 2 + Math.sin(p * Math.PI * 2) * 0.25;
    // Almost capsized rock
    state.boat.tilt = Math.sin(p * Math.PI * 5) * 0.48 * (1 - p * 0.5);
    state.boat.x = W / 2 - Math.sin(p * Math.PI) * 42;
    state.boat.y = H * 0.59 + Math.sin(p * Math.PI * 3) * 14;
    if (Math.random() < dt * 20) {
      spawnSplash(state.boss.x, state.boss.y + 40, 2, 110, '#e0f7ff', 4);
    }
  }
  // Stage 3: Shotgun racked, oars grabbed, chase begins! (6.3 -> 8.6s)
  else if (t < TIMINGS.introEnd) {
    const p = (t - TIMINGS.introStage3End) / (TIMINGS.introEnd - TIMINGS.introStage3End);
    if (state.introStage < 4) {
      state.introStage = 4;
      SFX.reload();
      state.boss.scale = 1;
      state.boss.depth = 0;
      spawnPopup(state.boat.x, state.boat.y - 52, 'БЕРУ ПОМПУ!', '#fca5a5', 18);
      cutsceneCaption.textContent = '— Ах ти ж зубата! Я беру помпову, ти на весла — ЗА НЕЮ!';
    }
    state.boat.x += (W / 2 - state.boat.x) * dt * 6;
    state.boat.y += (H * 0.72 - state.boat.y) * dt * 6;
    state.boat.tilt *= 0.88;
    state.boat.oarPhase += dt * 10;
    state.scrollY += dt * 220 * p;
    state.boss.y = 190 - Math.sin(p * Math.PI) * 35;
    state.boss.x = W / 2 + Math.sin(p * Math.PI * 3) * 55;
    state.boss.angle = -Math.PI / 2 + Math.cos(p * Math.PI * 3) * 0.3;
    if (Math.random() < dt * 10) {
      spawnRipple(state.boat.x, state.boat.y + 26, 6, 34, 'rgba(255,255,255,0.45)', 2);
    }
  } else {
    startChase();
  }

  updateParticles(dt);
}

// =========================================================================
// GAMEPLAY UPDATE
// =========================================================================
function updateGameplay(dt) {
  state.time += dt;

  // Banner timer
  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) hideBanner();
  }

  // River scroll & progression
  const scrollSpeed =
    state.mode === 'chase'
      ? RIVER.scrollSpeedChase
      : state.mode === 'transition'
        ? RIVER.scrollSpeedTransition
        : RIVER.scrollSpeedBoss;
  state.scrollY += scrollSpeed * dt;

  if (state.mode === 'chase') {
    state.distance += scrollSpeed * dt;
    if (state.distance >= RIVER_LEN) {
      state.distance = RIVER_LEN;
      beginLakeTransition();
    }
  } else if (state.mode === 'transition') {
    state.transitionT += dt;
    state.lakeFactor = Math.min(1, state.transitionT / RIVER.transitionMorphDur);
    if (state.transitionT >= RIVER.transitionEndDur) {
      state.mode = 'boss';
      state.specialSpawnTimer = getNextSpecialSpawnDelay('boss');
      state.boss.active = true;
      state.boss.depth = 0;
      state.boss.state = 'swim';
      state.boss.stateT = 0;
      state.boss.didSummon = false;
      state.boss.attackCd = BOSS.bossFromTransitionAttackCd;
      SFX.roar();
      spawnSplash(state.boss.x, state.boss.y, 28, 220, '#e0f7ff', 6);
      showBanner('БИТВА З БОСОМ: ГІГАНТСЬКА ЩУКА!', 2.6);
      updateFireButtonVisibility();
    }
  }

  // Bank props scrolling
  if (state.lakeFactor < 0.98) {
    for (const p of state.bankProps) {
      p.y += scrollSpeed * dt;
    }
    state.bankProps = state.bankProps.filter((p) => p.y < H + 120);
    let topY = Infinity;
    for (const p of state.bankProps) if (p.y < topY) topY = p.y;
    if (topY > -40) addBankRow(topY - RIVER.bankRowStep);
  }

  updateBoat(dt);

  // Spawning during Level 1 River Chase
  if (state.mode === 'chase') {
    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      spawnObstacle();
      state.obstacleTimer = TIMINGS.obstacleIntervalBase + Math.random() * TIMINGS.obstacleIntervalRand;
    }
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const r = Math.random();
      if (r < 0.55) {
        spawnEnemy('pike');
      } else if (r < 0.85) {
        // Small perch pair
        spawnEnemy('perch');
        spawnEnemy('perch');
      } else {
        spawnEnemy('spitter');
      }
      const diff = getDifficultyConfig(state.difficulty);
      state.spawnTimer = (TIMINGS.spawnIntervalBase + Math.random() * TIMINGS.spawnIntervalRand) / diff.spawnRateMult;
    }
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0) {
      spawnPickup();
      state.pickupTimer = TIMINGS.pickupIntervalBase + Math.random() * TIMINGS.pickupIntervalRand;
    }
  }

  // Update Boss (both during chase and full lake fight)
  if (state.boss.active) {
    updateBoss(dt);
  }

  if (updateBullets(dt)) return;
  updateEnemyBullets(dt);
  updateEnemies(dt);
  updateObstacles(dt, scrollSpeed);
  updatePickups(dt);
  updateSpecialPickups(dt);
  updateParticles(dt);
  updateHUD();
}

// =========================================================================
// RIVER & FRAME RENDERING
// =========================================================================
function drawWaterAndBanks(targetCtx) {
  // Base water gradient (changes slightly richer/deeper at the lake!)
  const lf = state.lakeFactor;
  const waterGrad = targetCtx.createLinearGradient(0, 0, 0, H);
  if (lf < 0.5) {
    waterGrad.addColorStop(0, '#0f6c78');
    waterGrad.addColorStop(0.5, '#0e5a6b');
    waterGrad.addColorStop(1, '#0b4454');
  } else {
    waterGrad.addColorStop(0, '#0a4859');
    waterGrad.addColorStop(0.5, '#093e52');
    waterGrad.addColorStop(1, '#072f40');
  }
  targetCtx.fillStyle = waterGrad;
  targetCtx.fillRect(0, 0, W, H);

  // Subtle sunlit shimmer streaks flowing downward
  targetCtx.save();
  targetCtx.strokeStyle = 'rgba(186, 238, 255, 0.14)';
  targetCtx.lineWidth = 2.5;
  const streakOff = (state.scrollY * 1.15) % 90;
  for (let i = 0; i < 14; i++) {
    const sx = ((i * 73) % (W - 40)) + 20 + Math.sin(state.time * 1.6 + i) * 14;
    const sy = ((i * 97 + streakOff) % (H + 90)) - 45;
    targetCtx.beginPath();
    targetCtx.moveTo(sx, sy);
    targetCtx.quadraticCurveTo(sx + Math.sin(state.time * 2 + i) * 8, sy + 20, sx, sy + 38);
    targetCtx.stroke();
  }
  targetCtx.restore();

  // Lake subtle concentric depth rings in boss mode
  if (lf > 0.25) {
    targetCtx.save();
    targetCtx.globalAlpha = lf * 0.16;
    targetCtx.strokeStyle = '#67e8f9';
    targetCtx.lineWidth = 2;
    targetCtx.beginPath();
    targetCtx.ellipse(W / 2, H * 0.48, 200, 320, 0, 0, Math.PI * 2);
    targetCtx.stroke();
    targetCtx.beginPath();
    targetCtx.ellipse(W / 2, H * 0.48, 125, 210, 0, 0, Math.PI * 2);
    targetCtx.stroke();
    targetCtx.restore();
  }

  // River banks (fade away cleanly when opening into the lake)
  if (lf < 0.99) {
    targetCtx.save();
    // Left bank
    targetCtx.beginPath();
    targetCtx.moveTo(-60, 0);
    for (let y = 0; y <= H + 20; y += 26) {
      targetCtx.lineTo(getRiverBounds(y).left, y);
    }
    targetCtx.lineTo(-60, H + 20);
    targetCtx.closePath();
    targetCtx.fillStyle = '#3b7a3d';
    targetCtx.fill();
    targetCtx.lineWidth = 9;
    targetCtx.strokeStyle = '#b99c6b'; // sandy edge
    targetCtx.stroke();
    targetCtx.lineWidth = 3;
    targetCtx.strokeStyle = 'rgba(255,255,255,0.45)'; // bank foam
    targetCtx.stroke();

    // Right bank
    targetCtx.beginPath();
    targetCtx.moveTo(W + 60, 0);
    for (let y = 0; y <= H + 20; y += 26) {
      targetCtx.lineTo(getRiverBounds(y).right, y);
    }
    targetCtx.lineTo(W + 60, H + 20);
    targetCtx.closePath();
    targetCtx.fillStyle = '#3b7a3d';
    targetCtx.fill();
    targetCtx.lineWidth = 9;
    targetCtx.strokeStyle = '#b99c6b';
    targetCtx.stroke();
    targetCtx.lineWidth = 3;
    targetCtx.strokeStyle = 'rgba(255,255,255,0.45)';
    targetCtx.stroke();

    // Bank trees, reeds & rocks
    for (const p of state.bankProps) {
      const b = getRiverBounds(p.y);
      const px = p.side === 'left' ? b.left - p.inset : b.right + p.inset;
      if (px < -70 || px > W + 70) continue;
      targetCtx.save();
      targetCtx.translate(px, p.y);
      targetCtx.scale(p.scale, p.scale);
      if (p.type === 'pine' || p.type === 'willow') {
        targetCtx.fillStyle = 'rgba(0,0,0,0.22)';
        targetCtx.beginPath();
        targetCtx.ellipse(4, 6, 19, 15, 0, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = p.type === 'pine' ? '#1f5e2c' : '#4a8f3e';
        targetCtx.beginPath();
        targetCtx.arc(0, 0, 18, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = p.type === 'pine' ? '#2e7d3b' : '#65a34e';
        targetCtx.beginPath();
        targetCtx.arc(-4, -5, 11, 0, Math.PI * 2);
        targetCtx.fill();
      } else if (p.type === 'bush') {
        targetCtx.fillStyle = '#4d8b31';
        targetCtx.beginPath();
        targetCtx.arc(-5, 0, 9, 0, Math.PI * 2);
        targetCtx.arc(6, 2, 10, 0, Math.PI * 2);
        targetCtx.arc(0, -6, 9, 0, Math.PI * 2);
        targetCtx.fill();
      } else if (p.type === 'reed') {
        targetCtx.strokeStyle = '#a3e635';
        targetCtx.lineWidth = 2;
        for (let k = -1; k <= 1; k++) {
          targetCtx.beginPath();
          targetCtx.moveTo(k * 4, 8);
          targetCtx.lineTo(k * 6 + Math.sin(state.time * 3 + p.seed) * 2, -10);
          targetCtx.stroke();
        }
        targetCtx.fillStyle = '#78350f';
        targetCtx.beginPath();
        targetCtx.ellipse(Math.sin(state.time * 3 + p.seed) * 2, -8, 2.5, 5, 0, 0, Math.PI * 2);
        targetCtx.fill();
      } else if (p.type === 'rock') {
        targetCtx.fillStyle = '#64748b';
        targetCtx.beginPath();
        targetCtx.ellipse(0, 0, 11, 8, p.seed, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.fillStyle = '#94a3b8';
        targetCtx.beginPath();
        targetCtx.ellipse(-2, -2, 5, 3, p.seed, 0, Math.PI * 2);
        targetCtx.fill();
      } else {
        targetCtx.fillStyle = '#fde047';
        targetCtx.beginPath();
        targetCtx.arc(0, 0, 4, 0, Math.PI * 2);
        targetCtx.fill();
      }
      targetCtx.restore();
    }
    targetCtx.restore();
  }
}

function render() {
  ctx.save();
  if (state.shake > 0.2) {
    const sx = (Math.random() - 0.5) * state.shake * 1.6;
    const sy = (Math.random() - 0.5) * state.shake * 1.6;
    ctx.translate(sx, sy);
  }

  drawWaterAndBanks(ctx);
  drawBossTelegraphs(ctx);
  drawObstacles(ctx);
  drawPickups(ctx);
  drawSpecialPickups(ctx);
  // Draw underwater boss beneath the boat during dive/ambush!
  if (state.boss.active && state.boss.depth >= BOSS.surfaceDepthLimit) drawBoss(ctx);
  drawEnemies(ctx);
  drawEnemyBullets(ctx);
  drawBoatAndFishermen(ctx);
  if (state.boss.active && state.boss.depth < BOSS.surfaceDepthLimit) drawBoss(ctx);
  drawBulletsAndEffects(ctx);

  ctx.restore();
}

// =========================================================================
// MAIN LOOP
// =========================================================================
let lastTs = performance.now();
function loop(ts) {
  const rawDt = (ts - lastTs) / 1000;
  lastTs = ts;
  const dt = Math.min(Math.max(0, rawDt), MAX_DT);

  if (!state.paused) {
    if (state.hitStop > 0) {
      state.hitStop -= dt;
    } else if (state.mode === 'title') {
      state.time += dt;
      state.scrollY += RIVER.scrollSpeedTitle * dt;
      state.boat.oarPhase += dt * 4.5;
      state.boat.x = W / 2 + Math.sin(state.time * 0.9) * 55;
      state.boat.y = H * BOAT.titleYRatio + Math.sin(state.time * 1.6) * 10;
      state.boat.tilt = Math.cos(state.time * 0.9) * 0.09;
      state.boss.active = true;
      state.boss.x = W / 2 + Math.sin(state.time * 0.9 + 1.0) * 85;
      state.boss.y = H * 0.31 + Math.sin(state.time * 1.4) * 16;
      state.boss.angle = -Math.PI / 2 + Math.cos(state.time * 0.9 + 1.0) * 0.25;
      state.boss.tailPhase += dt * 7;
      state.boss.depth = 0.08;
      state.boss.scale = 1;
      state.boss.jawOpen = 0.25 + Math.sin(state.time * 2.5) * 0.15;
      for (const p of state.bankProps) p.y += RIVER.scrollSpeedTitle * dt;
      state.bankProps = state.bankProps.filter((p) => p.y < H + 120);
      let topY = Infinity;
      for (const p of state.bankProps) if (p.y < topY) topY = p.y;
      if (topY > -40) addBankRow(topY - RIVER.bankRowStep);
    } else if (state.mode === 'intro') {
      updateIntro(dt);
    } else if (state.mode === 'chase' || state.mode === 'transition' || state.mode === 'boss') {
      updateGameplay(dt);
    } else {
      updateParticles(dt);
    }
  }

  render();
  requestAnimationFrame(loop);
}

// =========================================================================
// PAUSE & AUTO-PAUSE
// =========================================================================
function isPlayableMode(mode) {
  return mode === 'chase' || mode === 'transition' || mode === 'boss' || mode === 'intro';
}

function setPaused(paused) {
  if (!isPlayableMode(state.mode)) return;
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

function togglePause() {
  setPaused(!state.paused);
}

function handleAutoPause() {
  if (isPlayableMode(state.mode) && !state.paused) {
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
  if (document.hidden) {
    handleAutoPause();
  }
});

window.addEventListener('blur', () => {
  handleAutoPause();
});

window.addEventListener('focus', () => {
  if (!state.paused) {
    SFX.resume();
  }
});

// Auto-pause when mobile device rotates into landscape (rotate overlay shown via CSS)
const landscapeQuery =
  typeof window.matchMedia === 'function'
    ? window.matchMedia('(orientation: landscape) and (pointer: coarse), (orientation: landscape) and (max-height: 560px) and (hover: none)')
    : null;

function checkMobileLandscape() {
  const isBlocked = Boolean(landscapeQuery && landscapeQuery.matches);
  if (rotateOverlay) {
    rotateOverlay.setAttribute('aria-hidden', isBlocked ? 'false' : 'true');
  }
  if (isBlocked && isPlayableMode(state.mode) && !state.paused) {
    handleAutoPause();
  }
}

if (landscapeQuery) {
  if (typeof landscapeQuery.addEventListener === 'function') {
    landscapeQuery.addEventListener('change', checkMobileLandscape);
  } else if (typeof landscapeQuery.addListener === 'function') {
    landscapeQuery.addListener(checkMobileLandscape);
  }
}
window.addEventListener('orientationchange', checkMobileLandscape);
window.addEventListener('resize', checkMobileLandscape);

// =========================================================================
// INPUT HANDLERS (Desktop Keyboard/Mouse + Multi-touch Android)
// =========================================================================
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
      updateFireButtonVisibility();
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
    updateFireButtonVisibility();
    // Recover seamlessly if a prior primary boatPointerId was lost without firing pointerup
    if (!pointer.draggingBoat || (e.isPrimary && e.pointerId !== pointer.boatPointerId)) {
      pointer.x = pos.x;
      pointer.y = pos.y;
      pointer.active = true;
      pointer.draggingBoat = true;
      pointer.boatPointerId = e.pointerId;
      pointer.dragOffsetX = state.boat.x - pos.x;
      pointer.dragOffsetY = state.boat.y - pos.y;
      // Keep boat comfortably above thumb on narrow phones if dragged directly
      if (Math.hypot(pointer.dragOffsetX, pointer.dragOffsetY) > BOAT.dragThumbResetDist) {
        pointer.dragOffsetX = 0;
        pointer.dragOffsetY = BOAT.dragThumbOffsetY;
      }
    } else if (!state.paused && (state.mode === 'chase' || state.mode === 'boss')) {
      // Second-finger tap fires 1 shot (with 0.12s buffer) without conflicting with boat dragging
      requestFireShot(getAutoAimAngle());
    }
  } else {
    if (e.button !== 0) return;
    state.isTouch = false;
    updateFireButtonVisibility();
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.down = true;
    pointer.downId = e.pointerId;
    pointer.active = true;
    if (!state.paused && (state.mode === 'chase' || state.mode === 'boss')) {
      // Desktop LMB click fires 1 shot toward cursor with 0.12s input buffer (hold only auto-fires during active "Картеч")
      state.boat.gunAngle = Math.atan2(pos.y - (state.boat.y + WEAPON.gunOffsetY), pos.x - state.boat.x);
      requestFireShot(state.boat.gunAngle);
    }
  }
});

// Track pointermove on window for smooth continuous boat steering and desktop aim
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
  if (!state.paused && (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')) {
    if (state.mode === 'chase' || state.mode === 'boss') triggerDash();
  }
  if (!state.paused && e.code === 'KeyR' && (state.mode === 'chase' || state.mode === 'boss')) {
    startReload();
  }
  if (!state.paused && e.code === 'KeyE' && (state.mode === 'chase' || state.mode === 'boss')) {
    activateSpecial();
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    togglePause();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

// Difficulty selector buttons
for (const btn of diffButtons) {
  btn.addEventListener('click', () => {
    setDifficulty(btn.dataset.difficulty);
    resetToMenu();
    syncDifficultyUI();
  });
}

// UI Buttons
btnPlay.addEventListener('click', startIntro);
btnStartBoss.addEventListener('click', startBossDirectly);
btnSkipIntro.addEventListener('click', startChase);
btnPause.addEventListener('click', togglePause);
btnResume.addEventListener('click', () => setPaused(false));
btnRestartPause.addEventListener('click', startIntro);
btnMenuPause.addEventListener('click', goToMenu);
btnRetry.addEventListener('click', () => (state.fromBossShortcut ? startBossDirectly() : startIntro()));
btnRetryBoss.addEventListener('click', startBossDirectly);
btnMenuEnd.addEventListener('click', goToMenu);

btnFullscreen.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', syncFullscreenButton);
document.addEventListener('webkitfullscreenchange', syncFullscreenButton);

btnMute.addEventListener('click', () => {
  const muted = SFX.setMuted(!SFX.muted);
  btnMute.textContent = muted ? '🔇' : '🔊';
});

btnReload.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (!state.paused) startReload();
});

btnSpecial.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  SFX.init();
  if (!btnSpecial.disabled && !state.paused && (state.mode === 'chase' || state.mode === 'boss')) {
    btnSpecial.classList.add('is-pressed');
    activateSpecial();
  }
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
  if (!state.paused && (state.mode === 'chase' || state.mode === 'boss')) {
    triggerDash();
  }
});

// Initialize cleanly in menu
goToMenu();
syncDifficultyUI();
syncFullscreenButton();
checkMobileLandscape();
requestAnimationFrame(loop);
