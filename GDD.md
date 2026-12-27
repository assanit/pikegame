# GDD — MEGA-PIKE (МЕГАЩУКА — Погоня по річці)

## Concept
Top-down 2D river-chase arcade shooter set in Ukrainian river waters. The player pilots a boat down a scrolling river, dodging hazards, fighting river enemies, and pursuing the giant Mega-Pike boss through an intro cutscene, a chase phase, a transition, and a dedicated boss arena fight.

## Tech Stack
- Single-file HTML5 Canvas 2D prototype (`<canvas id="gameCanvas">` with HiDPI scaling)
- Vanilla JavaScript (ES6+), no build step required
- Tailwind CSS utility classes for HUD and overlays
- Procedural Web Audio API sound effects (`AudioContext` / `webkitAudioContext`)
- Static visual mechanics reference sheet using `localStorage` for state

## Controls
- **Move (Desktop):** `WASD` or Arrow keys
- **Move (Touch / Pointer):** Drag the boat directly on canvas
- **Aim (Desktop):** Mouse pointer position
- **Fire:** Click/hold mouse button or auto-fire mode
- **Dash:** On-screen Dash button (`#btnDash`)
- **Pause:** Top-bar Pause button (`#btnPause`)

## Repository Files
- `shchuka_game.html` — Playable v1 prototype (`МЕГАЩУКА — Погоня по річці`): game loop, rendering, physics, combat, boss fight, audio, and HUD/overlays.
- `shchuka_mechanics.html` — Interactive visual mechanics diagram (`МЕГАЩУКА — Візуальна схема механік`) documenting game systems and saving view state in `localStorage`.
- `GDD.md` — This concise game design document reflecting the actual v1 codebase.
- `.gitignore` — Ignore rules for Node/build artifacts, env/secret files, mobile (Android/iOS) caches, and IDE/OS files.

## What Works in v1
- Complete state flow: `title` → `intro` (cutscene) → `chase` → `transition` → `boss` → `victory` / `gameover` (with retry-boss option).
- Scrolling river background with dynamic speed per phase (`chase`, `transition`, `boss`).
- Player boat movement (keyboard and touch drag), aiming, shooting/auto-fire, and dash ability.
- Enemies with firing cooldowns and boss encounter with depth state, stunned damage multiplier, and phase-gated HP thresholds.
- Procedural audio, pause toggle, and responsive overlays.

## Immediate Next Steps
- Add an `index.html` entry point or GitHub Pages deployment config if public browser hosting is desired.
- Tune enemy spawn pacing, boss attack readability, and mobile touch ergonomics during playtests.
- Extract core configuration constants and modules only when splitting beyond the single-file prototype becomes necessary.
