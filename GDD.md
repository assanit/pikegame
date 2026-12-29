# GDD — MEGA-PIKE (МЕГАЩУКА — Погоня по річці)

## Concept
Top-down 2D river-chase arcade shooter set in Ukrainian river waters. Two fishermen pilot a rowboat down a scrolling river, dodging hazards, fighting four enemy fish types, and pursuing the giant 3-phase Mega-Pike boss through an intro cutscene, chase phase, lake transition, and boss arena fight.

## Tech Stack (v2.1d)
- HTML5 Canvas 2D (`W`/`H` constants in `config.js`, 9:16 portrait only, HiDPI `dpr <= 2`, `dt <= 0.05`)
- Flat native ES modules (no build step, relative `.js` imports, GitHub Pages ready)
- Local CSS (`styles.css`, zero external CDNs) with `env(safe-area-inset-*)`, Android nav-bar clearance (`BOAT.maxYBottomPad = 114`), Fullscreen toggle, and mobile landscape rotate overlay
- Procedural Web Audio API SFX engine (`audio.js`) with `suspend`/`resume`, mute, `dryClick`, `shieldWave`, armor chime/deflect, and rapid-tap shot-bus fade-out
- Persisted difficulty via safe `localStorage` wrappers (`safeGet`/`safeSet`, key `pikegame_save_v1`); single title-screen `GAME_VERSION` badge (`v2.1d`)

## Controls
- **Touch:** Left half completely free for steering boat; right half features wide invisible `#fireZone` + `#btnFire` (`80px`, 1 tap = 1 bullet with `0.12s` input buffer, hold during «Картеч»); `#btnDash` (`66px`, left of `#btnFire`) triggers shield-wave + boost; `#btnReload` sits above `#btnDash`; `#btnSpecial` sits above `#btnFire` at 100%
- **Desktop:** `WASD`/Arrows move · LMB fire (`0.12s` buffer) · `R` reload · `E` «Картеч» · `Space`/`Shift` shield-wave + boost · `P`/`Esc` pause

## Difficulty Presets
Base boat HP = `5`; enemy types: `perch`, `torpedo`, `pike` (`smallPike`), `spitter`.
- **Новачок (`easy`):** Boat `6` HP (`maxArmor: 0`) · Enemies `10/10/20/30` · Boss `360` HP (floor `65%`) · `0.85x` speed/spawn · Stun `1.8s` (`1.35x`)
- **Рибалка (`normal`):** Boat `5` HP (`maxArmor: 0`) · Enemies `20/20/30/40` · Boss `580` HP (floor `70%`) · `1.08x` speed/spawn · Stun `1.45s` (`1.25x`)
- **Хижак (`hard`):** Boat `4` HP (`maxArmor: 2` overheal) · Enemies `30/30/40/60` · Boss `720` HP (floor `75%`) · `1.2x` speed/spawn · Stun `1.15s` (`1.2x`)

## Special Ability — «Картеч», Shield-Wave & Pickups
- **«Картеч»:** Charge `0 → 100%` (locked while active) via kills (`+8/+12/+14/+18`), normal boss hits (`+1.5`), and boat-only water pickups (`ammoBox: +25%`, `powderBarrel: +30%`, `goldenFish: +30%`; river `7–9s`, boss `10–13s`, max `2`). Fixed `specialMagSize = 8` (no timer), `6×6` dmg, `0.38 rad`, `0.24s` cd, hold-to-fire, `2.5x` knockback, `14px` clamped boss nudge; auto `0.9s` reload after 8th shot.
- **«Щит-хвиля + буст» (`DASH`):** `2.0x` free-steer speed/lerp (`0.38s`), `0.55s` invulnerability + cyan shield aura, `2.2s` cd, expanding `145px` shockwave clears enemy projectiles and pushes small enemies `85px` (clamped inside river/`W`/`H`, boss/obstacles untouched).
- **Medkit (`+`, boat-only):** Spawns only when `hp < maxHp || armor < maxArmor` (`0.55` hurt / `0.40` full-HP armor chance on `hard`). Heals HP first, then cyan armor up to `2`. Damage drains `armor` before `hp`.

## Repository Files
- `index.html` — Entry page (`#versionBadge`, `#armorBar`, `#btnFullscreen`, invisible `#fireZone`, right-side `#btnDash`/`#btnReload`/`#btnSpecial`/`#btnFire`, `#rotateOverlay`).
- `styles.css` — Self-contained styles, `.fire-zone`, button child `pointer-events: none`, `.top-controls` `z-index: 45`, armor pills, safe-area & rotate overlay.
- `config.js` — `GAME_VERSION`, `W`/`H`, `DIFFICULTIES`, `DASH` (shield-wave), `BOAT` (`maxYBottomPad: 114`), `WEAPON` (`fireBufferDur: 0.12`), `SPECIAL`, `PICKUPS`, `ENEMIES`, `BOSS`, `TIMINGS`.
- `state.js` — Factories (buffer/shield timers, `boat.armor`), `shieldWaves` pool, difficulty persistence, `resetCommon()`/`resetToMenu()`, strict `pointerId` tracking.
- `audio.js` — Procedural SFX (`shotgun`, `dryClick`, `shieldWave`, `buckshotFire`, `armorPickup`, `armorHit`, `special*`, etc.).
- `pike.js` — 4 enemy types and 3-phase boss AI/rendering (`didSummon`, active difficulty scaling).
- `combat.js` — `isInWideFireZone`, `requestFireShot`, `handleFirePress`, `releaseFirePointer`, shield-wave `triggerDash()`, rendering.
- `main.js` — Loop, Fullscreen toggle, `GAME_VERSION` badge, armor HUD, hardened multi-touch `pointerId` handlers, auto-pause.
- `shchuka_game.html` / `shchuka_mechanics.html` / `.gitignore` — Preserved reference files (unchanged).

## v2.1d Changes
- Added wide invisible `#fireZone` (`48% × 55%` right-bottom), `0.12s` fire input buffer (+ reload `dryClick`), child `pointer-events: none`, stale `firePointerId` recovery, and `.top-controls` `z-index: 45`.
- Moved `#btnDash` (`66×66px`) to right side left of `#btnFire`, freeing the entire left half for boat steering.
- Upgraded `#btnDash` to «Щит-хвиля + буст» (`0.55s` invuln, `2.2s` cd, `145px` projectile-clearing / `85px` knockback shockwave); bumped `GAME_VERSION` to `v2.1d`.
