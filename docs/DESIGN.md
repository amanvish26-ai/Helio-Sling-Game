# HELIO SLING — Design Specification

## 1. Intent & Why
Build an original, ultra-polished, zero-dependency HTML5 game ready for direct upload to **developers.crazygames.com**. Target strong first-3-seconds clarity, addictive 1–3 minute sessions ("just one more run"), crisp desktop + mobile touch controls, and a bright **sunlit sky-temple** visual identity that stands out in CrazyGames thumbnails.

## 2. Goals, Non-Goals & Anti-Goals
**Goals:**
- Fully original **slow-mo slingshot ricochet arena roguelite** ("HELIO SLING").
- Instant playability: drag anywhere & release (mouse or touch) with live dotted bounce-trajectory preview and brief aiming slow-motion.
- Signature twist: **Prism Echo** — bouncing off **Crystal Prisms** boosts the shot combo multiplier (`×2`, `×3`, `×4`...) and fires luminous split-beams at nearby enemies.
- **Wave + 1-of-3 Relic Draft** progression between waves for high replayability.
- **Sun Shards** meta-currency saved in `localStorage` (+ safe optional CrazyGames data compat) to unlock 5 visual orb skins/trails.
- **CrazyGames HTML5 SDK v3** fully integrated:
  - Script loaded in `index.html` `<head>` (`https://sdk.crazygames.com/crazygames-sdk-v3.js`).
  - `await window.CrazyGames.SDK.init()` with safe fallback when offline/local/blocked.
  - Exact `gameplayStart()` / `gameplayStop()` lifecycle calls.
  - Opt-in **Rewarded Ad** for 1x Revive per run (and optional Relic Reroll).
  - Natural-break **Midgame Ad** hook on restart (cooldown-gated, pauses/mutes cleanly on `adStarted`, resumes/unmutes on both `adFinished` and `adError`).
- Full-bleed responsive Canvas 2D with DPR scaling, supporting both landscape desktop and portrait/landscape mobile.
- Procedural **Web Audio API** harmonic soundscape (combo-scaled marimba chimes, stone thumps, crystal rings, shatter bursts, ambient warm click feedback) with mute toggle.
- Ultra-lightweight (< 200 KB total, well below the 20 MB CrazyGames mobile homepage limit), zero external image/audio files, `index.html` at project root, all relative paths.

**Non-Goals:**
- Multiplayer networking or external backend servers.
- Heavy frameworks, bundlers, or external asset dependencies.
- Text-heavy tutorials.

**Anti-Goals:**
- Generic dark-black/neon-wireframe look.
- Getting stuck if SDK is blocked by adblock or running locally (`file://` or `localhost`).
- Scrollbars or accidental page scrolling when pressing Space/Arrows or dragging on touchscreens.

## 3. Approaches Considered
1. **Vanilla HTML5 + Modular ES Scripts (Chosen)** — `index.html` + `css/style.css` + clean ES modules under `js/`. Zero build step, instant drag-and-drop upload of the folder to CrazyGames, < 100 KB total, easiest for the user to inspect, tweak, and re-upload.
2. **Vite + TypeScript + Canvas** — Nice typing, but adds a build step and `node_modules` for a compact arcade game. Overkill for the user who just wants a ready-to-upload folder.
3. **Phaser / PixiJS** — Adds 300 KB–1.2 MB framework overhead and extra asset/version complexity when custom Canvas 2D physics gives sharper control over slingshot prediction, hit-stop, and dynamic glow rendering.

