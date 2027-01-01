import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { startServer, REPO_ROOT } from './server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTIFACTS_DIR = path.join(__dirname, 'artifacts');

const checks = [];
const errors = [];
const httpErrors = [];
const screenshots = [];
const layoutIssues = [];

function record(status, name, detail = '') {
  checks.push({ status, name, detail });
  const tag = status.toUpperCase().padEnd(4);
  console.log(`[${tag}] ${name}${detail ? ` — ${detail}` : ''}`);
}

function assertCheck(cond, name, detail = '', failStatus = 'fail') {
  record(cond ? 'pass' : failStatus, name, detail);
  return Boolean(cond);
}

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true });
  } catch (err) {
    if (process.env.CHROME_EXECUTABLE) {
      console.log(`Default chromium launch failed, retrying with CHROME_EXECUTABLE=${process.env.CHROME_EXECUTABLE}`);
      return await chromium.launch({
        headless: true,
        executablePath: process.env.CHROME_EXECUTABLE
      });
    }
    throw err;
  }
}

function attachListeners(page, label, { trackAssetResponses = null } = {}) {
  page.on('pageerror', (err) => {
    errors.push(`[${label}] pageerror: ${err?.message || String(err)}`);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`[${label}] console.error: ${msg.text()}`);
    }
  });
  page.on('response', (res) => {
    const status = res.status();
    const url = res.url();
    if (status >= 400) {
      httpErrors.push(`[${label}] HTTP ${status} ${url}`);
    }
    if (trackAssetResponses && url.includes('/demo34/assets/')) {
      const m = url.match(/\/demo34\/assets\/([^?]+)/);
      if (m) {
        trackAssetResponses.set(`./assets/${m[1]}`, status);
      }
    }
  });
}

async function saveShot(page, filename) {
  const outPath = path.join(ARTIFACTS_DIR, filename);
  await page.screenshot({ path: outPath });
  screenshots.push(filename);
  console.log(`  saved screenshot: ${filename}`);
}

async function readExpectedAssets() {
  const src = await fs.readFile(path.join(REPO_ROOT, 'demo34', 'demo.js'), 'utf8');
  const m = src.match(/const ASSET_PATHS\s*=\s*\{([\s\S]*?)\};/);
  if (!m) throw new Error('Could not parse ASSET_PATHS from demo34/demo.js');
  const paths = [];
  for (const match of m[1].matchAll(/'(\.\/assets\/[^']+)'/g)) {
    paths.push(match[1]);
  }
  return paths;
}

function sampleInvariants(snap, acc, contextLabel) {
  if (!snap) return;
  if (snap.river?.bottomClearance !== Math.round(snap.river.height * 0.035)) {
    acc.clearanceMismatches.push(`${contextLabel}: bottomClearance=${snap.river?.bottomClearance}`);
  }
  for (const e of snap.enemies || []) {
    if (e.type === 'torpedo' && e.warnT > 0) continue;
    if (e.y < e.minY - 1 || e.y > e.maxY + 1) {
      acc.enemyBoundsViolations.push(
        `${contextLabel}: ${e.type} y=${e.y.toFixed(1)} outside [${e.minY.toFixed(1)}, ${e.maxY.toFixed(1)}]`
      );
    }
  }
  const pickups = snap.pickups || [];
  for (const p of pickups) {
    if (p.y > p.maxY + 1) {
      acc.pickupBoundsViolations.push(
        `${contextLabel}: pickup ${p.type} y=${p.y.toFixed(1)} > maxY=${p.maxY.toFixed(1)}`
      );
    }
    if (p.x >= 940) {
      for (const o of snap.obstacles || []) {
        const d = Math.hypot(p.x - o.x, p.y - o.y);
        if (d < o.r + p.r + 10) {
          acc.pickupObstacleOverlaps.push(
            `${contextLabel}: pickup(${p.type}) at (${p.x.toFixed(0)},${p.y.toFixed(0)}) overlaps ${o.type} dist=${d.toFixed(1)}`
          );
        }
      }
    }
  }
  for (let i = 0; i < pickups.length; i++) {
    for (let j = i + 1; j < pickups.length; j++) {
      const d = Math.hypot(pickups[i].x - pickups[j].x, pickups[i].y - pickups[j].y);
      if (d < 70) {
        acc.pickupClosePairs.push(`${contextLabel}: dist=${d.toFixed(1)}px`);
      }
    }
  }
}

async function waitForAssets(page, timeoutMs = 15000) {
  await page.waitForFunction(
    () => window.__PIKE_TEST__?.getState()?.assetsLoaded?.allLoaded === true,
    null,
    { timeout: timeoutMs }
  );
}

async function dispatchSyntheticPointer(page, selector, type, { pointerId, clientX, clientY, pointerType = 'touch' }) {
  await page.evaluate(
    ({ selector, type, pointerId, clientX, clientY, pointerType }) => {
      const el = document.querySelector(selector);
      if (!el) throw new Error(`Element not found: ${selector}`);
      const ev = new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId,
        pointerType,
        isPrimary: pointerType !== 'touch' ? true : pointerId === 101 || pointerId === 201 || pointerId === 204 || pointerId === 301,
        button: 0,
        buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
        clientX,
        clientY
      });
      el.dispatchEvent(ev);
    },
    { selector, type, pointerId, clientX, clientY, pointerType }
  );
}

