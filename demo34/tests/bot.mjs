import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { startServer, REPO_ROOT } from './server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTIFACTS_DIR = path.join(__dirname, 'artifacts');

const args = process.argv.slice(2);
const isQuick = args.includes('--quick');
const maxSecArg = args.find((a) => a.startsWith('--max-sec='));
const MAX_SIM_SEC = maxSecArg ? Math.max(30, Number(maxSecArg.split('=')[1]) || 240) : 240;

const RUN_PLAN = isQuick
  ? [
      { difficulty: 'easy', full: 1, bossOnly: 1 },
      { difficulty: 'normal', full: 2, bossOnly: 2 },
      { difficulty: 'hard', full: 2, bossOnly: 2 }
    ]
  : [
      { difficulty: 'easy', full: 3, bossOnly: 3 },
      { difficulty: 'normal', full: 4, bossOnly: 4 },
      { difficulty: 'hard', full: 5, bossOnly: 5 }
    ];

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true });
  } catch (err) {
    if (process.env.CHROME_EXECUTABLE) {
      return await chromium.launch({
        headless: true,
        executablePath: process.env.CHROME_EXECUTABLE
      });
    }
    throw err;
  }
}

// Reactive autopilot running inside page.evaluate via window.__PIKE_TEST__
async function runBotMatch(page, { difficulty, skipToBoss, maxSimSec, seedNote }) {
  return await page.evaluate(
    ({ difficulty, skipToBoss, maxSimSec }) => {
      const api = window.__PIKE_TEST__;
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const computeInput = (s, tick) => {
        const b = s.boat;
        const minY = s.river.topY + 26;
        const maxY = s.river.bottomY - 30;
        const minX = 112;
        const maxX = 430;
        let fx = 0;
        let fy = 0;
        let urgentThreat = false;

        const addRepulse = (ox, oy, radius, weight, urgentR = 0) => {
          const dx = b.x - ox;
          const dy = b.y - oy;
          const dist = Math.hypot(dx, dy);
          if (dist < radius) {
            const k = (radius - dist) / radius;
            const inv = dist > 0.5 ? 1 / dist : 1;
            let rx = dist > 0.5 ? dx * inv : -1;
            let ry = dist > 0.5 ? dy * inv : b.y > (minY + maxY) * 0.5 ? -1 : 1;
            fx += rx * weight * k * k;
            fy += ry * weight * k * k;
            if (urgentR > 0 && dist < urgentR) urgentThreat = true;
          }
        };

        // Soft home anchor in safe left channel
        fx += (195 - b.x) * 0.0045;
        fy += (((minY + maxY) * 0.5) - b.y) * 0.003;

        // Dodge projectiles using short velocity lead
        for (const p of s.projectiles) {
          const px = p.x + p.vx * 0.22;
          const py = p.y + p.vy * 0.22;
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          const dNow = Math.hypot(dx, dy);
          const dLead = Math.hypot(b.x - px, b.y - py);
          if (p.x > b.x - 40 && (dNow < 135 || dLead < 115)) {
            const side = b.y >= py ? 1 : -1;
            fy += side * 3.8 * (1 - Math.min(dNow, dLead) / 145);
            fx += -1.0 * (1 - Math.min(dNow, dLead) / 145);
            if (dNow < 68 || dLead < 58) urgentThreat = true;
          }
        }

        // Dodge enemies (torpedo gets strong lane eviction)
        for (const e of s.enemies) {
          if (e.type === 'torpedo') {
            if (e.x > b.x - 60 && Math.abs(b.y - e.y) < 76) {
              const upRoom = b.y - minY;
              const downRoom = maxY - b.y;
              const dir = Math.abs(upRoom - downRoom) > 20 ? (upRoom > downRoom ? -1 : 1) : b.y >= e.y ? 1 : -1;
              fy += dir * 5.2;
              if (e.warnT <= 0 && e.x - b.x < 180 && Math.abs(b.y - e.y) < 52) urgentThreat = true;
            }
          } else {
            addRepulse(e.x, e.y, e.r + 125, 2.8, e.r + 60);
          }
        }

        // Dodge rocks & logs
        for (const o of s.obstacles) {
          if (o.x > b.x - 36 && o.x < b.x + 250) {
            const dy = b.y - o.y;
            const d = Math.hypot(b.x - o.x, dy);
            if (d < o.r + 130) {
              const dir = Math.abs(dy) < 10 ? (b.y > (minY + maxY) * 0.5 ? -1 : 1) : Math.sign(dy);
              fy += dir * 3.4 * ((o.r + 130 - d) / (o.r + 130));
              if (o.x - b.x < 95 && Math.abs(dy) < o.r + 48) urgentThreat = true;
            }
          }
        }

        // Dodge whirlpool outer pull & eye
        for (const wp of s.whirlpools) {
          const outer = wp.outerR + 38;
          addRepulse(wp.x, wp.y, outer, wp.active ? 4.4 : 2.6, wp.active ? wp.eyeR + 48 : 0);
        }

        // Dodge tail waves
        for (const tw of s.tailWaves) {
          if (tw.x + tw.w * 0.5 > b.x - 35 && tw.x - tw.w * 0.5 < b.x + 310) {
            const dy = b.y - tw.y;
            if (Math.abs(dy) < tw.h * 0.5 + 54) {
              const dir = b.y - minY > maxY - b.y ? -1 : 1;
              fy += dir * 5.5;
              if (tw.active && Math.abs(tw.x - b.x) < tw.w * 0.5 + 88 && Math.abs(dy) < tw.h * 0.5 + 32) {
                urgentThreat = true;
              }
            }
          }
        }

        // Boss handling — strictly honest on "hard" (NO peeking at hidden dive_approach position)
        const boss = s.boss;
        if (boss.active && boss.state === 'boat_grab' && boss.grabSub === 'latch') {
          return {
            moveX: 0,
            moveY: 0,
            fireTap: tick % 2 === 0,
            fireHold: false,
            specialTap: false,
            dashTap: false,
            reloadTap: false
          };
        }
        const canSeeBossDanger =
          boss.active &&
          (boss.isTeaser ||
            boss.state !== 'dive_approach' ||
            (s.difficulty !== 'hard' ? boss.shadowVisible : boss.shadowVisible));
        if (canSeeBossDanger) {
          if (boss.state === 'lunge_warn' || boss.state === 'lunge_dash') {
            if (Math.abs(b.y - boss.y) < 110) {
              fy += (b.y - minY > maxY - b.y ? -1 : 1) * 5.8;
            }
            if (boss.state === 'lunge_dash' && boss.x > b.x - 90 && boss.x - b.x < 210 && Math.abs(b.y - boss.y) < 86) {
              urgentThreat = true;
            }
          } else if (boss.state === 'dive_approach' && boss.shadowVisible) {
            addRepulse(boss.warnX, boss.warnY, 165, 6.2, 108);
          } else if (boss.state === 'breach_jump') {
            addRepulse(boss.x, boss.y, 130, 3.6, 85);
          } else if (!boss.isTeaser) {
            addRepulse(boss.x, boss.y, 175, 2.5, 95);
          }
        }

        // Soft attraction to safe pickups
        const wantHeal = b.hp < b.maxHp || b.armor < b.maxArmor;
        for (const p of s.pickups) {
          const want = p.type === 'heal' ? wantHeal : !b.specialActive && b.specialCharge < 100;
          if (!want || p.x < b.x - 10 || p.x > b.x + 280) continue;
          const d = Math.hypot(p.x - b.x, p.y - b.y);
          if (d < 210 && !urgentThreat) {
            fx += ((p.x - b.x) / Math.max(1, d)) * 1.15;
            fy += ((p.y - b.y) / Math.max(1, d)) * 1.35;
          }
        }

        // Keep away from screen bounds
        if (b.x < minX) fx += (minX - b.x) * 0.08;
        if (b.x > maxX) fx -= (b.x - maxX) * 0.08;
        if (b.y < minY) fy += (minY - b.y) * 0.1;
        if (b.y > maxY) fy -= (b.y - maxY) * 0.1;

        const mag = Math.hypot(fx, fy);
        const moveX = mag > 0.18 ? clamp(fx / mag, -1, 1) * Math.min(1, mag * 0.55) : 0;
        const moveY = mag > 0.18 ? clamp(fy / mag, -1, 1) * Math.min(1, mag * 0.55) : 0;

        // Shooting & specials
        const bossTargetable = boss.active && !boss.isDeepDive;
        const hasTarget = s.enemies.length > 0 || bossTargetable;
        const fireHold = b.specialActive && hasTarget;
        const fireTap = !b.specialActive && hasTarget && b.reloadTimer <= 0 && tick % 3 === 0;
        const specialTap =
          !b.specialActive &&
          b.specialCharge >= 100 &&
          ((boss.active && !boss.isTeaser && !boss.isDeepDive) || s.enemies.length >= 3);
        const reloadTap = !b.specialActive && b.reloadTimer <= 0 && b.ammo <= 2 && !urgentThreat && s.enemies.length === 0 && !bossTargetable;
        const dashTap = urgentThreat && b.dashCd <= 0;

        return { moveX, moveY, fireTap, fireHold, specialTap, dashTap, reloadTap };
      };

      let s = api.startRun({ difficulty, skipToBoss, god: false });
      const stepFrames = 4;
      let tick = 0;
      let nanError = null;
      let capError = null;
      let maxTeaserAppearDmg = 0;
      let maxTeaserTotalDmg = 0;
      const bossMaxHp = s.boss.maxHp;

      while (s.mode === 'playing' && s.time < maxSimSec) {
        const inp = computeInput(s, tick);
        api.setBotInput(inp);
        s = api.step(stepFrames);
        tick += 1;

        if (
          !Number.isFinite(s.boat.x) ||
          !Number.isFinite(s.boat.y) ||
          !Number.isFinite(s.boat.hp) ||
          !Number.isFinite(s.boss.hp) ||
          !Number.isFinite(s.boss.x) ||
          !Number.isFinite(s.boss.y)
        ) {
          nanError = `NaN/Infinity at t=${s.time.toFixed(2)}s`;
          break;
        }
        const appearDmg = Math.max(s.boss.teaserDamageThisAppear || 0, s.stats.maxTeaserAppearDamage || 0);
        const totalDmg = s.stats.teaserTotalDamage || 0;
        if (appearDmg > maxTeaserAppearDmg) maxTeaserAppearDmg = appearDmg;
        if (totalDmg > maxTeaserTotalDmg) maxTeaserTotalDmg = totalDmg;
        if (appearDmg > bossMaxHp * 0.05 + 1e-6) {
          capError = `teaser appear dmg ${appearDmg.toFixed(2)} > 5% cap (${(bossMaxHp * 0.05).toFixed(2)})`;
          break;
        }
        if (totalDmg > bossMaxHp * 0.1 + 1e-6) {
          capError = `teaser total dmg ${totalDmg.toFixed(2)} > 10% cap (${(bossMaxHp * 0.1).toFixed(2)})`;
          break;
        }
      }

      const outcome = nanError || capError ? 'error' : s.mode === 'win' ? 'win' : s.mode === 'lose' ? 'lose' : 'timeout';
      return {
        difficulty,
        runType: skipToBoss ? 'bossOnly' : 'full',
        outcome,
        durationSec: Number(s.time.toFixed(2)),
        finalHp: s.boat.hp,
        finalArmor: s.boat.armor,
        bossHpLeft: Math.round((s.boss.hp || 0) * 10) / 10,
        bossMaxHp,
        score: s.score,
        approachPct: s.approachPct,
        maxTeaserDmgPct: Number(((maxTeaserTotalDmg / bossMaxHp) * 100).toFixed(2)),
        maxTeaserAppearDmgPct: Number(((maxTeaserAppearDmg / bossMaxHp) * 100).toFixed(2)),
        deathCause: outcome === 'lose' ? s.stats.deathCause || 'unknown' : null,
        dashCount: s.stats.dashCount,
        specialCount: s.stats.specialCount,
        grabSuccess: s.boss.grabSuccess || s.stats.grabSuccess || 0,
        grabFail: s.boss.grabFail || s.stats.grabFail || 0,
        damageTaken: s.stats.damageTaken,
        nanError,
        capError
      };
    },
    { difficulty, skipToBoss, maxSimSec, seedNote }
  );
}

