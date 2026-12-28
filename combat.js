import {
  W,
  H,
  BOAT,
  WEAPON,
  ENEMIES,
  OBSTACLES,
  PICKUPS,
  BOSS,
  TIMINGS,
  getDifficultyConfig
} from './config.js';
import {
  state,
  keys,
  pointer,
  getRiverBounds,
  spawnPopup,
  spawnRipple,
  spawnSplash
} from './state.js';
import { SFX } from './audio.js';

const callbacks = {
  onHudChange: () => {},
  onEnd: () => {},
  onBanner: () => {}
};

export function setCombatCallbacks({ onHudChange, onEnd, onBanner } = {}) {
  if (typeof onHudChange === 'function') callbacks.onHudChange = onHudChange;
  if (typeof onEnd === 'function') callbacks.onEnd = onEnd;
  if (typeof onBanner === 'function') callbacks.onBanner = onBanner;
}

// =========================================================================
// COMBAT ACTIONS
// =========================================================================
export function startReload() {
  const b = state.boat;
  if (b.reloading || b.ammo >= WEAPON.magSize) return;
  b.reloading = true;
  b.reloadTimer = b.boostTimer > 0 ? WEAPON.boostReloadDur : b.reloadDur;
  SFX.reload();
  spawnPopup(b.x, b.y - 42, 'ЗАРЯД...', '#fde68a', 13);
}

export function triggerDash() {
  const b = state.boat;
  if (b.dashCd > 0 || b.dashTimer > 0) return;
  let dx = 0;
  let dy = 0;
  if (keys['ArrowLeft'] || keys['KeyA']) dx -= 1;
  if (keys['ArrowRight'] || keys['KeyD']) dx += 1;
  if (keys['ArrowUp'] || keys['KeyW']) dy -= 1;
  if (keys['ArrowDown'] || keys['KeyS']) dy += 1;
  if (dx === 0 && dy === 0) {
    if (Math.abs(b.vx) > 20 || Math.abs(b.vy) > 20) {
      dx = b.vx;
      dy = b.vy;
    } else {
      dx = 0;
      dy = -1;
    }
  }
  const len = Math.hypot(dx, dy) || 1;
  b.dashDirX = dx / len;
  b.dashDirY = dy / len;
  b.dashTimer = BOAT.dashDur;
  b.dashCd = BOAT.dashCd;
  b.invuln = Math.max(b.invuln, BOAT.dashInvuln);
  SFX.dash();
  spawnSplash(b.x, b.y + 18, 14, 150, '#e0f7ff', 4.5);
  spawnPopup(b.x, b.y - 40, 'РИВОК!', '#67e8f9', 14);
}

export function getAutoAimAngle() {
  const b = state.boat;
  let best = null;
  let bestDist = Infinity;

  // Prioritize nearby attacking fish
  for (const e of state.enemies) {
    if (e.y < -10 || e.y > H) continue;
    const d = Math.hypot(e.x - b.x, e.y - b.y);
    if (d < bestDist && d < WEAPON.autoAimMaxDist) {
      bestDist = d;
      best = { x: e.x, y: e.y };
    }
  }

  // Or shoot the boss if visible and above water
  if (
    state.boss.active &&
    state.boss.depth < BOSS.surfaceDepthLimit &&
    state.boss.y > 0 &&
    state.boss.y < H - 40
  ) {
    const bd = Math.hypot(state.boss.x - b.x, state.boss.y - b.y);
    if (!best || (state.mode === 'boss' && bestDist > WEAPON.autoAimBossPriorityEnemyDist) || bd < WEAPON.autoAimBossDist) {
      best = { x: state.boss.x, y: state.boss.y };
    }
  }

  if (best) {
    return Math.atan2(best.y - (b.y - 16), best.x - b.x);
  }
  return -Math.PI / 2;
}

