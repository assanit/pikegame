# GDD — MEGA-PIKE (МЕГАЩУКА — Погоня по річці)

## Concept
Top-down 2D river-chase arcade shooter set in Ukrainian river waters. Two fishermen pilot a rowboat down a scrolling river, dodging hazards, fighting four enemy fish types, and pursuing the giant 3-phase Mega-Pike boss through an intro cutscene, chase phase, lake transition, and boss arena fight.

## Tech Stack (v2.1c)
- HTML5 Canvas 2D (`W`/`H` constants in `config.js`, 9:16 portrait, HiDPI `dpr <= 2`, `dt <= 0.05`)
- Flat native ES modules (no build step, relative `.js` imports, GitHub Pages ready)
- Local CSS (`styles.css`, zero external CDNs) with `env(safe-area-inset-*)`, Android nav-bar clearance (`BOAT.maxYBottomPad = 114`, raised bottom buttons), Fullscreen toggle, and mobile landscape rotate overlay
- Procedural Web Audio API SFX engine (`audio.js`) with `suspend`/`resume`, mute, armor chime/deflect SFX, and rapid-tap shot-bus fade-out
- Persisted difficulty via safe `localStorage` wrappers (`safeGet`/`safeSet`, key `pikegame_save_v1`); single title-screen `GAME_VERSION` badge (`v2.1c`)

## Controls
- **Touch:** Left finger steers boat; left `#btnDash` (`72px`, direct tap) activates dodge boost (`×2` speed/lerp + invulnerability while still steering by finger); right-thumb `#btnFire` (1 tap = 1 bullet, hold during «Картеч»); `#btnSpecial` above `#btnFire` at 100%; `#btnReload` reloads (locked during «Картеч»)
- **Desktop:** `WASD`/Arrows move · LMB fire · `R` reload · `E` «Картеч» · `Space`/`Shift` dodge boost · `P`/`Esc` pause

## Difficulty Presets
Base boat HP = `5`; enemy types: `perch`, `torpedo`, `pike` (`smallPike`), `spitter`.
- **Новачок (`easy`):** Boat `6` HP (`maxArmor: 0`) · Enemies `10/10/20/30` · Boss `360` HP (floor `65%`) · `0.85x` speed/spawn · Stun `1.8s` (`1.35x`)
- **Рибалка (`normal`):** Boat `5` HP (`maxArmor: 0`) · Enemies `20/20/30/40` · Boss `580` HP (floor `70%`) · `1.08x` speed/spawn · Stun `1.45s` (`1.25x`)
- **Хижак (`hard`):** Boat `4` HP (`maxArmor: 2` overheal) · Enemies `30/30/40/60` · Boss `720` HP (floor `75%`) · `1.2x` speed/spawn · Stun `1.15s` (`1.2x`)

## Special Ability — «Картеч» & Pickups
- **«Картеч»:** Charge `0 → 100%` (locked while active) via kills (`+8/+12/+14/+18`), normal boss hits (`+1.5`), and boat-only water pickups (`ammoBox: +25%`, `powderBarrel: +30%`, `goldenFish: +30%`; river `7–9s`, boss `10–13s`, max `2`). Fixed `specialMagSize = 8` (no timer), `6` pellets × `6` dmg, `0.38 rad`, `0.24s` cd, hold-to-fire, `2.5x` knockback, `14px` clamped boss nudge; auto `0.9s` reload after 8th shot.
- **Medkit (`+`, boat-only):** Spawns only when `hp < maxHp || armor < maxArmor` (`0.55` hurt / `0.40` full-HP armor chance on `hard`). Heals HP first, then adds cyan armor up to `2` on `hard`. Damage drains `armor` before `hp`.

## Repository Files
- `index.html` — Entry page (`#versionBadge`, `#armorBar`, `#btnFullscreen`, `72px` `#btnDash`, `#btnSpecial`/`#btnFire`/`#btnReload`, `#rotateOverlay`).
- `styles.css` — Self-contained styles, armor HUD pills, raised bottom controls, fullscreen icons, safe-area & landscape rotate overlay.
- `config.js` — `GAME_VERSION`, `W`/`H`, `DIFFICULTIES` (incl. `maxArmor`), `DASH`, `BOAT` (`maxYBottomPad: 114`), `WEAPON`, `SPECIAL`, `PICKUPS`, `ENEMIES`, `BOSS`, `TIMINGS`.
- `state.js` — Factories (`boat.armor`), difficulty persistence, `addSpecialCharge`, `resetCommon()`/`resetToMenu()`, strict `pointerId` tracking.
- `audio.js` — Procedural SFX (`shotgun`, `buckshotFire`, `armorPickup`, `armorHit`, `special*`, `dash`, `pickup`, etc.).
- `pike.js` — 4 enemy types and 3-phase boss AI/rendering (`didSummon`, active difficulty scaling).
- `combat.js` — Player-steered dodge boost, single-shot/buckshot firing, armor-first damage, medkit-only & special boat pickups, cyan hull outline.
- `main.js` — Loop, Fullscreen API toggle, `GAME_VERSION` badge, armor HUD, multi-touch `pointerId` handlers, auto-pause.
- `shchuka_game.html` / `shchuka_mechanics.html` / `.gitignore` — Preserved reference files (unchanged).

## v2.1c Changes
- Reworked `#btnDash` into player-steered «Весла / Ухилення» (`DASH`: `2.0x` speed/lerp, `0.38s` boost, `0.40s` invuln, `1.9s` cd); removed forced vector & slide-dash.
- Completely removed legacy `boostTimer` / «СУПЕР-ЗАЛП» (⚡) weapon boost and pickup box; kept medkit `+` only.
- Added `hard`-exclusive overheal armor (`maxArmor = 2`), cyan hull outline, `armorPickup`/`armorHit` SFX, and `+ 💙💙` HUD.
- Tuned `normal` (`bossHp: 580`, `speedMult`/`spawnRateMult: 1.08`), added Fullscreen toggle, raised bottom controls & `BOAT.maxYBottomPad = 114`, added `#versionBadge` (`v2.1c`).
