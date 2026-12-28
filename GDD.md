# GDD — MEGA-PIKE (МЕГАЩУКА — Погоня по річці)

## Concept
Top-down 2D river-chase arcade shooter set in Ukrainian river waters. Two fishermen pilot a rowboat down a scrolling river, dodging obstacles, fighting four enemy fish types, and pursuing the giant 3-phase Mega-Pike boss through an intro cutscene, chase phase, lake transition, and boss arena fight.

## Tech Stack (v2.0)
- HTML5 Canvas 2D (`480x853` logical 9:16 portrait, HiDPI `dpr <= 2`, fixed-cap `dt <= 0.05`)
- Flat native ES modules (no build step, relative `.js` imports, GitHub Pages ready)
- Fully local CSS (`styles.css`, zero external CDN/theme dependencies) with `env(safe-area-inset-*)` Android edge-to-edge support
- Procedural Web Audio API SFX engine (`audio.js`) with `suspend`/`resume` and mute controls
- Safe `localStorage` wrappers (`safeGet`/`safeSet`, key `pikegame_save_v1`) ready for future persistence

## Controls
- **Move (Desktop):** `WASD` or Arrow keys
- **Move (Touch):** Drag the boat on canvas (thumb offset on narrow screens)
- **Aim & Fire (Desktop):** Mouse pointer + click/hold; `R` reload; `Space`/`Shift` dash; `P`/`Esc` pause
- **Fire (Touch):** Auto-fire toggle (`#btnAutoFire`), plus dedicated `#btnFire` button and second-finger tap when auto-fire is off
- **Dash / Reload / Pause / Mute:** On-screen HUD buttons (`#btnDash`, `#btnReload`, `#btnPause`, `#btnMute`)

## Repository Files
- `index.html` — v2.0 game entry page (`viewport-fit=cover`, local CSS, ES module loader).
- `styles.css` — Self-contained layout, HUD, overlay, button, animation, and safe-area styles.
- `config.js` — All gameplay balance constants (`480x853`, boat, weapon with unified `reloadDur = 0.9`, river, 4 enemies, 3-phase boss, timings).
- `state.js` — State factories, `resetCommon()`, `resetToMenu()`, input state, shared VFX/river helpers, and `safeGet`/`safeSet` (`pikegame_save_v1`).
- `audio.js` — Procedural Web Audio SFX module (`SFX`) with `suspend`/`resume`/`setMuted`.
- `pike.js` — 4 enemy types (`pike`, `perch`, `spitter`, `torpedo`) and 3-phase boss AI/rendering (using explicit `didSummon` flag).
- `combat.js` — Boat physics, pump shotgun, reload, bullets, collisions, obstacles, pickups, particles, and rendering.
- `main.js` — Canvas setup, `requestAnimationFrame` loop, intro/chase/boss flow, auto-pause (`visibilitychange`/`blur`), multi-touch + desktop input, river rendering, and HUD updates.
- `shchuka_game.html` — Preserved v1 single-file prototype reference (unchanged).
- `shchuka_mechanics.html` — Visual mechanics reference sheet (unchanged).
- `GDD.md` — This concise game design document.
- `.gitignore` — Repository ignore rules (unchanged).

## v2.0 Refactor & Fixes
- Modularized v1 monolith into 6 flat ES modules with strict acyclic imports and preserved gameplay balance.
- Removed external Tailwind CDN dependency and undefined external CSS variables.
- Clean menu reset (`resetToMenu()` + `hideBanner()`) clearing entities, effects, banner, and resetting `boss.state = 'swim'`.
- Replaced narrow boss summon timer window with explicit `didSummon` flag; unified `reloadDur = 0.9`.
- Added touch manual `#btnFire` button + second-finger tap when auto-fire is off, and auto-pause on tab hide/blur.

## Next Steps
- Playtest v2.0 on Android edge-to-edge devices (touch ergonomics, multi-touch fire/dash, audio resume).
- Wire optional high-score/unlock persistence via `safeGet`/`safeSet` (`pikegame_save_v1`).
- Tune enemy pacing and boss attack readability after playtest feedback.