export function fireShotgun(forceAngle = null) {
  const b = state.boat;
  if (b.fireCd > 0 || b.reloading) return false;
  if (b.ammo <= 0) {
    startReload();
    return false;
  }

  const angle = forceAngle !== null ? forceAngle : b.gunAngle;
  const isBoost = b.boostTimer > 0;
  const pellets = isBoost ? WEAPON.boostPellets : WEAPON.pelletsPerShot;
  const spread = isBoost ? WEAPON.boostSpread : 0;
  const dmg = isBoost ? WEAPON.boostPelletDmg : WEAPON.bulletDamage;
  const speed = isBoost ? WEAPON.boostPelletSpeed : WEAPON.pelletSpeed;

  const muzzleX = b.x + Math.cos(angle) * WEAPON.muzzleOffset;
  const muzzleY = b.y + WEAPON.gunOffsetY + Math.sin(angle) * WEAPON.muzzleOffset;

  for (let i = 0; i < pellets; i++) {
    const t = pellets === 1 ? 0 : i / (pellets - 1) - 0.5;
    const jitter = pellets === 1 ? 0 : (Math.random() - 0.5) * 0.045;
    const a = angle + t * spread + jitter;
    state.bullets.push({
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      r: isBoost ? WEAPON.boostPelletRadius : WEAPON.pelletRadius,
      dmg,
      life: WEAPON.pelletLife,
      boost: isBoost
    });
  }

  // Eject spinning red shotgun shell
  const ejAngle = angle + Math.PI / 2 + (Math.random() - 0.5) * 0.3;
  state.shells.push({
    x: b.x + Math.cos(angle) * 8,
    y: b.y + WEAPON.gunOffsetY + Math.sin(angle) * 8,
    vx: Math.cos(ejAngle) * (80 + Math.random() * 45),
    vy: Math.sin(ejAngle) * (60 + Math.random() * 35) - 40,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() > 0.5 ? 1 : -1) * 14,
    life: 0.55
  });

  // Gunsmoke puffs
  for (let i = 0; i < 4; i++) {
    const a = angle + (Math.random() - 0.5) * 0.7;
    state.particles.push({
      x: muzzleX,
      y: muzzleY,
      vx: Math.cos(a) * (40 + Math.random() * 60),
      vy: Math.sin(a) * (40 + Math.random() * 60),
      r: 5 + Math.random() * 5,
      color: isBoost ? '#fef08a' : 'rgba(240,245,250,0.8)',
      life: 0,
      dur: 0.25 + Math.random() * 0.15,
      gravity: -30
    });
  }

  b.ammo -= 1;
  b.fireCd = isBoost ? WEAPON.boostFireCd : WEAPON.fireCooldown;
  b.recoil = 1;
  b.pumpAnim = 1;
  b.muzzleTimer = WEAPON.muzzleTimer;
  state.shake = Math.max(state.shake, isBoost ? WEAPON.boostShake : WEAPON.shake);
  SFX.shotgun(isBoost);

  if (b.ammo <= 0) {
    startReload();
  }
  return true;
}

export function damageBoat(amount = 1, sourceText = '') {
  const b = state.boat;
  if (b.invuln > 0 || state.mode === 'victory' || state.mode === 'gameover') return;
  b.hp = Math.max(0, b.hp - amount);
  b.invuln = BOAT.hurtInvuln;
  state.shake = Math.max(state.shake, 11);
  state.flashAlpha = 0.38;
  SFX.hurt();
  spawnSplash(b.x, b.y, 18, 175, '#fca5a5', 5);
  spawnPopup(b.x, b.y - 44, sourceText || `-${amount} ❤️`, '#fda4af', 18);
  callbacks.onHudChange();
  if (b.hp <= 0) {
    callbacks.onEnd(false);
  }
}

