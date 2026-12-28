import { W, H, BOAT, ENEMIES, BOSS, getDifficultyConfig } from './config.js';
import {
  state,
  getRiverBounds,
  spawnPopup,
  spawnRipple,
  spawnSplash
} from './state.js';
import { SFX } from './audio.js';
import { damageBoat } from './combat.js';

// =========================================================================
// ENEMY SPAWNER & UPDATE (4 enemy types)
// =========================================================================
export function spawnEnemy(type, x = null, y = -38) {
  const diff = getDifficultyConfig(state.difficulty);
  const spd = diff.speedMult;
  const bounds = getRiverBounds(Math.max(40, y));
  const sx = x !== null ? x : bounds.left + 38 + Math.random() * Math.max(60, bounds.right - bounds.left - 76);

  if (type === 'pike') {
    const hp = diff.enemyHp.pike;
    state.enemies.push({
      type: 'pike',
      x: sx,
      y,
      vx: 0,
      vy: (ENEMIES.pike.vyBase + Math.random() * ENEMIES.pike.vyRand) * spd,
      r: ENEMIES.pike.r,
      hp,
      maxHp: hp,
      phase: Math.random() * Math.PI * 2,
      hurt: 0,
      score: ENEMIES.pike.score,
      angle: Math.PI / 2,
      fireCd: 0
    });
  } else if (type === 'perch') {
    const hp = diff.enemyHp.perch;
    state.enemies.push({
      type: 'perch',
      x: sx,
      y,
      vx: (Math.random() - 0.5) * ENEMIES.perch.vxRange * spd,
      vy: (ENEMIES.perch.vyBase + Math.random() * ENEMIES.perch.vyRand) * spd,
      r: ENEMIES.perch.r,
      hp,
      maxHp: hp,
      phase: Math.random() * Math.PI * 2,
      hurt: 0,
      score: ENEMIES.perch.score,
      angle: Math.PI / 2,
      fireCd: 0
    });
  } else if (type === 'spitter') {
    // Aggressive bream/catfish that spits water projectiles!
    const hp = diff.enemyHp.spitter;
    state.enemies.push({
      type: 'spitter',
      x: sx,
      y,
      vx: 0,
      vy: ENEMIES.spitter.vy * spd,
      r: ENEMIES.spitter.r,
      hp,
      maxHp: hp,
      phase: Math.random() * Math.PI * 2,
      hurt: 0,
      score: ENEMIES.spitter.score,
      angle: Math.PI / 2,
      fireCd: (ENEMIES.spitter.initFireCdBase + Math.random() * ENEMIES.spitter.initFireCdRand) / spd,
      targetY: ENEMIES.spitter.targetYBase + Math.random() * ENEMIES.spitter.targetYRand
    });
  } else if (type === 'torpedo') {
    // Horizontal/aimed fast pike
    const hp = diff.enemyHp.torpedo;
    const fromLeft = Math.random() < 0.5;
    state.enemies.push({
      type: 'torpedo',
      x: fromLeft ? -30 : W + 30,
      y: ENEMIES.torpedo.yBase + Math.random() * ENEMIES.torpedo.yRand,
      vx: (fromLeft ? 1 : -1) * ENEMIES.torpedo.speed * spd,
      vy: 0,
      r: ENEMIES.torpedo.r,
      hp,
      maxHp: hp,
      phase: Math.random() * Math.PI * 2,
      hurt: 0,
      score: ENEMIES.torpedo.score,
      angle: fromLeft ? 0 : Math.PI,
      warnT: ENEMIES.torpedo.warnT,
      fireCd: 0
    });
  }
}