## 4. Game Architecture & Mechanics
- **Arena:** Circular-cornered octagonal/rounded-rectangle sunlit sky-temple courtyard framed by warm ivory carved stone walls, floating cloud shadows, sunbeams, and drifting dust motes beneath a pastel peach-to-sky-blue horizon.
- **Logical World Space:** Fixed virtual arena coordinates (`900 × 620` playable courtyard inside a dynamically fitted viewport with seamless sky-and-pillar bleed beyond the arena so any aspect ratio looks intentional and native). Wait: on portrait mobile, we gracefully scale the arena cleanly with full-width clouds & floating monoliths behind it so nothing is clipped or tiny, OR support subtle vertical padding. Better: keep arena `720 × 720` square-ish rounded octagon! A `720 × 720` rounded temple courtyard looks HUGE and crisp on BOTH `16:9` desktop landscape AND `9:16` mobile portrait! That's a massive UX win for CrazyGames mobile eligibility.
- **Player (Helio Orb):**
  - 3 starting **Hearts / Shields** (visual orbiting amber petals around the orb + subtle HUD pips).
  - Drag anywhere on canvas (reverse slingshot pull OR intuitive directional flick — classic pull-back slingshot with clear power ring & live reflected bounce preview line showing up to 2–3 bounces!).
  - Pressing `R` or dragging back far cancels gently if released inside deadzone.
  - While aiming & holding pointer: world runs at **0.22× slow-motion** (up to a subtle focus bar of 2.6s so you can't stall indefinitely — auto-releases or eases smoothly back to real-time). Wait: even better, slow-mo makes dodging incoming projectiles & lining up awesome bank shots feel heroic! Give a generous **focus ring** around the orb that drains slowly and refills rapidly when moving/scoring.
  - Keyboard accessibility fallback: `WASD` / `Arrow` keys move aim angle? Actually `WASD`/Arrows nudging orb slowly + `Space` burst, while mouse/touch drag is primary.
  - During a launch ("Solar Dash"): high velocity, ignores chip damage briefly if smashing from the front of enemies, leaves luminous ribbon trail, **combos** stack on every hit without stopping/slowing below dash threshold.
  - Between dashes: natural smooth friction lets the player gently glide, dodge, and grab dropped **Sun Shards** before pulling their next sling (small recharge cooldown ~0.18s — feels snappy!).
- **Arena Features (Procedural per Wave):**
  - **Stone Bumpers:** Carved ivory/terracotta octagonal pillars that bounce the orb cleanly with a warm thump & spark dust.
  - **Crystal Prisms:** Faceted teal-and-gold diamonds! Hitting a Prism:
    - Increments shot **Combo Multiplier** (`×2`, `×3`, `×4`...)
    - Triggers **Prism Echo**: shoots 1–3 homing light beams at the nearest enemies (dealing scaled damage + crisp glass-chime note rising up a pentatonic scale!)
    - Briefly flashes the prism with a cooldown before it can echo again in the same shot (e.g. 0.45s).
  - **Solar Gates / Healing Shrines** (occasional waves): Golden ring that supercharges the orb passing through it.
- **Enemy Archetypes (Shadow Constructs — crisp dark obsidian/indigo silhouettes with glowing coral eyes so contrast against the warm ivory stone is effortless!):**
  1. **Wisp (Chaser):** Small diamond, drifts toward player, 1 HP (2+ HP scaling late). Easy fodder for satisfying multi-kills.
  2. **Bulwark (Shielded):** Carries a glowing obsidian front shield arc facing the player — ricochet behind it or hit with a Prism Echo beam to shatter cleanly!
  3. **Splitter:** Medium hexagonal construct that splits into 2 fast mini-shards when shattered.
  4. **Lancer (Charger):** Telegraphs a glowing coral line, pauses briefly, then lunges straight across the arena.
  5. **Orbiter (Turret):** Fires slow, clearly telegraphed coral pulse orbs that you can dodge or **deflect back** during a high-speed Solar Dash!
  6. **Colossus (Boss every 5th wave):** Multi-phase temple guardian with rotating shield arcs, shockwave rings, and prism-vulnerable core.
- **Relic Draft (Between every wave — 1 of 3 cards):**
  - `Twin Echo` — Prism Echo fires +1 extra light beam.
  - `Supernova` — First enemy shattered each dash explodes in a golden shockwave.
  - `Magnet Halo` — Pulls Sun Shards from much farther away & heals slightly on full shard chains.
  - `Solar Split` — Launching spawns 2 short-lived mini sun-sparks flanking your shot.
  - `Aegis Petal` — +1 Max Heart and full heal right now.
  - `Prism Resonance` — Start every dash at ×2 multiplier and +30% beam damage.
  - `Kinetic Surge` — +18% launch speed, longer dash duration, +20% dash impact damage.
  - `Deflect Ward` — Smash through enemy projectiles to send them flying back as golden bolts.
  - `Chain Ignition` — Shattered enemies drop a small pulsing sun-mine that bursts after 0.6s.
  - `Vital Spark` — Every 12-combo chain restores 1 lost Heart (if injured) or grants +15 bonus shards.
  - `Focus Glass` — Aiming slow-mo lasts longer and shows an extra bounce segment.
  - `Ricochet Mastery` — Wall and pillar bounces lose less speed and boost damage +15% per bounce.
- **Meta Progression (Saved in `localStorage`):**
  - **Sun Shards:** Dropped by enemies & awarded on wave clears. Persistent across runs.
  - **5 Unlockable Orb Skins** (purely cosmetic, shown in a clean minimal Shop/Vault drawer on the title screen):
    - *Solaris* (Default — radiant gold & ivory)
    - *Azure Tide* (60 Shards — cerulean glass & pearl trail)
    - *Sakura Dawn* (120 Shards — rose-quartz & petal trail)
    - *Verdant Jade* (200 Shards — emerald & mint sparks)
    - *Eclipse Crown* (320 Shards — obsidian core with blazing solar corona)
  - Best Score & Best Wave tracked locally.
- **HUD & UI Polish:**
  - **Live Animated Title Screen:** The game arena is already alive in the background (demo orb lazily ricocheting through prisms!) with clean bold title `HELIO SLING`, pulsing `PLAY` button, tiny icon buttons for **Skins Vault**, **Sound Mute**, and subtle high-score badge. Zero clutter, zero wall of text!
  - **In-Game HUD:** Minimal corner pills — Hearts, Wave #, Score + Combo badge, Shards count, Pause button, Mute button.
  - **Wave Clear Relic Draft:** Crisp tactile cards with custom inline SVG icons, short title, and 5-word effect. Plus optional `Reroll (Ad)` button.
  - **Game Over Screen:** Score, Best (with `NEW!` badge), Wave reached, Shards earned, **Revive (Watch Ad)** button (once per run), **Play Again** button, **Skins** button.
  - **Visual Onboarding:** On Wave 1 before the very first shot, a subtle animated ghost hand/ring demonstrates pulling back the orb to aim at a glowing Prism — disappears the instant the player drags once!

## 5. Technical Structure (`C:\Users\amans\.gemini\antigravity\scratch\helio-sling\`)
- `index.html` — Root entry point, loads CrazyGames SDK v3, viewport meta, clean overlay containers.
- `css/style.css` — Full-viewport zero-scroll layout, sunlit warm typography & tactile card styling, mobile-safe touch actions.
- `js/sdk.js` — Safe CrazyGames SDK v3 wrapper (`init`, `gameplayStart`, `gameplayStop`, `happyTime`, `requestMidgameAd`, `requestRewardedAd`, data save/load fallback to `localStorage`).
- `js/audio.js` — Procedural Web Audio synthesizer (harmonic pentatonic chime scale for combos, stone thump, crystal shatter, sling stretch, dash whoosh, relic pick, hurt thud, boss fanfare).
- `js/data.js` — Relics definitions, Skins definitions, color palettes, wave generator & layout templates.
- `js/physics.js` — Circle-circle, circle-segment/rounded-box reflection, trajectory raycast preview (2–3 bounces accurately predicting arena walls, stone bumpers, and crystal prisms!).
- `js/renderer.js` — Procedural Canvas 2D renderer: sky gradient, parallax sunlit clouds, stone courtyard bevels, dynamic contact shadows, glowing orb & trail ribbons, faceted prisms, echo light beams, expressive enemies with hit-flash & squash/stretch, floating damage/combo popups, confetti/dust particles, ghost drag tutorial.
- `js/game.js` — Core game loop (`requestAnimationFrame` with clamped `dt`), fixed-feel slow-mo scaling, hit-stop, screen shake, entity updates, combat resolution, wave spawning, relic application, UI state wiring.
- `js/main.js` — Bootstraps SDK, Audio, Renderer, Game, and wires DOM events (buttons, keyboard shortcuts, resize/DPR, visibility/pause).

## 6. Verification Plan
- Run local static server inside sandbox and test in the built-in browser (or automated headless check / Playwright if available) — actually we can run our `browser` subagent or verify syntax with `node --check` AND serve locally to verify zero console errors, responsive canvas, smooth title → play → drag-aim → wave → relic → pause → game over flow!
- Verify CrazyGames compliance checklist:
  - `index.html` at root
  - All paths relative
  - SDK v3 script included and safely wrapped
  - `gameplayStart` / `gameplayStop` called correctly
  - No uncaught errors when SDK is unavailable
  - `preventDefault()` on arrow/space keys and touch dragging
  - Total package size well under 20 MB (target < 150 KB).