async function run() {
  await fs.mkdir(ARTIFACTS_DIR, { recursive: true });
  const expectedAssets = await readExpectedAssets();
  const srv = await startServer(REPO_ROOT);
  let browser;
  const inv = {
    clearanceMismatches: [],
    enemyBoundsViolations: [],
    pickupBoundsViolations: [],
    pickupObstacleOverlaps: [],
    pickupClosePairs: []
  };

  try {
    browser = await launchBrowser();

    // -----------------------------------------------------------------------
    // 1) Verify test=0 disables __PIKE_TEST__ and hides #devPanel
    // -----------------------------------------------------------------------
    {
      const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
      const page = await ctx.newPage();
      attachListeners(page, 'test=0');
      await page.goto(`${srv.url}/demo34/?test=0`, { waitUntil: 'networkidle' });
      const info = await page.evaluate(() => ({
        hasBridge: typeof window.__PIKE_TEST__ !== 'undefined',
        devHidden: document.getElementById('devPanel')?.classList.contains('hidden')
      }));
      assertCheck(!info.hasBridge, 'bridge-disabled-test-0', `window.__PIKE_TEST__ undefined: ${!info.hasBridge}`);
      assertCheck(info.devHidden, 'dev-panel-hidden-test-0', `#devPanel hidden: ${info.devHidden}`);
      await ctx.close();
    }

    // -----------------------------------------------------------------------
    // 2) Main 960x540 smoke sequence with ?test=1
    // -----------------------------------------------------------------------
    {
      const assetStatuses = new Map();
      const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
      const page = await ctx.newPage();
      attachListeners(page, 'smoke-960', { trackAssetResponses: assetStatuses });
      await page.goto(`${srv.url}/demo34/?test=1`, { waitUntil: 'networkidle' });
      await waitForAssets(page);

      const bridgeMethods = await page.evaluate(() =>
        window.__PIKE_TEST__ ? Object.keys(window.__PIKE_TEST__).sort() : []
      );
      const expectedMethods = ['getState', 'renderNow', 'setBotInput', 'startRun', 'step'];
      assertCheck(
        JSON.stringify(bridgeMethods) === JSON.stringify(expectedMethods),
        'bridge-api-surface',
        `methods=${bridgeMethods.join(',')}`
      );

      const initSnap = await page.evaluate(() => window.__PIKE_TEST__.getState());
      const missingAssets = expectedAssets.filter((p) => assetStatuses.get(p) !== 200);
      assertCheck(
        expectedAssets.length === 53 && initSnap.assetsLoaded.total === 53 && initSnap.assetsLoaded.allLoaded && missingAssets.length === 0,
        'all-53-assets-loaded',
        `expected=${expectedAssets.length}, loaded=${initSnap.assetsLoaded.loaded}/${initSnap.assetsLoaded.total}, missing=${missingAssets.join(',') || 'none'}`
      );

      const rockCheck = await page.evaluate(async () => {
        const urls = [
          './assets/obstacle_rock.png',
          './assets/obstacle_rock_2.webp',
          './assets/obstacle_rock_3.webp',
          './assets/obstacle_rock_4.webp'
        ];
        const c = document.createElement('canvas');
        c.width = 16;
        c.height = 16;
        const g = c.getContext('2d');
        const details = [];
        let allOk = true;
        for (const url of urls) {
          const im = new Image();
          im.decoding = 'sync';
          await new Promise((res) => {
            im.onload = res;
            im.onerror = res;
            im.src = url;
          });
          if (typeof im.decode === 'function') {
            try { await im.decode(); } catch {}
          }
          g.clearRect(0, 0, 16, 16);
          let nonZeroAlpha = 0;
          if (im.naturalWidth > 0 && im.naturalHeight > 0) {
            g.drawImage(im, 0, 0, 16, 16);
            const data = g.getImageData(0, 0, 16, 16).data;
            for (let i = 3; i < data.length; i += 4) {
              if (data[i] > 0) nonZeroAlpha++;
            }
          }
          const ok = im.naturalWidth > 0 && im.naturalHeight > 0 && nonZeroAlpha > 0;
          if (!ok) allOk = false;
          details.push(`${url.split('/').pop()}:${im.naturalWidth}x${im.naturalHeight}:a=${nonZeroAlpha}`);
        }
        return { allOk, detail: details.join(', ') };
      });
      assertCheck(rockCheck.allOk, 'rock-variants-decodable', rockCheck.detail);

      await saveShot(page, '01-start-960x540.png');

      // Start Level 1
      await page.click('#btnStart');
      await page.waitForTimeout(120);
      const progressVisible = await page.evaluate(
        () => !document.getElementById('approachProgressWrap')?.classList.contains('hidden')
      );
      assertCheck(progressVisible, 'approach-progress-visible', `visible=${progressVisible}`);

      const startBoat = await page.evaluate(() => window.__PIKE_TEST__.getState().boat);
      // Freeze briefly to advance deterministically to ~5% while steering right/up
      await page.click('#btnDevFreeze');
      const snap05 = await page.evaluate(() => {
        window.__PIKE_TEST__.setBotInput({ moveX: 0.7, moveY: -0.45, fireTap: false });
        let s = window.__PIKE_TEST__.getState();
        let guard = 0;
        while (s.approachPct < 5 && guard < 120) {
          s = window.__PIKE_TEST__.step(6);
          guard += 1;
        }
        window.__PIKE_TEST__.setBotInput({ moveX: 0, moveY: 0 });
        window.__PIKE_TEST__.renderNow();
        return s;
      });
      sampleInvariants(snap05, inv, 'approach-05pct');
      assertCheck(
        snap05.approachPct >= 4.5 && snap05.approachPct <= 8 && Math.hypot(snap05.boat.x - startBoat.x, snap05.boat.y - startBoat.y) > 20,
        'approach-05pct-boat-movement',
        `pct=${snap05.approachPct}%, boat=(${snap05.boat.x.toFixed(1)},${snap05.boat.y.toFixed(1)})`
      );
      await saveShot(page, '02-approach-05pct-960x540.png');

      // Unfreeze, enable GOD + DBG, jump to Teaser #1 (20%)
      await page.click('#btnDevFreeze');
      await page.click('#btnDevGod');
      await page.click('#btnDevDbg');
      await page.click('#btnDevTeaser');
      await page.click('#btnDevFreeze');

      const t1Strike = await page.evaluate(() => {
        let s = window.__PIKE_TEST__.getState();
        for (let i = 0; i < 280; i++) {
          if (s.boss.isTeaser && s.boss.state === 'strike') {
            window.__PIKE_TEST__.setBotInput({ moveX: 0, moveY: (s.boss.y - s.boat.y) * 0.02, fireTap: i % 5 === 0 });
          } else {
            window.__PIKE_TEST__.setBotInput({ moveX: 0, moveY: 0, fireTap: i % 6 === 0 });
          }
          s = window.__PIKE_TEST__.step(2);
          if (s.boss.isTeaser && s.boss.state === 'strike' && s.whirlpools.length > 0 && s.tailWaves.length > 0) {
            window.__PIKE_TEST__.renderNow();
            return s;
          }
        }
        window.__PIKE_TEST__.renderNow();
        return s;
      });
      sampleInvariants(t1Strike, inv, 'teaser1-strike');
      assertCheck(
        t1Strike.boss.isTeaser && t1Strike.whirlpools.length > 0 && t1Strike.tailWaves.length > 0,
        'teaser1-active-frame-hazards',
        `pct=${t1Strike.approachPct}%, isTeaser=${t1Strike.boss.isTeaser}, wp=${t1Strike.whirlpools.length}, tw=${t1Strike.tailWaves.length}`
      );
      const t1WpOk = t1Strike.whirlpools.every((wp) => wp.y - wp.ry >= 184 - 2);
      assertCheck(
        t1WpOk,
        'teaser1-whirlpool-below-bank',
        t1Strike.whirlpools.map((wp) => `top=${(wp.y - wp.ry).toFixed(1)}`).join(', ') || 'none'
      );
      await saveShot(page, '03-teaser1-20pct-960x540.png');

      const t1 = await page.evaluate(() => {
        let maxAppearDmg = 0;
        let cappedSeen = false;
        let s = window.__PIKE_TEST__.getState();
        maxAppearDmg = Math.max(maxAppearDmg, s.boss.teaserDamageThisAppear || 0);
        if (s.boss.teaserHitsCapped) cappedSeen = true;
        for (let i = 0; i < 360; i++) {
          window.__PIKE_TEST__.setBotInput({ moveX: 0, moveY: (s.boss.y - s.boat.y) * 0.02, fireTap: i % 4 === 0 });
          s = window.__PIKE_TEST__.step(2);
          if (s.boss.teaserDamageThisAppear > maxAppearDmg) maxAppearDmg = s.boss.teaserDamageThisAppear;
          if (s.stats.maxTeaserAppearDamage > maxAppearDmg) maxAppearDmg = s.stats.maxTeaserAppearDamage;
          if (s.boss.teaserHitsCapped) cappedSeen = true;
          if (!s.boss.isTeaser) break;
        }
        return { maxAppearDmg, cappedSeen, maxHp: s.boss.maxHp };
      });
      const t1Cap = t1.maxHp * 0.05;
      assertCheck(
        t1.maxAppearDmg <= t1Cap + 1e-6 && t1.cappedSeen,
        'teaser1-damage-cap-5pct',
        `maxAppearDmg=${t1.maxAppearDmg.toFixed(1)} / cap=${t1Cap.toFixed(1)}, capped=${t1.cappedSeen}`
      );

      // Jump to Teaser #2 (55%)
      await page.click('#btnDevTeaser');
      await page.click('#btnDevFreeze');
      const t2Strike = await page.evaluate(() => {
        let s = window.__PIKE_TEST__.getState();
        for (let i = 0; i < 280; i++) {
          window.__PIKE_TEST__.setBotInput({
            moveX: 0.4 * (s.boat.x < 340 ? 1 : 0),
            moveY: (s.boss.y - s.boat.y) * 0.02,
            fireTap: i % 4 === 0
          });
          s = window.__PIKE_TEST__.step(2);
          if (s.boss.isTeaser && s.boss.state === 'strike' && s.whirlpools.length > 0 && s.tailWaves.length > 0) {
            window.__PIKE_TEST__.renderNow();
            return s;
          }
        }
        window.__PIKE_TEST__.renderNow();
        return s;
      });
      sampleInvariants(t2Strike, inv, 'teaser2-strike');
      assertCheck(
        t2Strike.boss.isTeaser && t2Strike.whirlpools.length > 0 && t2Strike.tailWaves.length > 0,
        'teaser2-active-frame-hazards',
        `pct=${t2Strike.approachPct}%, isTeaser=${t2Strike.boss.isTeaser}, wp=${t2Strike.whirlpools.length}, tw=${t2Strike.tailWaves.length}`
      );
      const t2WpOk = t2Strike.whirlpools.every((wp) => wp.y - wp.ry >= 184 - 2);
      assertCheck(
        t2WpOk,
        'teaser2-whirlpool-below-bank',
        t2Strike.whirlpools.map((wp) => `top=${(wp.y - wp.ry).toFixed(1)}`).join(', ') || 'none'
      );
      await saveShot(page, '04-teaser2-55pct-960x540.png');

      // Advance ~0.97s past strike onset so whirlpools (0.8s) and tailWave #1 (0.55s) are both active
      await page.evaluate(() => {
        let s = window.__PIKE_TEST__.getState();
        for (let i = 0; i < 29; i++) {
          if (!s.boss.isTeaser) break;
          window.__PIKE_TEST__.setBotInput({ moveX: 0, moveY: 0, fireTap: false });
          s = window.__PIKE_TEST__.step(2);
        }
        window.__PIKE_TEST__.renderNow();
      });
      await saveShot(page, '04b-teaser2-active-960x540.png');

      const t2 = await page.evaluate(() => {
        let maxAppearDmg = 0;
        let maxTotalDmg = 0;
        let cappedSeen = false;
        let s = window.__PIKE_TEST__.getState();
        maxAppearDmg = Math.max(maxAppearDmg, s.boss.teaserDamageThisAppear || 0);
        maxTotalDmg = Math.max(maxTotalDmg, s.stats.teaserTotalDamage || 0);
        if (s.boss.teaserHitsCapped) cappedSeen = true;
        for (let i = 0; i < 360; i++) {
          window.__PIKE_TEST__.setBotInput({
            moveX: 0.4 * (s.boat.x < 340 ? 1 : 0),
            moveY: (s.boss.y - s.boat.y) * 0.02,
            fireTap: i % 4 === 0
          });
          s = window.__PIKE_TEST__.step(2);
          if (s.boss.teaserDamageThisAppear > maxAppearDmg) maxAppearDmg = s.boss.teaserDamageThisAppear;
          if (s.stats.teaserTotalDamage > maxTotalDmg) maxTotalDmg = s.stats.teaserTotalDamage;
          if (s.boss.teaserHitsCapped) cappedSeen = true;
          if (!s.boss.isTeaser) break;
        }
        return { maxAppearDmg, maxTotalDmg, cappedSeen, maxHp: s.boss.maxHp };
      });
      const t2AppearCap = t2.maxHp * 0.05;
      const t2TotalCap = t2.maxHp * 0.1;
      assertCheck(
        t2.maxAppearDmg <= t2AppearCap + 1e-6 && t2.maxTotalDmg <= t2TotalCap + 1e-6 && t2.cappedSeen,
        'teaser2-damage-cap-10pct-total',
        `appearDmg=${t2.maxAppearDmg.toFixed(1)}/${t2AppearCap.toFixed(1)}, totalDmg=${t2.maxTotalDmg.toFixed(1)}/${t2TotalCap.toFixed(1)}, capped=${t2.cappedSeen}`
      );

      // Step frozen 55% -> 95% (sampling placement invariants along the way)
      const coveSnap = await page.evaluate(() => {
        const samples = [];
        window.__PIKE_TEST__.setBotInput({ moveX: 0, moveY: 0, fireTap: false });
        let s = window.__PIKE_TEST__.getState();
        let guard = 0;
        while (s.rawMode === 'approach' && s.approachPct < 95 && guard < 120) {
          s = window.__PIKE_TEST__.step(30);
          samples.push({
            label: `approach-${Math.round(s.approachPct)}pct`,
            enemies: s.enemies,
            pickups: s.pickups,
            obstacles: s.obstacles,
            river: s.river
          });
          guard += 1;
        }
        window.__PIKE_TEST__.renderNow();
        return { snap: s, samples };
      });
      for (const s of coveSnap.samples) sampleInvariants(s, inv, s.label);
      assertCheck(
        coveSnap.snap.rawMode === 'approach' && coveSnap.snap.coveX > 0 && coveSnap.snap.coveX < 960,
        'cove-entry-95pct-scroll',
        `pct=${coveSnap.snap.approachPct}%, coveX=${coveSnap.snap.coveX.toFixed(1)}`
      );
      await saveShot(page, '05-cove-entry-95pct-960x540.png');

      // Jump to Boss (100%)
      await page.click('#btnDevBoss');
      await page.waitForTimeout(180);
      const bossSnap = await page.evaluate(() => window.__PIKE_TEST__.getState());
      sampleInvariants(bossSnap, inv, 'boss-100pct');
      const parts = (bossSnap.boss.hitCircles || []).map((c) => c.part).join(',');
      assertCheck(
        bossSnap.rawMode === 'boss' && bossSnap.approachPct === 100 && bossSnap.coveX === 0 && bossSnap.boss.active && bossSnap.debugOverlay,
        'boss-100pct-dbg',
        `rawMode=${bossSnap.rawMode}, pct=${bossSnap.approachPct}, coveX=${bossSnap.coveX}, bossHp=${bossSnap.boss.hp}/${bossSnap.boss.maxHp}`
      );
      assertCheck(
        parts === 'head,torso,tail',
        'boss-multi-circle-hitbox',
        `parts=${parts}`
      );

      // Verify #devPanel does not overlap #scoreText, #hudDiffBadge, or visible #bannerText on 960x540
      const bossLayout = await page.evaluate(() => {
        const rectOf = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
        };
        const intersects = (a, b) => a && b && a.width > 0 && b.width > 0 && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
        const devR = rectOf('#devPanel');
        const diffR = rectOf('#hudDiffBadge');
        const scoreR = rectOf('#scoreText');
        const bannerWrap = document.getElementById('banner');
        const bannerR = bannerWrap && !bannerWrap.classList.contains('hidden') ? rectOf('#bannerText') : null;
        return {
          devH: devR?.height || 0,
          hitDiff: intersects(devR, diffR),
          hitScore: intersects(devR, scoreR),
          hitBanner: intersects(devR, bannerR),
          devR,
          diffR,
          scoreR,
          bannerR
        };
      });
      assertCheck(
        bossLayout.devH <= 36 && !bossLayout.hitDiff && !bossLayout.hitScore && !bossLayout.hitBanner,
        'devpanel-no-overlap-960x540',
        `devH=${bossLayout.devH.toFixed(1)}, hitDiff=${bossLayout.hitDiff}, hitScore=${bossLayout.hitScore}, hitBanner=${bossLayout.hitBanner}`
      );
      await saveShot(page, '06-boss-dbg-960x540.png');

      // Freeze + Step + blur/visibilitychange must NOT auto-pause
      await page.click('#btnDevFreeze');
      const tFrozen0 = await page.evaluate(() => window.__PIKE_TEST__.getState().time);
      await page.waitForTimeout(160);
      const tFrozen1 = await page.evaluate(() => window.__PIKE_TEST__.getState().time);
      await page.click('#btnDevStep');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const tStepped = await page.evaluate(() => window.__PIKE_TEST__.getState().time);
      await page.waitForTimeout(160);
      const tAfterStep = await page.evaluate(() => window.__PIKE_TEST__.getState().time);
      const dtStep = tStepped - tFrozen1;
      assertCheck(
        Math.abs(tFrozen1 - tFrozen0) < 1e-6 &&
          Math.abs(dtStep - 1 / 60) < 0.002 &&
          Math.abs(tAfterStep - tStepped) < 1e-6,
        'freeze-and-step-exact-1-60s',
        `frozenDelta=${(tFrozen1 - tFrozen0).toFixed(5)}, stepDt=${dtStep.toFixed(5)}, postStepDelta=${(tAfterStep - tStepped).toFixed(5)}`
      );

      const blurRes = await page.evaluate(() => {
        window.dispatchEvent(new Event('blur'));
        const origDesc = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden') || Object.getOwnPropertyDescriptor(document, 'hidden');
        try {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
          document.dispatchEvent(new Event('visibilitychange'));
        } finally {
          if (origDesc) Object.defineProperty(document, 'hidden', origDesc);
          else delete document.hidden;
        }
        return {
          mode: window.__PIKE_TEST__.getState().mode,
          paused: window.__PIKE_TEST__.getState().paused,
          pauseHidden: document.getElementById('pauseOverlay')?.classList.contains('hidden')
        };
      });
      assertCheck(
        blurRes.mode !== 'paused' && !blurRes.paused && blurRes.pauseHidden,
        'freeze-blocks-autopause-on-blur-visibility',
        `mode=${blurRes.mode}, paused=${blurRes.paused}, pauseHidden=${blurRes.pauseHidden}`
      );
      await saveShot(page, '07-boss-freeze-step-960x540.png');

      // Fast win & lose verification for #scoreText === #endScore === state.score and approachPct === 100 on boss lose
      const winSync = await page.evaluate(() => {
        const api = window.__PIKE_TEST__;
        let s = api.startRun({ difficulty: 'easy', skipToBoss: true, god: true });
        for (let i = 0; i < 600 && s.mode === 'playing'; i++) {
          const ty = s.boss.isDeepDive ? 320 : s.boss.y;
          api.setBotInput({
            moveX: s.boat.x < 420 ? 0.6 : 0,
            moveY: (ty - s.boat.y) * 0.03,
            fireTap: i % 2 === 0,
            specialTap: !s.boat.specialActive && s.boat.specialCharge >= 100,
            fireHold: s.boat.specialActive
          });
          s = api.step(4);
        }
        return {
          mode: s.mode,
          score: s.score,
          approachPct: s.approachPct,
          hudScore: Number(document.getElementById('scoreText')?.textContent),
          modalScore: Number(document.getElementById('endScore')?.textContent)
        };
      });
      assertCheck(
        winSync.mode === 'win' && winSync.score >= 1000 && winSync.hudScore === winSync.score && winSync.modalScore === winSync.score,
        'victory-score-sync',
        `mode=${winSync.mode}, state=${winSync.score}, hud=${winSync.hudScore}, modal=${winSync.modalScore}`
      );

      const loseSync = await page.evaluate(() => {
        const api = window.__PIKE_TEST__;
        let s = api.startRun({ difficulty: 'hard', skipToBoss: true, god: false });
        for (let i = 0; i < 1200 && s.mode === 'playing'; i++) {
          // Steer toward active boss to trigger a real boss-phase defeat
          const tx = Math.min(500, s.boss.x);
          api.setBotInput({ moveX: (tx - s.boat.x) * 0.02, moveY: (s.boss.y - s.boat.y) * 0.02 });
          s = api.step(6);
        }
        return {
          mode: s.mode,
          approachPct: s.approachPct,
          score: s.score,
          hudScore: Number(document.getElementById('scoreText')?.textContent),
          modalScore: Number(document.getElementById('endScore')?.textContent)
        };
      });
      assertCheck(
        loseSync.mode === 'lose' && loseSync.approachPct === 100 && loseSync.hudScore === loseSync.score && loseSync.modalScore === loseSync.score,
        'lose-approachPct-and-score-sync',
        `mode=${loseSync.mode}, pct=${loseSync.approachPct}, state=${loseSync.score}, hud=${loseSync.hudScore}, modal=${loseSync.modalScore}`
      );

      await ctx.close();
    }

    // -----------------------------------------------------------------------
    // 3) Touch physics (29bdfd7), floating anchor, multitouch isolation, resetInput
    // -----------------------------------------------------------------------
    {
      const ctx = await browser.newContext({
        viewport: { width: 960, height: 540 },
        hasTouch: true,
        isMobile: true
      });
      const page = await ctx.newPage();
      attachListeners(page, 'touch-960');
      await page.goto(`${srv.url}/demo34/?test=1`, { waitUntil: 'networkidle' });
      await waitForAssets(page);
      await page.click('#btnStart');
      await page.click('#btnDevGod');

      // Activate touch UI via synthetic touch pointerdown
      await dispatchSyntheticPointer(page, '#demoCanvas', 'pointerdown', { pointerId: 99, clientX: 480, clientY: 260, pointerType: 'touch' });
      await dispatchSyntheticPointer(page, '#demoCanvas', 'pointerup', { pointerId: 99, clientX: 480, clientY: 260, pointerType: 'touch' });
      await page.waitForTimeout(80);

      const touchActionMap = await page.evaluate(() => {
        const ids = ['joystickZone', 'fireZone', 'btnFire', 'btnDash', 'btnSpecial'];
        const out = {};
        for (const id of ids) {
          const el = document.getElementById(id);
          out[id] = el ? getComputedStyle(el).touchAction : null;
        }
        return out;
      });
      const allTouchNone = Object.values(touchActionMap).every((v) => v === 'none');
      assertCheck(allTouchNone, 'touch-action-none', JSON.stringify(touchActionMap));

      // Floating anchor + ramp + glide check
      const zoneBox = await page.locator('#joystickZone').boundingBox();
      const baseBefore = await page.evaluate(() => window.__PIKE_TEST__.getState().joystick.baseRect);
      const anchorX = zoneBox.x + Math.min(180, zoneBox.width * 0.52);
      const anchorY = zoneBox.y + Math.min(150, zoneBox.height * 0.45);
      await dispatchSyntheticPointer(page, '#joystickZone', 'pointerdown', { pointerId: 101, clientX: anchorX, clientY: anchorY });
      const afterDown = await page.evaluate(() => ({
        js: window.__PIKE_TEST__.getState().joystick,
        activeClass: document.getElementById('joystickBase')?.classList.contains('is-active')
      }));
      const baseCx = afterDown.js.baseRect.left + afterDown.js.baseRect.width * 0.5;
      const baseCy = afterDown.js.baseRect.top + afterDown.js.baseRect.height * 0.5;
      const movedAnchor =
        Math.hypot(baseCx - anchorX, baseCy - anchorY) < 6 &&
        Math.hypot(baseCx - (baseBefore.left + baseBefore.width * 0.5), baseCy - (baseBefore.top + baseBefore.height * 0.5)) > 20;
      assertCheck(
        movedAnchor && afterDown.activeClass && afterDown.js.boatPointerId === 101,
        'floating-joystick-anchor',
        `touch=(${anchorX.toFixed(0)},${anchorY.toFixed(0)}), baseCenter=(${baseCx.toFixed(0)},${baseCy.toFixed(0)}), active=${afterDown.activeClass}`
      );

      // Drag rightwards to max deflection and sample speed ramp
      await dispatchSyntheticPointer(page, '#joystickZone', 'pointermove', { pointerId: 101, clientX: anchorX + 60, clientY: anchorY });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
      const early = await page.evaluate(() => window.__PIKE_TEST__.getState());
      let maxSpeed = early.boat.speed;
      for (let i = 0; i < 6; i++) {
        await page.waitForTimeout(80);
        const s = await page.evaluate(() => window.__PIKE_TEST__.getState());
        if (s.boat.speed > maxSpeed) maxSpeed = s.boat.speed;
      }
      const steady = await page.evaluate(() => window.__PIKE_TEST__.getState());
      assertCheck(
        early.joystick.smoothX > 0 && early.boat.speed < 340 && maxSpeed <= 360 && steady.boat.speed > 180,
        'boat-smooth-accel-and-cap-355',
        `earlySpd=${early.boat.speed.toFixed(1)}, steadySpd=${steady.boat.speed.toFixed(1)}, maxSpd=${maxSpeed.toFixed(1)}, smoothX=${early.joystick.smoothX.toFixed(2)}`
      );

      // Pointerup should reset anchor & joystick pointer immediately, while boat glides smoothly via decelLerp
      await dispatchSyntheticPointer(page, '#joystickZone', 'pointerup', { pointerId: 101, clientX: anchorX + 60, clientY: anchorY });
      const immediateRelease = await page.evaluate(() => ({
        js: window.__PIKE_TEST__.getState().joystick,
        boat: window.__PIKE_TEST__.getState().boat,
        inlineLeft: document.getElementById('joystickBase')?.style.left,
        inlineTop: document.getElementById('joystickBase')?.style.top,
        inlineBottom: document.getElementById('joystickBase')?.style.bottom
      }));
      await page.waitForTimeout(900);
      const afterGlide = await page.evaluate(() => window.__PIKE_TEST__.getState().boat);
      assertCheck(
        !immediateRelease.js.active &&
          immediateRelease.js.boatPointerId === null &&
          immediateRelease.inlineLeft === '' &&
          immediateRelease.inlineTop === '' &&
          immediateRelease.inlineBottom === '' &&
          immediateRelease.boat.vx > 15 &&
          afterGlide.vx === 0,
        'joystick-release-smooth-glide',
        `immediateVx=${immediateRelease.boat.vx.toFixed(1)}, after900msVx=${afterGlide.vx.toFixed(1)}, inlineCleared=${immediateRelease.inlineLeft === ''}`
      );

      // Multitouch isolation: boat (201) + fire (202) + dash (203)
      const fireBox = await page.locator('#btnFire').boundingBox();
      const dashBox = await page.locator('#btnDash').boundingBox();
      await dispatchSyntheticPointer(page, '#joystickZone', 'pointerdown', { pointerId: 201, clientX: anchorX, clientY: anchorY });
      await dispatchSyntheticPointer(page, '#joystickZone', 'pointermove', { pointerId: 201, clientX: anchorX + 45, clientY: anchorY - 10 });
      await dispatchSyntheticPointer(page, '#btnFire', 'pointerdown', {
        pointerId: 202,
        clientX: fireBox.x + fireBox.width * 0.5,
        clientY: fireBox.y + fireBox.height * 0.5
      });
      await dispatchSyntheticPointer(page, '#btnDash', 'pointerdown', {
        pointerId: 203,
        clientX: dashBox.x + dashBox.width * 0.5,
        clientY: dashBox.y + dashBox.height * 0.5
      });
      const mtHeld = await page.evaluate(() => window.__PIKE_TEST__.getState().joystick);
      await dispatchSyntheticPointer(page, '#btnFire', 'pointerup', {
        pointerId: 202,
        clientX: fireBox.x + fireBox.width * 0.5,
        clientY: fireBox.y + fireBox.height * 0.5
      });
      await dispatchSyntheticPointer(page, '#btnDash', 'pointerup', {
        pointerId: 203,
        clientX: dashBox.x + dashBox.width * 0.5,
        clientY: dashBox.y + dashBox.height * 0.5
      });
      const mtAfterPartial = await page.evaluate(() => window.__PIKE_TEST__.getState().joystick);
      await dispatchSyntheticPointer(page, '#joystickZone', 'pointercancel', { pointerId: 201, clientX: anchorX + 45, clientY: anchorY - 10 });
      const mtAfterCancel = await page.evaluate(() => ({
        js: window.__PIKE_TEST__.getState().joystick,
        activeClass: document.getElementById('joystickBase')?.classList.contains('is-active')
      }));
      assertCheck(
        mtHeld.boatPointerId === 201 &&
          mtHeld.firePointerId === 202 &&
          mtHeld.dashPointerId === 203 &&
          mtAfterPartial.boatPointerId === 201 &&
          mtAfterPartial.firePointerId === null &&
          mtAfterPartial.dashPointerId === null &&
          mtAfterCancel.js.boatPointerId === null &&
          !mtAfterCancel.js.active &&
          !mtAfterCancel.activeClass,
        'multitouch-isolation-and-pointercancel',
        `held=(${mtHeld.boatPointerId},${mtHeld.firePointerId},${mtHeld.dashPointerId}), cancelCleared=${mtAfterCancel.js.boatPointerId === null}`
      );

      // lostpointercapture check
      await dispatchSyntheticPointer(page, '#joystickZone', 'pointerdown', { pointerId: 204, clientX: anchorX, clientY: anchorY });
      await dispatchSyntheticPointer(page, '#joystickZone', 'lostpointercapture', { pointerId: 204, clientX: anchorX, clientY: anchorY });
      const afterLost = await page.evaluate(() => ({
        js: window.__PIKE_TEST__.getState().joystick,
        activeClass: document.getElementById('joystickBase')?.classList.contains('is-active')
      }));
      assertCheck(
        afterLost.js.boatPointerId === null && !afterLost.js.active && !afterLost.activeClass,
        'joystick-lostpointercapture-reset',
        `boatPointerId=${afterLost.js.boatPointerId}, active=${afterLost.js.active}`
      );

      // resetInput() via pause while moving
      await dispatchSyntheticPointer(page, '#joystickZone', 'pointerdown', { pointerId: 301, clientX: anchorX, clientY: anchorY });
      await dispatchSyntheticPointer(page, '#joystickZone', 'pointermove', { pointerId: 301, clientX: anchorX + 60, clientY: anchorY });
      await page.waitForTimeout(220);
      const beforePause = await page.evaluate(() => window.__PIKE_TEST__.getState());
      await page.click('#btnPause');
      const atPause = await page.evaluate(() => window.__PIKE_TEST__.getState());
      await page.click('#btnResume');
      assertCheck(
        beforePause.boat.vx > 40 &&
          beforePause.joystick.smoothX > 0.2 &&
          atPause.joystick.smoothX === 0 &&
          atPause.joystick.smoothY === 0 &&
          atPause.boat.vx === 0 &&
          atPause.boat.vy === 0,
        'reset-input-zeros-velocity-and-smooth',
        `beforeVx=${beforePause.boat.vx.toFixed(1)}, atPause=(smoothX:${atPause.joystick.smoothX},vx:${atPause.boat.vx})`
      );
      await ctx.close();
    }

    // -----------------------------------------------------------------------
    // 4) Narrow landscape layout checks (760x360 and 560x320)
    // -----------------------------------------------------------------------
    for (const cfg of [
      { width: 760, height: 360, expectedJoyW: 84, shot: '08-layout-760x360.png' },
      { width: 560, height: 320, expectedJoyW: 76, shot: '09-layout-560x320.png' }
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: cfg.width, height: cfg.height },
        hasTouch: true,
        isMobile: true
      });
      const page = await ctx.newPage();
      attachListeners(page, `layout-${cfg.width}x${cfg.height}`);
      await page.goto(`${srv.url}/demo34/?test=1`, { waitUntil: 'networkidle' });
      await waitForAssets(page);
      await page.click('#btnStart');
      await dispatchSyntheticPointer(page, '#demoCanvas', 'pointerdown', { pointerId: 91, clientX: 280, clientY: 160, pointerType: 'touch' });
      await dispatchSyntheticPointer(page, '#demoCanvas', 'pointerup', { pointerId: 91, clientX: 280, clientY: 160, pointerType: 'touch' });
      await page.waitForTimeout(160);

      const layout = await page.evaluate(({ vw, vh }) => {
        const rectOf = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
        };
        const intersects = (a, b) =>
          a && b && a.width > 0 && b.width > 0 && a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
        const selectors = [
          '#devPanel',
          '#approachProgressWrap',
          '#demoBadge',
          '#hudDiffBadge',
          '#scoreText',
          '.bottom-right-controls',
          '#btnFire',
          '#btnDash',
          '#btnSpecial'
        ];
        const boxes = {};
        const overflows = [];
        for (const s of selectors) {
          const r = rectOf(s);
          boxes[s] = r;
          if (!r || r.width === 0 || r.height === 0) continue;
          if (r.left < -2 || r.top < -2 || r.right > vw + 2 || r.bottom > vh + 2) {
            overflows.push({ selector: s, rect: r });
          }
        }
        const devPanelRect = boxes['#devPanel'];
        const diffRect = boxes['#hudDiffBadge'];
        const scoreRect = boxes['#scoreText'];
        const bannerEl = document.getElementById('banner');
        const bannerRect = bannerEl && !bannerEl.classList.contains('hidden') ? rectOf('#bannerText') : null;
        return {
          joystickBaseW: rectOf('#joystickBase')?.width,
          overflows,
          devPanelHeight: devPanelRect?.height || 0,
          devPanelOverlapsScore: intersects(devPanelRect, scoreRect),
          devPanelOverlapsDiff: intersects(devPanelRect, diffRect),
          devPanelOverlapsBanner: intersects(devPanelRect, bannerRect),
          scoreRect,
          diffRect,
          bannerRect,
          devPanelRect
        };
      }, { vw: cfg.width, vh: cfg.height });

      assertCheck(
        Math.abs(layout.joystickBaseW - cfg.expectedJoyW) <= 1,
        `joystick-size-${cfg.width}x${cfg.height}`,
        `actual=${layout.joystickBaseW}px, expected=${cfg.expectedJoyW}px`
      );
      if (layout.overflows.length > 0) {
        layoutIssues.push({ viewport: `${cfg.width}x${cfg.height}`, type: 'overflow', details: layout.overflows });
      }
      assertCheck(
        layout.overflows.length === 0,
        `hud-no-overflow-${cfg.width}x${cfg.height}`,
        layout.overflows.length === 0
          ? 'all HUD elements inside viewport'
          : layout.overflows.map((o) => `${o.selector}(${o.rect.left.toFixed(0)},${o.rect.top.toFixed(0)}..${o.rect.right.toFixed(0)},${o.rect.bottom.toFixed(0)})`).join('; '),
        'fail'
      );
      const anyDevOverlap =
        layout.devPanelHeight > 36 ||
        layout.devPanelOverlapsScore ||
        layout.devPanelOverlapsDiff ||
        layout.devPanelOverlapsBanner;
      if (anyDevOverlap) {
        layoutIssues.push({
          viewport: `${cfg.width}x${cfg.height}`,
          type: 'devPanel-overlap-or-wrap',
          devPanelHeight: layout.devPanelHeight,
          devPanelRect: layout.devPanelRect,
          diffRect: layout.diffRect,
          scoreRect: layout.scoreRect,
          bannerRect: layout.bannerRect
        });
      }
      assertCheck(
        !anyDevOverlap,
        `devpanel-no-overlap-${cfg.width}x${cfg.height}`,
        `h=${layout.devPanelHeight.toFixed(1)}, hitDiff=${layout.devPanelOverlapsDiff}, hitScore=${layout.devPanelOverlapsScore}, hitBanner=${layout.devPanelOverlapsBanner}, dev=(${layout.devPanelRect?.left.toFixed(0)}..${layout.devPanelRect?.right.toFixed(0)},y=${layout.devPanelRect?.top.toFixed(0)}..${layout.devPanelRect?.bottom.toFixed(0)}), diffRight=${layout.diffRect?.right.toFixed(0)}, bannerTop=${layout.bannerRect?.top.toFixed(0)}`,
        'fail'
      );
      await saveShot(page, cfg.shot);
      await ctx.close();
    }

    // -----------------------------------------------------------------------
    // 5) Aggregate placement invariants & error checks
    // -----------------------------------------------------------------------
    assertCheck(
      inv.clearanceMismatches.length === 0 && inv.enemyBoundsViolations.length === 0,
      'enemy-bounds-invariant',
      inv.enemyBoundsViolations.length === 0 && inv.clearanceMismatches.length === 0
        ? 'all sampled enemies inside [enemyMinYByType, enemyMaxY], bottomClearance=19'
        : [...inv.clearanceMismatches, ...inv.enemyBoundsViolations].slice(0, 5).join(' | ')
    );
    assertCheck(
      inv.pickupBoundsViolations.length === 0 && inv.pickupObstacleOverlaps.length === 0,
      'pickup-bounds-and-obstacle-clearance',
      inv.pickupBoundsViolations.length === 0 && inv.pickupObstacleOverlaps.length === 0
        ? 'all sampled pickups within bounds and clear of obstacle centers'
        : [...inv.pickupBoundsViolations, ...inv.pickupObstacleOverlaps].slice(0, 5).join(' | ')
    );
    if (inv.pickupClosePairs.length > 0) {
      record('warn', 'pickup-spacing-70px', inv.pickupClosePairs.slice(0, 5).join(' | '));
    } else {
      record('pass', 'pickup-spacing-70px', 'no close pickup pairs (<70px) detected');
    }

    assertCheck(errors.length === 0, 'no-console-or-page-errors', errors.length === 0 ? '0 errors' : errors.slice(0, 5).join(' | '));
    assertCheck(httpErrors.length === 0, 'no-http-4xx-5xx', httpErrors.length === 0 ? '0 http errors' : httpErrors.slice(0, 5).join(' | '));
  } finally {
    if (browser) await browser.close();
    await srv.close();
  }

  const counts = {
    pass: checks.filter((c) => c.status === 'pass').length,
    warn: checks.filter((c) => c.status === 'warn').length,
    fail: checks.filter((c) => c.status === 'fail').length
  };

  const report = {
    generatedAt: new Date().toISOString(),
    counts,
    checks,
    errors,
    httpErrors,
    layoutIssues,
    invariants: inv,
    screenshots
  };
  await fs.writeFile(path.join(ARTIFACTS_DIR, 'smoke-report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(`\nSmoke summary: PASS=${counts.pass} WARN=${counts.warn} FAIL=${counts.fail}`);
  if (counts.fail > 0) {
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error('smoke.mjs crashed:', err);
  process.exit(1);
});