// =========================================================================
// OBSTACLE & PICKUP SPAWNERS
// =========================================================================
export function spawnObstacle() {
  const bounds = getRiverBounds(0);
  const pad = 42;
  const width = Math.max(80, bounds.right - bounds.left - pad * 2);
  const x = bounds.left + pad + Math.random() * width;
  const roll = Math.random();

  if (roll < OBSTACLES.logRoll) {
    state.obstacles.push({
      type: 'log',
      x,
      y: -45,
      w: OBSTACLES.logMinW + Math.random() * OBSTACLES.logRandW,
      h: OBSTACLES.logH,
      r: OBSTACLES.logRadius,
      rot: (Math.random() - 0.5) * 0.35,
      hp: OBSTACLES.logHp,
      destructible: true
    });
  } else if (roll < OBSTACLES.rockRoll) {
    state.obstacles.push({
      type: 'rock',
      x,
      y: -45,
      w: OBSTACLES.rockW,
      h: OBSTACLES.rockH,
      r: OBSTACLES.rockRadius,
      rot: Math.random() * Math.PI,
      hp: 999,
      destructible: false
    });
  } else {
    state.obstacles.push({
      type: 'whirl',
      x,
      y: -45,
      w: 78,
      h: 78,
      r: OBSTACLES.whirlRadius,
      rot: 0,
      hp: 999,
      destructible: false
    });
  }
}

export function spawnPickup(x = null, y = -30, forceType = null) {
  const bounds = getRiverBounds(Math.max(40, y));
  const px = x !== null ? x : bounds.left + 48 + Math.random() * Math.max(60, bounds.right - bounds.left - 96);
  const type = forceType || (state.boat.hp < state.boat.maxHp && Math.random() < PICKUPS.healChanceWhenHurt ? 'heal' : 'boost');
  state.pickups.push({ type, x: px, y, vy: PICKUPS.vyChase, r: PICKUPS.r, bob: Math.random() * 6 });
}

// =========================================================================
// UPDATES
// =========================================================================
export function updateBoat(dt) {
  const b = state.boat;

  if (b.invuln > 0) b.invuln -= dt;
  if (b.fireCd > 0) b.fireCd -= dt;
  if (b.pumpAnim > 0) b.pumpAnim = Math.max(0, b.pumpAnim - dt * 3.8);
  if (b.recoil > 0) b.recoil = Math.max(0, b.recoil - dt * 6);
  if (b.muzzleTimer > 0) b.muzzleTimer -= dt;
  if (b.dashCd > 0) b.dashCd = Math.max(0, b.dashCd - dt);
  if (b.boostTimer > 0) b.boostTimer = Math.max(0, b.boostTimer - dt);

  if (b.reloading) {
    b.reloadTimer -= dt;
    if (b.reloadTimer <= 0) {
      b.reloading = false;
      b.ammo = WEAPON.magSize;
      SFX.reload();
    }
  }

  // Boat movement
  if (b.dashTimer > 0) {
    b.dashTimer -= dt;
    b.vx = b.dashDirX * BOAT.dashSpeed;
    b.vy = b.dashDirY * BOAT.dashSpeed;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (Math.random() < 0.7) {
      spawnRipple(b.x, b.y + 18, 6, 36, 'rgba(186,230,253,0.65)', 2.5);
    }
  } else if (pointer.draggingBoat) {
    const tx = pointer.x + pointer.dragOffsetX;
    const ty = pointer.y + pointer.dragOffsetY;
    b.vx = (tx - b.x) * BOAT.dragVelScale;
    b.vy = (ty - b.y) * BOAT.dragVelScale;
    b.x += (tx - b.x) * Math.min(1, dt * BOAT.dragLerp);
    b.y += (ty - b.y) * Math.min(1, dt * BOAT.dragLerp);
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
    b.vx += (mx * BOAT.speed - b.vx) * Math.min(1, dt * BOAT.accelLerp);
    b.vy += (my * BOAT.speed - b.vy) * Math.min(1, dt * BOAT.accelLerp);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }

  // Clamp boat inside river/lake banks
  const bounds = getRiverBounds(b.y);
  const boatPad = state.lakeFactor > 0.8 ? BOAT.padLake : BOAT.padRiver;
  b.x = Math.max(
    Math.max(boatPad, bounds.left + boatPad),
    Math.min(Math.min(W - boatPad, bounds.right - boatPad), b.x)
  );
  const minY = state.mode === 'boss' ? BOAT.minYBoss : BOAT.minYChase;
  b.y = Math.max(minY, Math.min(H - BOAT.maxYBottomPad, b.y));

  // Dynamic tilt & rowing cadence
  const targetTilt = Math.max(-BOAT.maxTilt, Math.min(BOAT.maxTilt, b.vx * BOAT.tiltFactor));
  b.tilt += (targetTilt - b.tilt) * Math.min(1, dt * BOAT.tiltLerp);
  b.oarPhase += dt * (5.8 + Math.hypot(b.vx, b.vy) * 0.015);

  if (Math.random() < dt * 11) {
    spawnRipple(b.x + (Math.random() - 0.5) * 10, b.y + 30, 5, 28, 'rgba(255,255,255,0.42)', 1.8);
  }

  // Aiming only — v2.1a firing is strictly edge-triggered via pointerdown handlers
  if (!state.isTouch && pointer.active && !pointer.draggingBoat && pointer.moved) {
    b.gunAngle = Math.atan2(pointer.y - (b.y + WEAPON.gunOffsetY), pointer.x - b.x);
  } else {
    b.gunAngle = getAutoAimAngle();
  }
}