function summarizeGroup(rows) {
  const n = rows.length;
  const wins = rows.filter((r) => r.outcome === 'win');
  const loses = rows.filter((r) => r.outcome === 'lose');
  const timeouts = rows.filter((r) => r.outcome === 'timeout');
  const durations = rows.map((r) => r.durationSec);
  const avg = (arr) => (arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : 0);
  return {
    difficulty: rows[0].difficulty,
    runType: rows[0].runType,
    runs: n,
    wins: wins.length,
    loses: loses.length,
    timeouts: timeouts.length,
    winRate: Number(((wins.length / n) * 100).toFixed(1)),
    loseRate: Number(((loses.length / n) * 100).toFixed(1)),
    timeoutRate: Number(((timeouts.length / n) * 100).toFixed(1)),
    avgDurationSec: avg(durations),
    minDurationSec: durations.length ? Math.min(...durations) : 0,
    maxDurationSec: durations.length ? Math.max(...durations) : 0,
    avgWinHp: avg(wins.map((r) => r.finalHp)),
    avgWinArmor: avg(wins.map((r) => r.finalArmor)),
    maxTeaserDmgPct: rows.length ? Math.max(...rows.map((r) => r.maxTeaserDmgPct)) : 0
  };
}

async function run() {
  await fs.mkdir(ARTIFACTS_DIR, { recursive: true });
  const srv = await startServer(REPO_ROOT);
  let browser;
  const pageErrors = [];
  const httpErrors = [];
  const allRuns = [];
  const integrityErrors = [];
  const savedSamples = [];

  try {
    browser = await launchBrowser();
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
    const page = await ctx.newPage();
    page.on('pageerror', (err) => pageErrors.push(`pageerror: ${err?.message || err}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') pageErrors.push(`console.error: ${msg.text()}`);
    });
    page.on('response', (res) => {
      if (res.status() >= 400) httpErrors.push(`HTTP ${res.status()} ${res.url()}`);
    });

    await page.goto(`${srv.url}/demo34/?test=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__PIKE_TEST__?.getState()?.assetsLoaded?.allLoaded === true, null, {
      timeout: 15000
    });
    await page.click('#btnDevFreeze');

    let savedHardLoss = false;
    let savedHardWin = false;
    let savedNormalWin = false;

    for (const group of RUN_PLAN) {
      const batches = [
        { skipToBoss: false, count: group.full },
        { skipToBoss: true, count: group.bossOnly }
      ];
      for (const batch of batches) {
        for (let i = 0; i < batch.count; i++) {
          const res = await runBotMatch(page, {
            difficulty: group.difficulty,
            skipToBoss: batch.skipToBoss,
            maxSimSec: MAX_SIM_SEC,
            seedNote: `${group.difficulty}-${batch.skipToBoss ? 'boss' : 'full'}-${i + 1}`
          });
          allRuns.push(res);
          console.log(
            `[BOT] ${res.difficulty.padEnd(6)} ${res.runType.padEnd(8)} #${i + 1}: ${res.outcome.toUpperCase().padEnd(7)} t=${res.durationSec.toFixed(1)}s hp=${res.finalHp} armor=${res.finalArmor} boss=${Math.round(res.bossHpLeft)}/${res.bossMaxHp} teaser=${res.maxTeaserDmgPct}%${res.deathCause ? ` cause=${res.deathCause}` : ''}`
          );
          if (res.outcome === 'timeout') integrityErrors.push(`timeout: ${res.difficulty}/${res.runType}#${i + 1}`);
          if (res.nanError) integrityErrors.push(`${res.difficulty}/${res.runType}#${i + 1}: ${res.nanError}`);
          if (res.capError) integrityErrors.push(`${res.difficulty}/${res.runType}#${i + 1}: ${res.capError}`);

          // Save up to 3 representative PNGs
          if (savedSamples.length < 3) {
            if (res.difficulty === 'hard' && res.outcome === 'lose' && !savedHardLoss) {
              savedHardLoss = true;
              await page.evaluate(() => window.__PIKE_TEST__.renderNow());
              const fname = 'bot-hard-sample-loss.png';
              await page.screenshot({ path: path.join(ARTIFACTS_DIR, fname) });
              savedSamples.push(fname);
            } else if (res.difficulty === 'hard' && res.outcome === 'win' && !savedHardWin) {
              savedHardWin = true;
              await page.evaluate(() => window.__PIKE_TEST__.renderNow());
              const fname = 'bot-hard-sample-win.png';
              await page.screenshot({ path: path.join(ARTIFACTS_DIR, fname) });
              savedSamples.push(fname);
            } else if (res.difficulty === 'normal' && res.outcome === 'win' && !savedNormalWin) {
              savedNormalWin = true;
              await page.evaluate(() => window.__PIKE_TEST__.renderNow());
              const fname = 'bot-normal-sample-win.png';
              await page.screenshot({ path: path.join(ARTIFACTS_DIR, fname) });
              savedSamples.push(fname);
            }
          }
        }
      }
    }

    await ctx.close();
  } finally {
    if (browser) await browser.close();
    await srv.close();
  }

  for (const e of pageErrors) integrityErrors.push(e);
  for (const e of httpErrors) integrityErrors.push(e);

  const summary = [];
  for (const group of RUN_PLAN) {
    for (const runType of ['full', 'bossOnly']) {
      const subset = allRuns.filter((r) => r.difficulty === group.difficulty && r.runType === runType);
      if (subset.length > 0) summary.push(summarizeGroup(subset));
    }
  }

  const deathCauses = {};
  for (const r of allRuns) {
    if (r.deathCause) deathCauses[r.deathCause] = (deathCauses[r.deathCause] || 0) + 1;
  }

  const report = {
    generatedAt: new Date().toISOString(),
    quick: isQuick,
    maxSimSec: MAX_SIM_SEC,
    totalRuns: allRuns.length,
    summary,
    deathCauses,
    integrityErrors,
    samples: savedSamples,
    runs: allRuns
  };
  await fs.writeFile(path.join(ARTIFACTS_DIR, 'bot-report.json'), JSON.stringify(report, null, 2) + '\n');

  console.log('\n=== Autopilot Bot Summary ===');
  console.log('Diff   | Mode     | Runs | Win%  | Lose% | TO%  | Avg(s) | Min-Max(s)   | Win HP/Arm | MaxTeaser%');
  console.log('-------+----------+------+-------+-------+------+--------+--------------+------------+-----------');
  for (const row of summary) {
    console.log(
      `${row.difficulty.padEnd(6)} | ${row.runType.padEnd(8)} | ${String(row.runs).padStart(4)} | ${String(row.winRate).padStart(5)} | ${String(row.loseRate).padStart(5)} | ${String(row.timeoutRate).padStart(4)} | ${String(row.avgDurationSec).padStart(6)} | ${(row.minDurationSec + '-' + row.maxDurationSec).padEnd(12)} | ${(row.avgWinHp + '/' + row.avgWinArmor).padEnd(10)} | ${String(row.maxTeaserDmgPct).padStart(9)}%`
    );
  }
  console.log('Death causes:', JSON.stringify(deathCauses));
  console.log('Samples saved:', savedSamples.join(', ') || 'none');
  if (integrityErrors.length > 0) {
    console.error('Integrity errors:', integrityErrors);
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error('bot.mjs crashed:', err);
  process.exit(1);
});