export function updateEnemies(dt) {
  const b = state.boat;
  const spd = getDifficultyConfig(state.difficulty).speedMult;
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    e.phase += dt * 7;
    if (e.hurt > 0) e.hurt -= dt;

    if (e.type === 'pike') {
      const toBoat = Math.atan2(b.y - e.y, b.x - e.x);
      const speed = (state.mode === 'boss' ? ENEMIES.pike.bossSpeed : ENEMIES.pike.chaseSpeed) * spd;
      e.vx += (Math.cos(toBoat) * speed - e.vx) * Math.min(1, dt * 3.2);
      e.vy += (Math.sin(toBoat) * speed - e.vy) * Math.min(1, dt * 2.5);
      if (state.mode === 'chase') e.vy = Math.max(e.vy, ENEMIES.pike.chaseMinVy * spd);
      e.x += e.vx * dt + Math.sin(e.phase) * ENEMIES.pike.wobbleAmp * dt;
      e.y += e.vy * dt;
      e.angle = Math.atan2(e.vy, e.vx);
    } else if (e.type === 'perch') {
      const toBoat = Math.atan2(b.y - e.y, b.x - e.x);
      const speed = ENEMIES.perch.speed * spd;
      e.vx += (Math.cos(toBoat) * speed - e.vx) * Math.min(1, dt * 2.4);
      e.vy += (Math.sin(toBoat) * speed - e.vy) * Math.min(1, dt * 2.2);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.angle = Math.atan2(e.vy, e.vx);
    } else if (e.type === 'spitter') {
      const dist = Math.hypot(b.x - e.x, b.y - e.y);
      if (e.y < e.targetY) {
        e.y += e.vy * dt;
      } else {
        e.x += Math.sin(e.phase * 0.45) * ENEMIES.spitter.strafeAmp * spd * dt;
        if (state.mode === 'chase') e.y += ENEMIES.spitter.chaseDriftVy * spd * dt;
      }
      e.angle = Math.atan2(b.y - e.y, b.x - e.x);
      e.fireCd -= dt;
      if (e.fireCd <= 0 && dist < ENEMIES.spitter.fireRange && e.y > 40 && e.y < H - 100) {
        const a = Math.atan2(b.y - e.y, b.x - e.x);
        const spitSpeed = ENEMIES.spitter.spitSpeed * spd;
        state.enemyBullets.push({
          type: 'spit',
          x: e.x + Math.cos(a) * 16,
          y: e.y + Math.sin(a) * 16,
          vx: Math.cos(a) * spitSpeed,
          vy: Math.sin(a) * spitSpeed,
          r: ENEMIES.spitter.spitRadius,
          life: ENEMIES.spitter.spitLife
        });
        spawnRipple(e.x, e.y, 4, 22, 'rgba(134,239,172,0.7)', 2);
        const baseCd = state.mode === 'boss' ? ENEMIES.spitter.fireCdBoss : ENEMIES.spitter.fireCdChase;
        e.fireCd = baseCd / spd;
      }
    } else if (e.type === 'torpedo') {
      if (e.warnT > 0) {
        e.warnT -= dt;
      } else {
        e.x += e.vx * dt;
        if (Math.random() < 0.4) spawnRipple(e.x, e.y, 3, 18, 'rgba(255,255,255,0.45)', 1.5);
      }
    }

    // Collide with boat
    if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + BOAT.hitRadiusEnemy) {
      damageBoat(1, 'УКУС!');
      spawnSplash(e.x, e.y, 12, 130, '#e0f7ff', 4);
      state.enemies.splice(i, 1);
      continue;
    }

    if (e.y > H + 80 || e.y < -120 || e.x < -120 || e.x > W + 120) {
      state.enemies.splice(i, 1);
    }
  }
}