export function updateBullets(dt) {
  const diff = getDifficultyConfig(state.difficulty);
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const bul = state.bullets[i];
    bul.x += bul.vx * dt;
    bul.y += bul.vy * dt;
    bul.life -= dt;
    let remove = bul.life <= 0 || bul.x < -30 || bul.x > W + 30 || bul.y < -30 || bul.y > H + 30;

    // Hit enemies
    if (!remove) {
      for (let j = state.enemies.length - 1; j >= 0; j--) {
        const e = state.enemies[j];
        if (Math.hypot(bul.x - e.x, bul.y - e.y) < e.r + bul.r + 3) {
          e.hp -= bul.dmg;
          e.hurt = 0.14;
          remove = true;
          SFX.hit();
          spawnSplash(bul.x, bul.y, 4, 80, '#bae6fd', 2.8);
          if (e.hp <= 0) {
            state.score += e.score;
            state.kills += 1;
            SFX.fishDie();
            spawnSplash(e.x, e.y, 12, 130, '#e0f7ff', 4.2);
            spawnPopup(e.x, e.y, `+${e.score}`, '#fef08a', 14);
            const dropChance = state.mode === 'boss' ? ENEMIES.dropChanceBoss : ENEMIES.dropChanceChase;
            if (Math.random() < dropChance) {
              spawnPickup(e.x, e.y);
            }
            state.enemies.splice(j, 1);
          } else {
            // Light knockback for small enemies along bullet direction, clamped inside river/arena
            let kx = bul.vx;
            let ky = bul.vy;
            let kLen = Math.hypot(kx, ky);
            if (kLen < 0.001) {
              kx = e.x - state.boat.x;
              ky = e.y - state.boat.y;
              kLen = Math.hypot(kx, ky);
            }
            if (kLen < 0.001) {
              kx = 0;
              ky = -1;
              kLen = 1;
            }
            e.x += (kx / kLen) * WEAPON.smallEnemyKnockback;
            e.y += (ky / kLen) * WEAPON.smallEnemyKnockback;
            const clampedY = Math.max(16, Math.min(H - 60, e.y));
            const eBounds = getRiverBounds(clampedY);
            const padX = e.r + 10;
            const minX = Math.max(padX, eBounds.left + padX);
            const maxX = Math.min(W - padX, eBounds.right - padX);
            e.x = Math.max(minX, Math.min(maxX, e.x));
            e.y = clampedY;
          }
          break;
        }
      }
    }

    // Hit destructible logs
    if (!remove) {
      for (let j = state.obstacles.length - 1; j >= 0; j--) {
        const o = state.obstacles[j];
        if (o.destructible && Math.hypot(bul.x - o.x, bul.y - o.y) < o.r + 12) {
          o.hp -= bul.dmg;
          remove = true;
          spawnSplash(bul.x, bul.y, 4, 70, '#a16207', 3);
          if (o.hp <= 0) {
            state.score += OBSTACLES.logScore;
            spawnSplash(o.x, o.y, 12, 120, '#d97706', 4.5);
            spawnPopup(o.x, o.y, `ТРІСКИ! +${OBSTACLES.logScore}`, '#fcd34d', 13);
            state.obstacles.splice(j, 1);
          }
          break;
        }
      }
    }

    // Hit Boss (when above water! No knockback on boss in v2.1a)
    if (!remove && state.boss.active && state.boss.depth < BOSS.surfaceDepthLimit && state.mode !== 'transition') {
      const hitR = state.boss.state === 'stunned' ? BOSS.hitRadiusStunned : BOSS.hitRadius;
      if (Math.hypot(bul.x - state.boss.x, bul.y - state.boss.y) < hitR * state.boss.scale) {
        remove = true;
        const mult =
          state.mode === 'chase'
            ? BOSS.chaseDmgMult
            : state.boss.state === 'stunned'
              ? diff.stunDmgMult
              : 1;
        const actualDmg = Math.max(BOSS.minHitDmg, bul.dmg * mult);
        // Gate boss HP during river chase according to active difficulty floor
        const minHp = state.mode === 'chase' ? Math.round(state.boss.maxHp * diff.riverBossHpFloor) : 0;
        state.boss.hp = Math.max(minHp, state.boss.hp - actualDmg);
        state.boss.hurtFlash = 0.12;
        state.score += Math.round(actualDmg);
        SFX.hit();
        spawnSplash(bul.x, bul.y, 4, 95, '#fecdd3', 3);

        // Check boss phase transitions
        if (state.mode === 'boss') {
          const pct = state.boss.hp / state.boss.maxHp;
          if (state.boss.phase === 1 && pct <= BOSS.phase2Threshold) {
            state.boss.phase = 2;
            state.hitStop = TIMINGS.hitStopPhase2;
            state.shake = 14;
            SFX.roar();
            callbacks.onBanner('ФАЗА 2: ЩУКА ЛЮТУЄ! БІЛЬШЕ РИБ!', 2.2);
            spawnPopup(state.boss.x, state.boss.y - 35, 'ЛЮТЬ!', '#fb923c', 22);
          } else if (state.boss.phase === 2 && pct <= BOSS.phase3Threshold) {
            state.boss.phase = 3;
            state.hitStop = TIMINGS.hitStopPhase3;
            state.shake = 18;
            SFX.roar();
            callbacks.onBanner('ФАЗА 3: ОСТАННІЙ ШАЛЕНИЙ БІЙ!', 2.4);
            spawnPopup(state.boss.x, state.boss.y - 35, 'ШАЛЕНСТВО!', '#f43f5e', 24);
          } else if (state.boss.hp <= 0) {
            state.score += BOSS.killBonusScore;
            state.boss.active = false;
            state.enemies = [];
            state.enemyBullets = [];
            spawnSplash(state.boss.x, state.boss.y, 55, 290, '#e0f7ff', 7);
            spawnSplash(state.boss.x, state.boss.y, 26, 200, '#fde047', 5);
            state.bullets.splice(i, 1);
            callbacks.onEnd(true);
            return true;
          }
        }
      }
    }

    if (remove) state.bullets.splice(i, 1);
  }
  return false;
}

