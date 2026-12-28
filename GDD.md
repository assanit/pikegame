# GDD — MEGA-PIKE (МЕГАЩУКА — Погоня по річці)

## Concept
Top-down 2D river-chase arcade shooter set in Ukrainian river waters. Two fishermen pilot a rowboat down a scrolling river, dodging hazards, fighting four enemy fish types, and pursuing the giant 3-phase Mega-Pike boss through an intro cutscene, chase phase, lake transition, and boss arena fight.

## Tech Stack (v2.1a)
- HTML5 Canvas 2D (`480x853` logical 9:16 portrait, HiDPI `dpr <= 2`, fixed-cap `dt <= 0.05`)
- Flat native ES modules (no build step, relative `.js` imports, GitHub Pages ready)
- Self-contained CSS (`styles.css`, zero external CDN dependencies) with `env(safe-area-inset-*)` Android edge-to-edge support
- Procedural Web Audio API SFX engine (`audio.js`) with `suspend`/`resume`, mute, and rapid-tap gain bus overlap guard
- Persisted difficulty via safe `localStorage` wrappers (`safeGet`/`safeSet`, key `pikegame_save_v1`)

## Controls
- **Move (Desktop):** `WASD` or Arrow keys
- **Move (Touch):** Drag the boat on canvas (thumb offset on narrow screens)
- **Fire (Manual, Edge-Triggered):** 1 tap / LMB click = 1 bullet (`10` dmg, `0.18s` cooldown, `8`-round mag, `0.9s` reload); holding does NOT auto-fire
- **Touch Buttons:** Always-visible `#btnFire` («ВОГОНЬ») + `#btnDash` («РИВОК!») under right thumb (with room reserved for v2.1b special), plus `#btnReload` («ЗАРЯД»)
- **Desktop Keys:** LMB fire · `R` reload · `Space`/`Shift` dash · `P`/`Esc` pause

## Difficulty Presets (v2.1a)
Base v2.0 boat HP = `5`; enemy keys: `perch`, `torpedo`, `pike` (`smallPike`), `spitter`.
- **Новачок (`easy`):** Boat `6` HP · Enemies `10/10/20/30` · Boss `360` HP (river floor `65%`) · Speed/Spawn `0.85x` · Stun `1.8s` (`1.35x` dmg)
- **Рибалка (`normal`, default):** Boat `5` HP · Enemies `20/20/30/40` · Boss `520` HP (river floor `70%`) · Speed/Spawn `1.0x` · Stun `1.45s` (`1.25x` dmg)
- **Хижак (`hard`):** Boat `4` HP · Enemies `30/30/40/60` · Boss `720` HP (river floor `75%`) · Speed/Spawn `1.2x` · Stun `1.15s` (`1.2x` dmg)

## Repository Files
- `index.html` — v2.1a entry page (`viewport-fit=cover`, difficulty picker, HUD/pause difficulty badges, local CSS, ES module loader).
- `styles.css` — Local layout, HUD, overlays, difficulty picker, thumb-ergonomic `#btnFire`, and safe-area styles.
- `config.js` — Logical constants, `DIFFICULTIES`, manual single-shot `WEAPON` (`magSize = 8`, `reloadDur = 0.9`, `smallEnemyKnockback = 28`), enemies, boss, and timings.
- `state.js` — Factories, `loadSavedDifficulty`/`setDifficulty`, `resetCommon()`, `resetToMenu()`, input state, VFX/river helpers, `safeGet`/`safeSet`.
- `audio.js` — Procedural Web Audio SFX (`SFX`) with `suspend`/`resume`/`setMuted` and shot overlap fade-out.
- `pike.js` — 4 enemy types and 3-phase boss AI/rendering using active difficulty (`enemyHp`, `speedMult`, `stunDur`, `didSummon`).
- `combat.js` — Boat movement, edge-triggered single-shot, reload, bullets, clamped small-enemy knockback (`28px`), boss `stunDmgMult`/`riverBossHpFloor`, pickups, particles, and rendering.
- `main.js` — Canvas loop, intro/chase/boss flow, auto-pause (`visibilitychange`/`blur`), multi-touch + desktop input, difficulty UI sync, river rendering, and HUD updates.
- `shchuka_game.html` / `shchuka_mechanics.html` / `.gitignore` — Preserved reference files (unchanged).

## v2.1a Changes
- Added 3 selectable, persisted difficulty presets with full HP/speed/spawn/stun scaling.
- Removed auto-fire & hold-to-fire; switched base weapon to crisp manual single-shot (`10` dmg, `0.18s` cd, `8` mag).
- Added clamped knockback (`28px`) on small enemy hits (boss stays unknocked).
- Made touch `#btnFire` always visible during gameplay with space reserved for v2.1b special button.

## Next Steps (v2.1b)
- Add special ability gauge, water special pickups, and «Картеч» (buckshot) special mode slot beside `#btnDash`.
- Playtest v2.1a multi-touch fire/dash/reload ergonomics and audio crispness on Android devices.
