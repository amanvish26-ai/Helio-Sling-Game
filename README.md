# HELIO SLING

An original **slow-mo slingshot ricochet arena roguelite** built in pure HTML5 Canvas 2D + Web Audio API with **CrazyGames HTML5 SDK v3** fully integrated.

## Upload to CrazyGames (`developers.crazygames.com`)
1. Open [CrazyGames Developer Portal](https://developers.crazygames.com/) and create a new game submission.
2. **Drag & drop this unzipped folder (`helio-sling`)** directly into the upload area (ensure `index.html` is at the root).
3. All asset paths are relative, there is no build step, and total size is well under the **20 MB mobile homepage limit**.
4. You can exclude `docs/` and `tests/` before uploading if you want an even cleaner submission folder.

## CrazyGames SDK v3 Integration
- Official SDK v3 loaded in `index.html` (`<head>`).
- `await window.CrazyGames.SDK.init()` called at boot with a safe 3s fallback when offline/local.
- Exact `gameplayStart()` and `gameplayStop()` lifecycle calls.
- `happytime()` on Boss defeats and new high scores.
- Natural-break **Midgame Ad** hook on restarts (90s cooldown, pauses/mutes cleanly on `adStarted`, resumes/unmutes on `adFinished` and `adError`).
- Opt-in **Rewarded Ad** buttons for **1x Revive** and **Relic Reroll** (rewards granted strictly inside `adFinished`).
- `preventDefault()` on Arrow and Space keys so the page never scrolls.

## Controls
- **Desktop:** Click & drag anywhere to pull back, release to launch (slow-mo + live bounce guide!). `WASD`/Arrows gently nudge, `Space` quick-burst, `P`/`Esc` pause, `M` mute.
- **Mobile:** Drag anywhere with one finger & release.

## Files
- `index.html` — Root entry point & overlays
- `css/style.css` — Responsive sunlit sky-temple UI styling
- `js/sdk.js` — CrazyGames SDK v3 wrapper + `localStorage` save fallback
- `js/audio.js` — Procedural pentatonic Web Audio sound engine
- `js/data.js` — Sky themes, 5 orb skins, 12 relics, wave generator
- `js/physics.js` — Rounded-rect & circle collisions + live bounce preview raycaster
- `js/renderer.js` — Full-bleed Canvas 2D sky-temple renderer
- `js/game.js` — Simulation loop, enemies, bosses, Prism Echo combos, relic effects
- `js/main.js` — Bootstraps game & DOM controls