export function updateEnemyBullets(dt) {
  const b = state.boat;
  for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
    const eb = state.enemyBullets[i];
    eb.x += eb.vx * dt;
    eb.y += eb.vy * dt;
    if (eb.rotSpeed) eb.rot = (eb.rot || 0) + eb.rotSpeed * dt;
    eb.life -= dt;
    if (eb.life <= 0 || eb.x < -60 || eb.x > W + 60 || eb.y < -60 || eb.y > H + 60) {
      state.enemyBullets.splice(i, 1);
      continue;
    }
    if (Math.hypot(eb.x - b.x, eb.y - b.y) < eb.r + BOAT.hitRadiusProjectile) {
      damageBoat(1, eb.type === 'wave' ? 'ХВИЛЯ!' : eb.type === 'log' ? 'КОРЧ!' : 'ПЛЮВОК!');
      state.enemyBullets.splice(i, 1);
    }
  }
}

export function updateObstacles(dt, scrollSpeed) {
  const b = state.boat;
  for (let i = state.obstacles.length - 1; i >= 0; i--) {
    const o = state.obstacles[i];
    o.y += scrollSpeed * dt;
    if (o.type === 'whirl') o.rot += dt * OBSTACLES.whirlRotSpeed;

    const dist = Math.hypot(o.x - b.x, o.y - b.y);
    if (o.type === 'whirl') {
      const pullRadius = o.r + OBSTACLES.whirlPullExtra;
      if (dist < pullRadius) {
        const pull = (1 - dist / pullRadius) * OBSTACLES.whirlPullStrength * dt;
        const a = Math.atan2(o.y - b.y, o.x - b.x);
        b.x += Math.cos(a) * pull;
        b.y += Math.sin(a) * pull;
      }
    } else if (dist < o.r + BOAT.hitRadiusObstacle) {
      damageBoat(1, o.type === 'rock' ? 'КАМІНЬ!' : 'КОЛОДА!');
      // Gently push boat away
      const a = Math.atan2(b.y - o.y, b.x - o.x);
      b.x += Math.cos(a) * 24;
      b.y += Math.sin(a) * 14;
    }

    if (o.y > H + 90) state.obstacles.splice(i, 1);
  }
}