// =========================================================================
// GIANT PIKE BOSS AI (Level 1 Chase Attacks + Full Lake Boss Fight)
// =========================================================================
export function updateBoss(dt) {
  const boss = state.boss;
  const b = state.boat;
  const diff = getDifficultyConfig(state.difficulty);
  const spd = diff.speedMult;
  boss.tailPhase += dt * (8 + boss.phase * 1.6);
  if (boss.hurtFlash > 0) boss.hurtFlash -= dt;
  boss.stateT += dt;

  // Gentle boat bump damage if boss is on surface
  if (
    boss.depth < BOSS.bumpDepthLimit &&
    Math.hypot(boss.x - b.x, boss.y - b.y) < BOSS.bumpRadius * boss.scale
  ) {
    damageBoat(1, 'ТАРАН ЩУКИ!');
  }

  // ------- CHASE MODE (Swimming ahead in the river & attacking!) -------
  if (state.mode === 'chase') {
    if (boss.state === 'chase_swim') {
      boss.depth += (0 - boss.depth) * Math.min(1, dt * 4);
      boss.jawOpen = Math.max(0, boss.jawOpen - dt * 3);
      const tx = W / 2 + Math.sin(state.time * 1.25) * 110;
      const ty = BOSS.chaseInitY + Math.sin(state.time * 2.1) * 20;
      boss.x += (tx - boss.x) * Math.min(1, dt * 3.5);
      boss.y += (ty - boss.y) * Math.min(1, dt * 3.5);
      boss.angle = -Math.PI / 2 + Math.cos(state.time * 1.25) * 0.28;

      boss.attackCd -= dt;
      if (boss.attackCd <= 0) {
        const r = Math.random();
        if (r < 0.42) {
          boss.state = 'chase_wave';
          boss.stateT = 0;
          boss.jawOpen = 0.8;
          SFX.splash(true);
          spawnSplash(boss.x, boss.y + 36, 18, 140, '#e0f7ff', 5);
          // Send 3 waves with navigable gaps
          BOSS.chaseWaveAngles.forEach((a) => {
            state.enemyBullets.push({
              type: 'wave',
              x: boss.x,
              y: boss.y + 34,
              vx: Math.sin(a) * BOSS.chaseWaveVx * spd,
              vy: Math.cos(a) * BOSS.chaseWaveVy * spd,
              r: BOSS.chaseWaveRadius,
              life: BOSS.chaseWaveLife
            });
          });
          spawnPopup(boss.x, boss.y - 38, 'ХВИЛЯ!', '#bae6fd', 16);
        } else if (r < 0.76) {
          boss.state = 'chase_debris';
          boss.stateT = 0;
          SFX.splash(false);
          for (let i = -1; i <= 1; i++) {
            state.enemyBullets.push({
              type: 'log',
              x: boss.x + i * 32,
              y: boss.y + 30,
              vx: i * 55 + (Math.random() - 0.5) * 35,
              vy: (BOSS.chaseDebrisVyBase + Math.random() * BOSS.chaseDebrisVyRand) * spd,
              r: BOSS.chaseDebrisRadius,
              rot: Math.random() * 3,
              rotSpeed: (Math.random() - 0.5) * 6,
              life: BOSS.chaseDebrisLife
            });
          }
          spawnPopup(boss.x, boss.y - 38, 'КОРЧІ!', '#fde68a', 15);
        } else {
          boss.state = 'chase_lunge_warn';
          boss.stateT = 0;
          boss.chaseLane = b.x;
          boss.depth = 0.55;
          spawnPopup(boss.x, boss.y - 38, 'ОБЕРЕЖНО!', '#fda4af', 16);
        }
        boss.attackCd = (BOSS.chaseAttackCdBase + Math.random() * BOSS.chaseAttackCdRand) / spd;
      }
    } else if (boss.state === 'chase_wave' || boss.state === 'chase_debris') {
      if (boss.stateT > BOSS.chaseActionRecovery) {
        boss.state = 'chase_swim';
        boss.stateT = 0;
      }
    } else if (boss.state === 'chase_lunge_warn') {
      boss.x += (boss.chaseLane - boss.x) * Math.min(1, dt * 6);
      boss.angle = Math.PI / 2;
      if (boss.stateT > BOSS.chaseLungeWarnDur) {
        boss.state = 'chase_lunge';
        boss.stateT = 0;
        boss.depth = 0;
        SFX.roar();
        spawnSplash(boss.x, boss.y, 18, 170, '#e0f7ff', 5);
      }
    } else if (boss.state === 'chase_lunge') {
      boss.y += BOSS.chaseLungeSpeed * spd * dt;
      boss.jawOpen = 1;
      boss.angle = Math.PI / 2;
      if (Math.random() < 0.7) spawnSplash(boss.x, boss.y + 20, 2, 90, '#e0f7ff', 3.5);
      if (boss.y > H + 110) {
        boss.y = -90;
        boss.state = 'chase_swim';
        boss.stateT = 0;
        boss.depth = 0;
      }
    }
    return;
  }

  // ------- TRANSITION TO LAKE -------
  if (state.mode === 'transition') {
    boss.x += (W / 2 - boss.x) * Math.min(1, dt * 2.5);
    boss.y += (BOSS.bossInitY - boss.y) * Math.min(1, dt * 2.5);
    boss.depth = Math.max(0.25, boss.depth - dt * 0.25);
    boss.angle = Math.PI / 2;
    return;
  }

  // ------- FULL LAKE BOSS FIGHT (3 PHASES!) -------
  const pSpeed = (1 + (boss.phase - 1) * BOSS.phaseSpeedStep) * spd;

  if (boss.state === 'swim') {
    boss.depth += (0 - boss.depth) * Math.min(1, dt * 4);
    boss.scale += (1 - boss.scale) * Math.min(1, dt * 5);
    boss.jawOpen = Math.max(0, boss.jawOpen - dt * 3);

    const tx = W / 2 + Math.sin(state.time * 1.15 * pSpeed) * 145;
    const ty = 165 + Math.sin(state.time * 2.0) * 32;
    boss.x += (tx - boss.x) * Math.min(1, dt * 3.8);
    boss.y += (ty - boss.y) * Math.min(1, dt * 3.8);
    boss.angle = Math.atan2(b.y - boss.y, b.x - boss.x);

    boss.attackCd -= dt;
    if (boss.attackCd <= 0) {
      // Choose next boss attack pattern
      const roll = Math.random();
      if (roll < 0.28) {
        // 1. DIVE & BREACH AMBUSH
        boss.state = 'dive';
        boss.stateT = 0;
        SFX.splash(true);
        spawnSplash(boss.x, boss.y, 24, 180, '#bae6fd', 5.5);
        spawnPopup(boss.x, boss.y - 38, 'ПІРНАЄ!', '#7dd3fc', 17);
      } else if (roll < 0.54) {
        // 2. RADIAL TAIL WAVE SPRAY
        boss.state = 'wave';
        boss.stateT = 0;
        boss.waveCount = 0;
        spawnPopup(boss.x, boss.y - 38, 'ХВИЛІ!', '#bae6fd', 17);
      } else if (roll < 0.78) {
        // 3. HIGH-SPEED RAM CHARGE
        boss.state = 'lunge_warn';
        boss.stateT = 0;
        boss.lungeStartX = boss.x;
        boss.lungeStartY = boss.y;
        boss.warnX = b.x;
        boss.warnY = b.y;
        const a = Math.atan2(b.y - boss.y, b.x - boss.x);
        boss.lungeEndX = boss.x + Math.cos(a) * BOSS.lungeDist;
        boss.lungeEndY = boss.y + Math.sin(a) * BOSS.lungeDist;
        boss.angle = a;
        spawnPopup(boss.x, boss.y - 38, 'ТАРАН!', '#fda4af', 18);
      } else {
        // 4. SUMMON ATTACKING FISH
        boss.state = 'summon';
        boss.stateT = 0;
        boss.didSummon = false;
        SFX.roar();
        spawnRipple(boss.x, boss.y, 12, 130, 'rgba(251,191,36,0.85)', 4);
        spawnPopup(boss.x, boss.y - 42, 'ДО МЕНЕ, ЗГРАЯ!', '#fde047', 17);
      }
      boss.attackCd = Math.max(
        1.0,
        Math.max(BOSS.attackCdMin, BOSS.attackCdBase - (boss.phase - 1) * BOSS.attackCdPhaseStep) / spd
      );
    }
  } else if (boss.state === 'dive') {
    boss.depth = Math.min(1, boss.depth + dt * 2.2);
    if (Math.random() < dt * 16) {
      spawnRipple(boss.x + (Math.random() - 0.5) * 30, boss.y + (Math.random() - 0.5) * 30, 5, 36, 'rgba(255,255,255,0.55)', 2);
    }
    if (boss.stateT >= BOSS.diveDur) {
      boss.state = 'ambush_track';
      boss.stateT = 0;
    }
  } else if (boss.state === 'ambush_track') {
    // Shadow tracks smoothly underneath the boat
    boss.x += (b.x - boss.x) * Math.min(1, dt * 3.8 * pSpeed);
    boss.y += (b.y - boss.y) * Math.min(1, dt * 3.8 * pSpeed);
    boss.warnX = boss.x;
    boss.warnY = boss.y;
    if (Math.random() < dt * 12) {
      spawnRipple(boss.x, boss.y, 6, 30, 'rgba(248,113,113,0.55)', 2);
    }
    const trackDur = boss.phase === 3 ? BOSS.ambushTrackDurPhase3 : BOSS.ambushTrackDur;
    if (boss.stateT >= trackDur) {
      boss.state = 'ambush_lock';
      boss.stateT = 0;
    }
  } else if (boss.state === 'ambush_lock') {
    // Brief pause so player can dodge or dash!
    if (boss.stateT >= BOSS.ambushLockDur) {
      boss.state = 'breach';
      boss.stateT = 0;
      boss.depth = 0;
      boss.scale = BOSS.breachScale;
      boss.jawOpen = 1;
      state.shake = 16;
      SFX.roar();
      SFX.splash(true);
      spawnSplash(boss.warnX, boss.warnY, 34, 240, '#e0f7ff', 6.5);
      spawnRipple(boss.warnX, boss.warnY, 15, 118, 'rgba(255,255,255,0.9)', 5);
      if (Math.hypot(b.x - boss.warnX, b.y - boss.warnY) < BOSS.breachHitRadius) {
        damageBoat(1, 'СТРИБОК З-ПІД ВОДИ!');
      }
      // Phase 2/3 breach also flings water waves radially
      if (boss.phase >= 2) {
        const cnt = boss.phase === 3 ? 8 : 6;
        const breachWaveSpeed = BOSS.breachWaveSpeed * spd;
        for (let i = 0; i < cnt; i++) {
          const a = (i / cnt) * Math.PI * 2;
          state.enemyBullets.push({
            type: 'wave',
            x: boss.warnX,
            y: boss.warnY,
            vx: Math.cos(a) * breachWaveSpeed,
            vy: Math.sin(a) * breachWaveSpeed,
            r: BOSS.breachWaveRadius,
            life: BOSS.breachWaveLife
          });
        }
      }
    }
  } else if (boss.state === 'breach') {
    boss.scale = 1 + Math.max(0, 0.42 * (1 - boss.stateT / BOSS.breachDur));
    if (boss.stateT >= BOSS.breachDur) {
      boss.state = 'stunned';
      boss.stateT = 0;
      boss.scale = 1;
      spawnPopup(boss.x, boss.y - 40, 'ВІДКРИТА! СТРІЛЯЙ!', '#86efac', 15);
    }
  } else if (boss.state === 'stunned') {
    // Great window to punish the giant pike with shots!
    boss.jawOpen = 0.25 + Math.sin(boss.stateT * 12) * 0.1;
    boss.angle += dt * 0.5;
    if (boss.stateT >= diff.stunDur) {
      boss.state = 'swim';
      boss.stateT = 0;
    }
  } else if (boss.state === 'wave') {
    const interval = boss.phase === 3 ? BOSS.waveIntervalPhase3 : BOSS.waveInterval;
    const maxWaves = boss.phase === 1 ? 2 : 3;
    if (boss.stateT >= boss.waveCount * interval && boss.waveCount < maxWaves) {
      boss.waveCount += 1;
      const baseA = Math.atan2(b.y - boss.y, b.x - boss.x);
      const count = boss.phase === 1 ? 5 : boss.phase === 2 ? 7 : 8;
      const spread = boss.phase === 1 ? 1.15 : 1.5;
      for (let i = 0; i < count; i++) {
        const a = baseA + (i / (count - 1) - 0.5) * spread;
        const speed = (BOSS.waveSpeedBase + boss.phase * BOSS.waveSpeedPhaseStep) * spd;
        state.enemyBullets.push({
          type: 'wave',
          x: boss.x + Math.cos(a) * 34,
          y: boss.y + Math.sin(a) * 34,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          r: BOSS.waveRadius,
          life: BOSS.waveLife
        });
      }
      SFX.splash(false);
      spawnSplash(boss.x, boss.y, 12, 130, '#e0f7ff', 4);
    }
    if (boss.waveCount >= maxWaves && boss.stateT >= maxWaves * interval + 0.5) {
      boss.state = 'swim';
      boss.stateT = 0;
    }
  } else if (boss.state === 'lunge_warn') {
    boss.jawOpen = 0.85;
    // Track player slightly during first half
    if (boss.stateT < BOSS.lungeTrackCutoff) {
      const a = Math.atan2(b.y - boss.y, b.x - boss.x);
      boss.lungeEndX = boss.x + Math.cos(a) * BOSS.lungeDist;
      boss.lungeEndY = boss.y + Math.sin(a) * BOSS.lungeDist;
      boss.angle = a;
    }
    const warnDur = boss.phase === 3 ? BOSS.lungeWarnDurPhase3 : BOSS.lungeWarnDur;
    if (boss.stateT >= warnDur) {
      boss.state = 'lunge';
      boss.stateT = 0;
      SFX.roar();
      spawnSplash(boss.x, boss.y, 20, 175, '#e0f7ff', 5);
    }
  } else if (boss.state === 'lunge') {
    const lungeSpd = (BOSS.lungeSpeedBase + boss.phase * BOSS.lungeSpeedPhaseStep) * spd;
    boss.x += Math.cos(boss.angle) * lungeSpd * dt;
    boss.y += Math.sin(boss.angle) * lungeSpd * dt;
    if (Math.random() < 0.7) spawnSplash(boss.x, boss.y, 2, 110, '#e0f7ff', 3.5);
    if (boss.x < -120 || boss.x > W + 120 || boss.y < -120 || boss.y > H + 120) {
      // Re-enter cleanly from top
      boss.x = W / 2 + (Math.random() - 0.5) * 180;
      boss.y = -70;
      boss.state = 'swim';
      boss.stateT = 0;
    }
  } else if (boss.state === 'summon') {
    if (!boss.didSummon && boss.stateT >= BOSS.summonTriggerT) {
      boss.didSummon = true;
      if (boss.phase === 1) {
        spawnEnemy('pike', 100, -30);
        spawnEnemy('pike', W - 100, -30);
        spawnEnemy('spitter', W / 2, -40);
      } else if (boss.phase === 2) {
        spawnEnemy('perch', 80, -30);
        spawnEnemy('perch', W - 80, -30);
        spawnEnemy('spitter', 140, -40);
        spawnEnemy('torpedo');
      } else {
        spawnEnemy('pike', 90, -30);
        spawnEnemy('pike', W - 90, -30);
        spawnEnemy('spitter', W / 2, -40);
        spawnEnemy('torpedo');
        spawnEnemy('torpedo');
      }
    }
    if (boss.stateT >= BOSS.summonDur) {
      boss.state = 'swim';
      boss.stateT = 0;
      boss.didSummon = false;
    }
  }
}

