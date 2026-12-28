# GDD — MEGA-PIKE (МЕГАЩУКА — Погоня по річці)

## Concept
Top-down 2D river-chase arcade shooter set in Ukrainian river waters. Two fishermen pilot a rowboat down a scrolling river, dodging hazards, fighting four enemy fish types, and pursuing the giant 3-phase Mega-Pike boss through an intro cutscene, chase phase, lake transition, and boss arena fight.

## Tech Stack (v2.1b)
- HTML5 Canvas 2D (`W`/`H` constants in `config.js`, 9:16 portrait, HiDPI `dpr <= 2`, `dt <= 0.05`)
- Flat native ES modules (no build step, relative `.js` imports, GitHub Pages ready)
- Local CSS (`styles.css`, zero external CDNs) with `env(safe-area-inset-*)` and mobile landscape rotate overlay
- Procedural Web Audio API SFX engine (`audio.js`) with `suspend`/`resume`, mute, and rapid-tap gain bus fade-out
- Persisted difficulty via safe `localStorage` wrappers (`safeGet`/`safeSet`, key `pikegame_save_v1`)

## Controls
- **Touch:** Left finger steers boat; slide left finger into left-edge `#btnDash` (or tap directly) to dash along last movement vector; right-thumb `#btnFire` (1 tap = 1 bullet, hold during «Картеч»); `#btnSpecial` direct tap above `#btnFire` at 100%; `#btnReload` reloads (locked during «Картеч»)
- **Desktop:** `WASD`/Arrows move · LMB fire · `R` reload · `E` «Картеч» · `Space`/`Shift` dash · `P`/`Esc` pause

## Difficulty Presets
Base boat HP = `5`; enemy types: `perch`, `torpedo`, `pike` (`smallPike`), `spitter`.
- **Новачок (`easy`):** Boat `6` HP · Enemies `10/10/20/30` · Boss `360` HP (floor `65%`) · `0.85x` speed/spawn · Stun `1.8s` (`1.35x`)
- **Рибалка (`normal`):** Boat `5` HP · Enemies `20/20/30/40` · Boss `520` HP (floor `70%`) · `1.0x` speed/spawn · Stun `1.45s` (`1.25x`)
- **Хижак (`hard`):** Boat `4` HP · Enemies `30/30/40/60` · Boss `720` HP (floor `75%`) · `1.2x` speed/spawn · Stun `1.15s` (`1.2x`)

## Special Ability — «Картеч» (v2.1b)
- Charge `0 → 100%` (locked while active): kills (`perch: +8`, `pike: +12`, `torpedo: +14`, `spitter: +18`), normal boss hits (`+1.5`), and boat-only water pickups (`ammoBox: +25%`, `powderBarrel: +30%`, `goldenFish: +30%`; river `7–9s`, boss `10–13s`, max `2` on screen; bullets ignore pickups).
- Fixed ammo magazine: `specialMagSize = 8` (no timer), `6` pellets × `6` dmg, `0.38 rad` spread, `0.24s` cooldown, hold-to-fire, `2.5x` small-enemy knockback (`~70px`), `14px` clamped boss nudge (once per blast, lunges/phases intact).
- After the 8th buckshot shot, `specialActive` ends and standard `0.9s` reload starts for the normal 8-round mag.

## Repository Files
- `index.html` — Entry page (`viewport-fit=cover`, left `#btnDash`, right `#btnSpecial`/`#btnFire`/`#btnReload`, `#rotateOverlay`).
- `styles.css` — Self-contained styles, conic-gradient `--special-pct` gauge, button states, safe-area & landscape rotate media query.
- `config.js` — Arena constants (`W`, `H`), `DIFFICULTIES`, `WEAPON`, `SPECIAL`, `ENEMIES`, `BOSS`, `TIMINGS`.
- `state.js` — Factories, difficulty persistence, `addSpecialCharge`, `resetCommon()`/`resetToMenu()`, strict `pointerId` tracking.
- `audio.js` — Procedural SFX (`shotgun`, `buckshotFire`, `specialPickup`, `specialReady`, `specialActivate`, etc.).
- `pike.js` — 4 enemy types and 3-phase boss AI/rendering (`didSummon`, active difficulty scaling).
- `combat.js` — Boat movement, `processSlideDash`, `activateSpecial`, single-shot/buckshot firing, boat-only special pickups, collisions, rendering.
- `main.js` — Loop, `window` `pointermove` slide-dash, multi-touch `pointerId` handlers, auto-pause (incl. mobile landscape), HUD/render.
- `shchuka_game.html` / `shchuka_mechanics.html` / `.gitignore` — Preserved reference files (unchanged).

## v2.1b Changes
- Fixed multi-touch `#btnDash` reliability, moved left above drag zone (`62px`), added `slideDashHitPadPx = 12` slide-to-dash without rubber-banding.
- Added «Картеч» special ammo skill, circular charge ring, boat-only pickups, buckshot SFX/visuals, and `[E]` hotkey.
- Added mobile-only landscape `#rotateOverlay` with auto-pause; kept zero bare arena literals in new code.