export function updatePickups(dt) {
  const b = state.boat;
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const p = state.pickups[i];
    p.y += (state.mode === 'boss' ? PICKUPS.vyBoss : p.vy) * dt;
    p.bob += dt * 5;
    if (Math.hypot(p.x - b.x, p.y - b.y) < p.r + BOAT.pickupRadius) {
      SFX.pickup();
      if (p.type === 'heal') {
        if (b.hp < b.maxHp) b.hp += 1;
        else state.score += PICKUPS.fullHpBonusScore;
        spawnPopup(p.x, p.y, '+1 ЖИТТЯ ❤️', '#86efac', 16);
      } else {
        b.boostTimer = WEAPON.boostDur;
        b.ammo = WEAPON.magSize;
        b.reloading = false;
        spawnPopup(p.x, p.y, 'СУПЕР-ЗАЛП! 🔥', '#fde047', 16);
      }
      state.pickups.splice(i, 1);
      continue;
    }
    if (p.y > H + 60) state.pickups.splice(i, 1);
  }
}

export function updateParticles(dt) {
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
  for (let i = state.shells.length - 1; i >= 0; i--) {
    const s = state.shells[i];
    s.life -= dt;
    s.vy += 260 * dt;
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
// RENDERING
// =========================================================================
export function drawObstacles(ctx) {
  for (const o of state.obstacles) {
    ctx.save();
    ctx.translate(o.x, o.y);
    if (o.type === 'whirl') {
      ctx.rotate(o.rot);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 3;
      for (let arm = 0; arm < 3; arm++) {
        ctx.beginPath();
        ctx.arc(0, 0, 12 + arm * 9, arm * 1.4, arm * 1.4 + 2.3);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(4, 30, 42, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.type === 'rock') {
      // White water foam around boulder
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 2, 27 + Math.sin(state.time * 6 + o.x) * 2, 23, o.rot, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(0, 0, 23, 19, o.rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.ellipse(-4, -4, 14, 10, o.rot, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(-7, -7, 6, 4, o.rot, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Floating log (destructible!)
      ctx.rotate(o.rot);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-o.w / 2 - 4, -o.h / 2 - 3, o.w + 8, o.h + 6, 12);
      ctx.stroke();
      ctx.fillStyle = '#6b3e1f';
      ctx.beginPath();
      ctx.roundRect(-o.w / 2, -o.h / 2, o.w, o.h, 10);
      ctx.fill();
      ctx.fillStyle = '#8d5524';
      ctx.fillRect(-o.w / 2 + 8, -o.h / 2 + 4, o.w - 16, 6);
      ctx.fillStyle = '#d4a373';
      ctx.beginPath();
      ctx.ellipse(-o.w / 2 + 5, 0, 4, o.h / 2 - 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawPickups(ctx) {
  for (const p of state.pickups) {
    ctx.save();
    ctx.translate(p.x, p.y + Math.sin(p.bob) * 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 21 + Math.sin(p.bob * 1.3) * 2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = p.type === 'heal' ? '#16a34a' : '#d97706';
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-15, -15, 30, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.type === 'heal' ? '+' : '⚡', 0, 1);
    ctx.restore();
  }
}

export function drawEnemyBullets(ctx) {
  for (const eb of state.enemyBullets) {
    ctx.save();
    ctx.translate(eb.x, eb.y);
    if (eb.type === 'wave') {
      const a = Math.atan2(eb.vy, eb.vx);
      ctx.rotate(a);
      ctx.fillStyle = 'rgba(224, 247, 255, 0.9)';
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(-6, 0, 16, -0.95, 0.95);
      ctx.quadraticCurveTo(0, 0, -6 + Math.cos(-0.95) * 16, Math.sin(-0.95) * 16);
      ctx.fill();
      ctx.stroke();
    } else if (eb.type === 'log') {
      ctx.rotate(eb.rot || 0);
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-22, -7, 44, 14, 6);
      ctx.fill();
      ctx.stroke();
    } else {
      // Spitter bubble projectile
      ctx.fillStyle = '#a3e635';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, eb.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawBoatAndFishermen(ctx) {
  const b = state.boat;
  // Invulnerability blink
  if (b.invuln > 0 && Math.floor(b.invuln * 14) % 2 === 0 && b.dashTimer <= 0) return;

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.tilt);

  const isIntroCalm = state.mode === 'intro' && state.introT < TIMINGS.introStage3End;

  // Dash aura
  if (b.dashTimer > 0) {
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 2, 34, 48, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Water shadow
  ctx.fillStyle = 'rgba(0, 18, 28, 0.34)';
  ctx.beginPath();
  ctx.ellipse(5, 8, 27, 42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated Oars (Rowing Fisherman in the back!)
  if (!isIntroCalm) {
    const swing = Math.sin(b.oarPhase) * 0.52;
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(side * 19, 14);
      ctx.rotate(side * swing);
      ctx.strokeStyle = '#d4a373';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(side * 34, 8);
      ctx.stroke();
      ctx.fillStyle = '#a47148';
      ctx.beginPath();
      ctx.ellipse(side * 38, 9, 9, 4.5, 0.25 * side, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  } else {
    // Intro fishing rods sticking out peacefully!
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, -12);
    ctx.quadraticCurveTo(-52, -32, -74, -18);
    ctx.moveTo(16, -12);
    ctx.quadraticCurveTo(54, -32, 78, -22);
    ctx.stroke();
    // Bobbers
    if (state.introT < 4.35) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-74, -18 + Math.sin(state.time * 4) * 2, 4, 0, Math.PI * 2);
      ctx.arc(78, -22 + Math.cos(state.time * 4) * 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Wooden Rowboat Hull
  ctx.fillStyle = '#8b4513';
  ctx.strokeStyle = '#4a250a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -44); // bow
  ctx.quadraticCurveTo(26, -18, 24, 30);
  ctx.quadraticCurveTo(0, 42, -24, 30);
  ctx.quadraticCurveTo(-26, -18, 0, -44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner deck
  ctx.fillStyle = '#b06d38';
  ctx.beginPath();
  ctx.moveTo(0, -35);
  ctx.quadraticCurveTo(19, -14, 17, 25);
  ctx.quadraticCurveTo(0, 34, -17, 25);
  ctx.quadraticCurveTo(-19, -14, 0, -35);
  ctx.closePath();
  ctx.fill();

  // Wooden benches
  ctx.fillStyle = '#7c3f16';
  ctx.fillRect(-18, -8, 36, 9);
  ctx.fillRect(-17, 13, 34, 9);

  // Fisherman 1 (Oarsman in the stern — blue cap & yellow vest)
  ctx.save();
  ctx.translate(0, 17);
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f5d0a9';
  ctx.beginPath();
  ctx.arc(0, -2, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2563eb'; // blue hat
  ctx.beginPath();
  ctx.arc(0, -3, 7.8, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();
  ctx.fillRect(-8, -3, 16, 3);
  ctx.restore();

  // Fisherman 2 (Shooter in the bow — red plaid vest, straw/camo hat, pump shotgun!)
  ctx.save();
  ctx.translate(0, -14);
  // Rotate torso/shotgun toward aim
  const localAim = isIntroCalm ? -Math.PI / 2 : b.gunAngle - b.tilt;
  ctx.rotate(localAim + Math.PI / 2);

  // Shoulders
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!isIntroCalm) {
    // Pump-action Shotgun with recoil & pump rack slide!
    const recoilY = b.recoil * 6;
    const pumpSlide = Math.sin(b.pumpAnim * Math.PI) * 5;
    ctx.save();
    ctx.translate(7, recoilY);
    // Wooden stock
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-3.5, -2, 7, 15);
    // Steel barrel
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-2.5, -28, 5, 28);
    // Pump forend
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-3.8, -17 + pumpSlide, 7.6, 9);

    // Muzzle flash!
    if (b.muzzleTimer > 0) {
      ctx.fillStyle = b.boostTimer > 0 ? '#fde047' : '#fef08a';
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(-11, -46);
      ctx.lineTo(-3, -40);
      ctx.lineTo(0, -54);
      ctx.lineTo(4, -40);
      ctx.lineTo(12, -46);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Head & fishing hat
  ctx.fillStyle = '#f5d0a9';
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d97706'; // wide hat brim
  ctx.beginPath();
  ctx.ellipse(0, -1, 11, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.arc(0, -1, 6.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

export function drawBulletsAndEffects(ctx) {
  // Ripples
  for (const r of state.ripples) {
    const p = r.life / r.dur;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.lineW;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r + (r.maxR - r.r) * p, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Shotgun pellets
  for (const bul of state.bullets) {
    ctx.save();
    ctx.fillStyle = bul.boost ? '#fde047' : '#fef9c3';
    ctx.shadowColor = bul.boost ? '#f59e0b' : '#ffffff';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(bul.x, bul.y, bul.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Spinning ejected red shotgun shells
  for (const s of state.shells) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.globalAlpha = Math.min(1, s.life * 2.5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-2.5, -5, 5, 10);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-2.5, 2, 5, 3);
    ctx.restore();
  }

  // Splash / smoke particles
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

  // Desktop subtle crosshair
  if (!state.isTouch && pointer.active && !pointer.draggingBoat && (state.mode === 'chase' || state.mode === 'boss')) {
    ctx.save();
    ctx.translate(pointer.x, pointer.y);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.moveTo(-17, 0);
    ctx.lineTo(-8, 0);
    ctx.moveTo(8, 0);
    ctx.lineTo(17, 0);
    ctx.moveTo(0, -17);
    ctx.lineTo(0, -8);
    ctx.moveTo(0, 8);
    ctx.lineTo(0, 17);
    ctx.stroke();
    ctx.restore();
  }

  // Floating comic popups
  for (const pop of state.popups) {
    const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${pop.size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  // Screen damage/flash overlay
  if (state.flashAlpha > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${state.flashAlpha})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}