// =========================================================================
// RENDERING
// =========================================================================
export function drawFish(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);

  // Torpedo warning laser before dashing
  if (e.type === 'torpedo' && e.warnT > 0) {
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.8)';
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, e.y);
    ctx.lineTo(W, e.y);
    ctx.stroke();
    ctx.fillStyle = '#f87171';
    ctx.font = '900 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', e.x < 0 ? 22 : W - 22, e.y + 7);
    ctx.restore();
    return;
  }

  ctx.rotate(e.angle);
  const wag = Math.sin(e.phase) * 0.25;
  const flash = e.hurt > 0;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(2, 5, e.r * 1.25, e.r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail
  ctx.save();
  ctx.translate(-e.r * 0.9, 0);
  ctx.rotate(wag);
  ctx.fillStyle = flash ? '#fff' : e.type === 'perch' ? '#b45309' : e.type === 'spitter' ? '#4d7c0f' : '#2d5a27';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-13, -9);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-13, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Body
  if (e.type === 'pike' || e.type === 'torpedo') {
    ctx.fillStyle = flash ? '#ffffff' : e.type === 'torpedo' ? '#9f1239' : '#3f7036';
    ctx.beginPath();
    ctx.ellipse(0, 0, e.r * 1.35, e.r * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    // Stripes
    if (!flash) {
      ctx.fillStyle = e.type === 'torpedo' ? '#fda4af' : '#a3c962';
      for (let sx = -10; sx <= 6; sx += 7) {
        ctx.fillRect(sx, -e.r * 0.35, 3, e.r * 0.7);
      }
    }
    // Snout & eye
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(e.r * 0.85, -3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(e.r * 0.92, -3, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'perch') {
    ctx.fillStyle = flash ? '#ffffff' : '#65a30d';
    ctx.beginPath();
    ctx.ellipse(0, 0, e.r * 1.05, e.r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!flash) {
      ctx.strokeStyle = '#1a2e05';
      ctx.lineWidth = 2.5;
      for (let sx = -6; sx <= 4; sx += 5) {
        ctx.beginPath();
        ctx.moveTo(sx, -7);
        ctx.lineTo(sx, 7);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(e.r * 0.55, -2.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Spitter fish (chubby dark catfish/bream)
    ctx.fillStyle = flash ? '#ffffff' : '#334155';
    ctx.beginPath();
    ctx.ellipse(0, 0, e.r * 1.15, e.r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!flash) {
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.arc(e.r * 0.65, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(e.r * 0.55, -6, 3, 0, Math.PI * 2);
    ctx.arc(e.r * 0.55, 6, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawEnemies(ctx) {
  for (const e of state.enemies) {
    drawFish(ctx, e);
  }
}

export function drawBossTelegraphs(ctx) {
  const boss = state.boss;
  if (!boss.active) return;

  // Chase lane lunge warning
  if (boss.state === 'chase_lunge_warn') {
    ctx.save();
    ctx.fillStyle = `rgba(244, 63, 94, ${0.18 + Math.sin(state.time * 24) * 0.1})`;
    ctx.fillRect(boss.chaseLane - 34, 0, 68, H);
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.9)';
    ctx.setLineDash([14, 10]);
    ctx.lineWidth = 3;
    ctx.strokeRect(boss.chaseLane - 34, 0, 68, H);
    ctx.fillStyle = '#fecdd3';
    ctx.font = '900 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('! ТАРАН !', boss.chaseLane, 270);
    ctx.restore();
  }

  // Lake lunge laser telegraph
  if (boss.state === 'lunge_warn') {
    ctx.save();
    ctx.strokeStyle = `rgba(244, 63, 94, ${0.45 + Math.sin(state.time * 28) * 0.25})`;
    ctx.lineWidth = 42;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(boss.x, boss.y);
    ctx.lineTo(boss.lungeEndX, boss.lungeEndY);
    ctx.stroke();
    ctx.strokeStyle = '#fef08a';
    ctx.setLineDash([16, 12]);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(boss.x, boss.y);
    ctx.lineTo(boss.lungeEndX, boss.lungeEndY);
    ctx.stroke();
    ctx.restore();
  }

  // Ambush underwater ring telegraph
  if (boss.state === 'ambush_track' || boss.state === 'ambush_lock') {
    const locked = boss.state === 'ambush_lock';
    ctx.save();
    ctx.translate(boss.warnX, boss.warnY);
    const pulse = Math.sin(state.time * (locked ? 32 : 12)) * 5;
    ctx.strokeStyle = locked ? '#fb7185' : 'rgba(251, 191, 36, 0.85)';
    ctx.fillStyle = locked ? 'rgba(244, 63, 94, 0.26)' : 'rgba(251, 191, 36, 0.12)';
    ctx.lineWidth = locked ? 5 : 3;
    ctx.beginPath();
    ctx.arc(0, 0, 62 + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(locked ? '!' : '?', 0, 2);
    ctx.restore();
  }
}

export function drawBoss(ctx) {
  const boss = state.boss;
  if (!boss.active) return;

  ctx.save();
  ctx.translate(boss.x, boss.y);
  ctx.rotate(boss.angle);
  const sc = boss.scale * (1 - boss.depth * 0.25);
  ctx.scale(sc, sc);

  // Underwater silhouette vs full surface giant pike
  const alpha = Math.max(0.28, 1 - boss.depth * 0.72);
  ctx.globalAlpha = alpha;
  const flash = boss.hurtFlash > 0;
  const dark = boss.depth > BOSS.surfaceDepthLimit;
  const wag = Math.sin(boss.tailPhase) * 0.34;

  // Wake shadow
  if (!dark) {
    ctx.fillStyle = 'rgba(0, 15, 25, 0.3)';
    ctx.beginPath();
    ctx.ellipse(-6, 10, 68, 28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Articulated tail segment
  ctx.save();
  ctx.translate(-46, 0);
  ctx.rotate(wag);
  ctx.fillStyle = flash ? '#fff' : dark ? '#05222c' : '#1e4d2b';
  ctx.beginPath();
  ctx.ellipse(-18, 0, 24, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Giant tail fin
  ctx.save();
  ctx.translate(-34, 0);
  ctx.rotate(wag * 1.1);
  ctx.fillStyle = flash ? '#fff' : dark ? '#05222c' : '#7c2d12';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-34, -26);
  ctx.lineTo(-20, 0);
  ctx.lineTo(-34, 26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // Pectoral fins
  const finFlap = Math.sin(boss.tailPhase * 0.9) * 0.2;
  ctx.fillStyle = flash ? '#fff' : dark ? '#062733' : '#9a3412';
  ctx.save();
  ctx.translate(14, -20);
  ctx.rotate(-0.6 + finFlap);
  ctx.beginPath();
  ctx.ellipse(-8, -8, 16, 7, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(14, 20);
  ctx.rotate(0.6 - finFlap);
  ctx.beginPath();
  ctx.ellipse(-8, 8, 16, 7, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Main muscular pike body
  ctx.fillStyle = flash ? '#ffffff' : dark ? '#072a36' : '#255a30';
  ctx.strokeStyle = dark ? 'rgba(125,211,252,0.22)' : '#13311a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 56, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Signature golden pike tiger-spots
  if (!flash && !dark) {
    ctx.fillStyle = boss.phase === 3 ? '#fb7185' : boss.phase === 2 ? '#fb923c' : '#d9f99d';
    const spots = [[-28, -8], [-16, 6], [-4, -9], [8, 7], [-22, 10], [-2, 11], [14, -7], [-34, 1]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, 5.5, 3, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Dorsal ridge
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.ellipse(-10, 0, 32, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Menacing open jaws with sharp teeth!
  if (boss.jawOpen > 0.05 && !dark) {
    ctx.save();
    ctx.translate(46, 0);
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(8, 0, 20, 12 * boss.jawOpen + 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    for (let t = -8; t <= 8; t += 5.5) {
      ctx.beginPath();
      ctx.moveTo(t + 6, -10 * boss.jawOpen);
      ctx.lineTo(t + 8.5, -2);
      ctx.lineTo(t + 11, -10 * boss.jawOpen);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(t + 6, 10 * boss.jawOpen);
      ctx.lineTo(t + 8.5, 2);
      ctx.lineTo(t + 11, 10 * boss.jawOpen);
      ctx.fill();
    }
    ctx.restore();
  }

  // Long duckbill pike head
  ctx.fillStyle = flash ? '#ffffff' : dark ? '#072a36' : '#1f4f2b';
  ctx.beginPath();
  ctx.moveTo(32, -19);
  ctx.quadraticCurveTo(68, -14, 72, 0);
  ctx.quadraticCurveTo(68, 14, 32, 19);
  ctx.closePath();
  ctx.fill();

  // Fierce glowing amber/crimson eyes
  if (!dark) {
    ctx.fillStyle = boss.phase >= 2 ? '#ef4444' : '#facc15';
    ctx.beginPath();
    ctx.arc(42, -10, 5.5, 0, Math.PI * 2);
    ctx.arc(42, 10, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.ellipse(43.5, -10, 2.2, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(43.5, 10, 2.2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Stunned spinning stars cue
  if (boss.state === 'stunned') {
    ctx.save();
    ctx.translate(boss.x, boss.y - 42);
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⭐  ⭐', Math.sin(state.time * 8) * 10, 0);
    ctx.restore();
  }
}
