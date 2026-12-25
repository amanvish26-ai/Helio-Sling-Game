// Core simulation & state machine for HELIO SLING

import {
  ARENA_CORNER,
  ARENA_HALF,
  PLAYER_RADIUS,
  SKY_THEMES,
  generateWaveLayout,
  getSkinById,
  pickRelicChoices,
} from "./data.js";
import { angleDiff, clamp, collideCircle, collideRoundedRect, reflect, traceBouncePreview } from "./physics.js";
import { audio } from "./audio.js";
import { gameplayStart, gameplayStop, happyTime } from "./sdk.js";

const BASE_LAUNCH_SPEED = 940;
const DASH_THRESHOLD = 280;
const MAX_PULL_PX = 140;
const MIN_PULL_PX = 18;
const SLOW_MO_SCALE = 0.22;

export class Game {
  constructor(renderer, callbacks, saveData) {
    this.renderer = renderer;
    this.cb = callbacks; // UI sync hooks
    this.save = saveData;

    this.mode = "title"; // "title" | "playing" | "draft" | "paused" | "gameover"
    this.previousMode = "playing";
    this.adPaused = false;

    this.time = 0;
    this.hitStop = 0;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.slowFactor = 1;
    this.waveFlash = 0;
    this.theme = SKY_THEMES[0];

    this.wave = 1;
    this.score = 0;
    this.bestBeforeRun = this.save.bestScore;
    this.runShards = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.dashKills = 0;
    this.bouncesThisDash = 0;
    this.shardStreak = 0;
    this.shardStreakTimer = 0;
    this.reviveUsed = false;
    this.draftRerollUsed = false;
    this.hasDraggedOnce = Boolean(saveData.tutorialDone);
    this.vitalComboUsed = false;

    this.relicCounts = {};
    this.relicOrder = [];
    this.draftChoices = [];

    this.player = this.makePlayer();
    this.obstacles = [];
    this.pendingSpawns = [];
    this.enemies = [];
    this.projectiles = [];
    this.shards = [];
    this.beams = [];
    this.particles = [];
    this.shockwaves = [];
    this.popups = [];
    this.sparks = [];
    this.mines = [];

    this.aiming = null; // { pointerId, startX, startY, dirX, dirY, power }
    this.preview = null;
    this.keys = new Set();
    this.nextEntityId = 1;

    this.rafId = null;
    this.lastFrame = 0;

    this.setupTitleDemo();
  }

  makePlayer() {
    return {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: PLAYER_RADIUS,
      hp: 3,
      maxHp: 3,
      invuln: 0,
      cooldown: 0,
      focus: 1,
      isDashing: false,
      trail: [],
    };
  }

  relic(id) {
    return this.relicCounts[id] || 0;
  }

  startLoop() {
    if (this.rafId) return;
    this.lastFrame = performance.now();
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.step(rawDt);
      this.render();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setupTitleDemo() {
    this.mode = "title";
    this.aiming = null;
    this.preview = null;
    this.theme = SKY_THEMES[0];
    this.enemies = [];
    this.pendingSpawns = [];
    this.projectiles = [];
    this.shards = [];
    this.beams = [];
    this.particles = [];
    this.shockwaves = [];
    this.popups = [];
    this.sparks = [];
    this.mines = [];
    this.obstacles = [
      { id: 1, x: -165, y: -120, r: 27, kind: "prism", pulse: 0, echoCooldown: 0, phase: 0.2 },
      { id: 2, x: 165, y: -120, r: 27, kind: "prism", pulse: 0, echoCooldown: 0, phase: 1.8 },
      { id: 3, x: -165, y: 120, r: 26, kind: "stone", pulse: 0, echoCooldown: 0, phase: 0 },
      { id: 4, x: 165, y: 120, r: 27, kind: "prism", pulse: 0, echoCooldown: 0, phase: 3.1 },
    ];
    this.player = this.makePlayer();
    this.player.x = -40;
    this.player.y = 40;
    this.player.vx = 430;
    this.player.vy = -360;
    this.player.isDashing = true;
    gameplayStop();
  }

  startNewRun() {
    audio.unlock();
    audio.uiClick();
    this.mode = "playing";
    this.wave = 1;
    this.score = 0;
    this.bestBeforeRun = this.save.bestScore;
    this.runShards = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.reviveUsed = false;
    this.relicCounts = {};
    this.relicOrder = [];
    this.draftChoices = [];
    this.aiming = null;
    this.preview = null;
    this.hitStop = 0;
    this.shake = 0;
    this.slowFactor = 1;
    this.player = this.makePlayer();
    this.loadWave(1);
    gameplayStart();
    this.cb.onModeChange(this.mode);
    this.cb.onHUDUpdate(this.getHUDState());
  }

  loadWave(waveNum) {
    this.wave = waveNum;
    const layout = generateWaveLayout(waveNum);
    this.theme = layout.theme;
    this.obstacles = layout.obstacles;
    this.enemies = [];
    this.projectiles = [];
    this.beams = [];
    this.sparks = [];
    this.mines = [];
    this.aiming = null;
    this.preview = null;
    this.player.x = 0;
    this.player.y = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.trail = [];
    this.player.isDashing = false;
    this.player.focus = 1;
    this.player.invuln = 0.85;
    this.waveFlash = waveNum > 1 ? 0.6 : 0;

    // Pick valid spawn points away from player and obstacles
    this.pendingSpawns = layout.spawns.map((s) => {
      const pos = this.findSpawnPos(s.type === "boss");
      return {
        type: s.type,
        timer: s.delay,
        x: pos.x,
        y: pos.y,
      };
    });

    if (layout.isBoss) {
      audio.bossSpawn();
      this.spawnPopup(0, -150, "COLOSSUS RISES", "#DF6948", 30);
    } else if (waveNum > 1) {
      this.spawnPopup(0, -130, `WAVE ${waveNum}`, "#2CBEB1", 28);
    }
    this.cb.onHUDUpdate(this.getHUDState());
  }

  findSpawnPos(isBoss = false) {
    if (isBoss) return { x: 0, y: -155 };
    for (let attempt = 0; attempt < 30; attempt++) {
      const x = (Math.random() * 2 - 1) * (ARENA_HALF - 58);
      const y = (Math.random() * 2 - 1) * (ARENA_HALF - 58);
      if (Math.hypot(x - this.player.x, y - this.player.y) < 165) continue;
      const blocked = this.obstacles.some((o) => Math.hypot(x - o.x, y - o.y) < o.r + 48);
      if (!blocked) return { x, y };
    }
    const a = Math.random() * Math.PI * 2;
    return { x: Math.cos(a) * 230, y: Math.sin(a) * 230 };
  }

  spawnEnemy(type, x, y) {
    const scale = 1 + (this.wave - 1) * 0.14;
    const base = {
      id: this.nextEntityId++,
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      hitFlash: 0,
      phase: Math.random() * Math.PI * 2,
      shieldAngle: Math.atan2(this.player.y - y, this.player.x - x),
      fireTimer: 1.5 + Math.random() * 1.4,
      telegraph: 0,
      chargeTimer: 1.4 + Math.random() * 1.2,
      chargeAngle: 0,
      chargeDash: 0,
    };

    if (type === "wisp") {
      Object.assign(base, { r: 17, hp: this.wave >= 4 ? 2 : 1, speed: 68 * Math.min(1.5, scale), score: 100 });
    } else if (type === "mini") {
      Object.assign(base, { r: 12, hp: 1, speed: 118, score: 60 });
    } else if (type === "bulwark") {
      Object.assign(base, { r: 22, hp: Math.round(2.5 * Math.min(2.2, scale)), speed: 52, score: 220 });
    } else if (type === "splitter") {
      Object.assign(base, { r: 21, hp: Math.round(2 * Math.min(2, scale)), speed: 58, score: 180 });
    } else if (type === "lancer") {
      Object.assign(base, { r: 18, hp: Math.round(1.8 * Math.min(2, scale)), speed: 46, score: 210 });
    } else if (type === "orbiter") {
      Object.assign(base, { r: 19, hp: Math.round(2 * Math.min(2, scale)), speed: 42, score: 240 });
    } else if (type === "boss") {
      const bhp = 16 + Math.floor(this.wave / 5) * 10;
      Object.assign(base, { r: 46, hp: bhp, speed: 40, score: 1500, fireTimer: 1.6 });
    }
    base.maxHp = base.hp;
    this.enemies.push(base);
    this.spawnBurst(x, y, type === "boss" ? 26 : 9, "#6B4272", 180);
  }

  togglePause() {
    if (this.adPaused) return;
    if (this.mode === "playing") {
      this.previousMode = "playing";
      this.mode = "paused";
      this.aiming = null;
      this.preview = null;
      gameplayStop();
      audio.uiClick();
      this.cb.onModeChange(this.mode);
    } else if (this.mode === "paused") {
      this.mode = this.previousMode || "playing";
      gameplayStart();
      audio.uiClick();
      this.cb.onModeChange(this.mode);
    }
  }

  setAdPaused(paused) {
    this.adPaused = paused;
    audio.setAdMuted(paused);
    if (paused) {
      this.aiming = null;
      this.preview = null;
    }
  }

  goHome() {
    audio.uiClick();
    this.setupTitleDemo();
    this.cb.onModeChange("title");
  }

  revivePlayer() {
    this.mode = "playing";
    this.reviveUsed = true;
    this.player.hp = Math.min(this.player.maxHp, 2);
    this.player.invuln = 2.4;
    this.player.x = 0;
    this.player.y = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.focus = 1;
    this.projectiles = [];
    // Push enemies away softly so revive is always fair
    for (const e of this.enemies) {
      const dx = e.x - this.player.x;
      const dy = e.y - this.player.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 220) {
        e.vx = (dx / d) * 420;
        e.vy = (dy / d) * 420;
      }
    }
    this.shockwaves.push({ x: 0, y: 0, radius: 260, life: 0.45, maxLife: 0.45, color: "#2CBEB1", width: 12 });
    audio.heal();
    gameplayStart();
    this.cb.onModeChange("playing");
    this.cb.onHUDUpdate(this.getHUDState());
  }

  pickRelic(relicId) {
    audio.relicPick();
    this.relicCounts[relicId] = (this.relicCounts[relicId] || 0) + 1;
    if (!this.relicOrder.includes(relicId)) this.relicOrder.push(relicId);

    if (relicId === "aegis_petal") {
      this.player.maxHp += 1;
      this.player.hp = this.player.maxHp;
      audio.heal();
    }

    this.draftChoices = [];
    this.mode = "playing";
    this.loadWave(this.wave + 1);
    gameplayStart();
    this.cb.onModeChange("playing");
  }

  rerollDraft() {
    this.draftRerollUsed = true;
    this.draftChoices = pickRelicChoices(this.relicCounts, 3);
    audio.uiClick();
    this.cb.onDraftChoices(this.draftChoices, this.relicCounts, !this.draftRerollUsed);
  }

  // Pointer & Keyboard Controls
  onPointerDown(pointerId, clientX, clientY) {
    if (this.mode !== "playing" || this.adPaused) return;
    audio.unlock();
    const w = this.renderer.screenToWorld(clientX, clientY);
    this.aiming = {
      pointerId,
      startX: w.x,
      startY: w.y,
      curX: w.x,
      curY: w.y,
      dirX: 0,
      dirY: -1,
      power: 0,
    };
    this.updateAimPreview();
  }

  onPointerMove(pointerId, clientX, clientY) {
    if (!this.aiming || this.aiming.pointerId !== pointerId || this.mode !== "playing") return;
    const w = this.renderer.screenToWorld(clientX, clientY);
    this.aiming.curX = w.x;
    this.aiming.curY = w.y;

    const dx = this.aiming.startX - w.x; // classic pull-back slingshot
    const dy = this.aiming.startY - w.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 4) {
      this.aiming.dirX = dx / dist;
      this.aiming.dirY = dy / dist;
    }
    this.aiming.power = dist < MIN_PULL_PX ? 0 : clamp((dist - MIN_PULL_PX) / (MAX_PULL_PX - MIN_PULL_PX), 0.25, 1);
    if (this.aiming.power > 0.25) audio.slingTick(this.aiming.power);
    this.updateAimPreview();
  }

  onPointerUp(pointerId) {
    if (!this.aiming || this.aiming.pointerId !== pointerId) return;
    const aim = this.aiming;
    this.aiming = null;
    this.preview = null;
    if (this.mode !== "playing" || aim.power < 0.25) return;
    this.launchPlayer(aim.dirX, aim.dirY, aim.power);
  }

  onPointerCancel() {
    this.aiming = null;
    this.preview = null;
  }

  quickBurstKey() {
    if (this.mode !== "playing" || this.adPaused) return;
    audio.unlock();
    let dx = 0;
    let dy = -1;
    // Aim at nearest enemy or prism
    const targets = [...this.enemies, ...this.obstacles.filter((o) => o.kind === "prism")];
    if (targets.length) {
      targets.sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y));
      const t = targets[0];
      const len = Math.hypot(t.x - this.player.x, t.y - this.player.y) || 1;
      dx = (t.x - this.player.x) / len;
      dy = (t.y - this.player.y) / len;
    }
    this.launchPlayer(dx, dy, 0.92);
  }

  launchPlayer(dirX, dirY, power) {
    if (!this.hasDraggedOnce) {
      this.hasDraggedOnce = true;
      this.save.tutorialDone = true;
      this.cb.onSaveChange();
    }

    const speedBonus = 1 + this.relic("kinetic_surge") * 0.18;
    const speed = BASE_LAUNCH_SPEED * (0.58 + power * 0.42) * speedBonus;
    this.player.vx = dirX * speed;
    this.player.vy = dirY * speed;
    this.player.isDashing = true;
    this.player.cooldown = 0.1;
    this.dashKills = 0;
    this.bouncesThisDash = 0;
    this.vitalComboUsed = false;

    const startCombo = 1 + this.relic("prism_res");
    this.combo = Math.max(startCombo, this.comboTimer > 0 ? this.combo : startCombo);
    this.comboTimer = 1.6;

    // Solar Split relic spawns homing sun-sparks
    const splitLv = this.relic("solar_split");
    if (splitLv > 0) {
      const count = 1 + splitLv;
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.55;
        const a = Math.atan2(dirY, dirX) + spread;
        this.sparks.push({
          x: this.player.x,
          y: this.player.y,
          vx: Math.cos(a) * 480,
          vy: Math.sin(a) * 480,
          r: 7,
          life: 1.5,
          dmg: 1 + Math.floor(splitLv * 0.5),
        });
      }
    }

    audio.launch(power);
    this.shake = Math.max(this.shake, 4 * power);
    this.spawnBurst(this.player.x, this.player.y, 10, this.getSkin().trail, 220);
  }

  updateAimPreview() {
    if (!this.aiming || this.aiming.power < 0.25) {
      this.preview = null;
      return;
    }
    const maxBounces = 2 + this.relic("focus_glass");
    const maxDist = 660 + this.relic("focus_glass") * 220;
    this.preview = traceBouncePreview({
      startX: this.player.x,
      startY: this.player.y,
      dirX: this.aiming.dirX,
      dirY: this.aiming.dirY,
      playerR: this.player.r,
      halfW: ARENA_HALF,
      halfH: ARENA_HALF,
      cornerR: ARENA_CORNER,
      obstacles: this.obstacles,
      maxDist,
      maxBounces,
      step: 6,
    });
  }

  getSkin() {
    return getSkinById(this.save.equippedSkin);
  }

  getHUDState() {
    const boss = this.enemies.find((e) => e.type === "boss");
    return {
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      score: this.score,
      wave: this.wave,
      combo: this.combo,
      shards: this.save.shards,
      bossHp: boss ? boss.hp : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
    };
  }

  step(rawDt) {
    if (this.adPaused || this.mode === "paused" || this.mode === "draft" || this.mode === "gameover") {
      return;
    }

    this.time += rawDt;

    // Screen shake decay
    if (this.shake > 0.1) {
      this.shakeX = (Math.random() * 2 - 1) * this.shake;
      this.shakeY = (Math.random() * 2 - 1) * this.shake;
      this.shake *= Math.pow(0.001, rawDt);
    } else {
      this.shake = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    if (this.waveFlash > 0) this.waveFlash = Math.max(0, this.waveFlash - rawDt * 1.4);

    // Hitstop impact freeze
    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - rawDt);
      return;
    }

    // Slow-mo while dragging aim
    const targetSlow =
      this.mode === "playing" && this.aiming && this.aiming.power >= 0.25 && this.player.focus > 0.04
        ? SLOW_MO_SCALE
        : 1;
    this.slowFactor += (targetSlow - this.slowFactor) * Math.min(1, rawDt * 16);

    if (this.mode === "playing") {
      const focusDrain = 0.36 / (1 + this.relic("focus_glass") * 0.65);
      if (this.aiming && this.aiming.power >= 0.25) {
        this.player.focus = Math.max(0, this.player.focus - rawDt * focusDrain);
      } else {
        this.player.focus = Math.min(1, this.player.focus + rawDt * 0.9);
      }
    }

    const dt = rawDt * this.slowFactor;

    // Title attract-mode demo
    if (this.mode === "title") {
      this.stepTitleDemo(dt);
      return;
    }

    // Keyboard gentle movement helper (accessibility alongside drag)
    let kx = 0;
    let ky = 0;
    if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) kx -= 1;
    if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) kx += 1;
    if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) ky -= 1;
    if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) ky += 1;
    if ((kx || ky) && !this.player.isDashing) {
      const kl = Math.hypot(kx, ky);
      this.player.vx += (kx / kl) * 820 * dt;
      this.player.vy += (ky / kl) * 820 * dt;
    }

    // Update combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0 && !this.player.isDashing) {
        this.combo = 1;
      }
    }
    if (this.shardStreakTimer > 0) {
      this.shardStreakTimer -= rawDt;
      if (this.shardStreakTimer <= 0) this.shardStreak = 0;
    }

    // Update pending spawns
    for (let i = this.pendingSpawns.length - 1; i >= 0; i--) {
      const sp = this.pendingSpawns[i];
      sp.timer -= dt;
      if (sp.timer <= 0) {
        this.spawnEnemy(sp.type, sp.x, sp.y);
        this.pendingSpawns.splice(i, 1);
      }
    }

    // Update obstacle animations & cooldowns
    for (const ob of this.obstacles) {
      ob.pulse = Math.max(0, ob.pulse - rawDt * 4.5);
      ob.echoCooldown = Math.max(0, ob.echoCooldown - dt);
    }

    // Player physics & bounce
    this.updatePlayer(dt);

    // Mini homing sun-sparks
    this.updateSparks(dt);

    // Enemies
    this.updateEnemies(dt);

    // Projectiles
    this.updateProjectiles(dt);

    // Mines (Ember Sigil)
    this.updateMines(dt);

    // Sun Shards pickup
    this.updateShards(dt);

    // FX
    this.updateFX(rawDt);

    // Keep live preview anchored to moving player during slow-mo
    if (this.aiming && this.aiming.power >= 0.25) {
      this.updateAimPreview();
    }

    // Check wave clear
    if (this.pendingSpawns.length === 0 && this.enemies.length === 0 && this.mode === "playing") {
      this.onWaveCleared();
    }

    this.cb.onHUDUpdate(this.getHUDState());
  }

  stepTitleDemo(dt) {
    const p = this.player;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const w = collideRoundedRect(p.x, p.y, p.r, ARENA_HALF, ARENA_HALF, ARENA_CORNER);
    if (w) {
      p.x = w.x;
      p.y = w.y;
      const r = reflect(p.vx, p.vy, w.nx, w.ny, 1);
      p.vx = r.vx;
      p.vy = r.vy;
      this.spawnBurst(w.x, w.y, 5, "#F4B632", 140);
    }
    for (const ob of this.obstacles) {
      ob.pulse = Math.max(0, ob.pulse - dt * 4);
      ob.echoCooldown = Math.max(0, ob.echoCooldown - dt);
      const c = collideCircle(p.x, p.y, p.r, ob.x, ob.y, ob.r);
      if (c) {
        p.x += c.nx * c.depth;
        p.y += c.ny * c.depth;
        const r = reflect(p.vx, p.vy, c.nx, c.ny, 1);
        p.vx = r.vx;
        p.vy = r.vy;
        ob.pulse = 1;
        this.spawnBurst(ob.x, ob.y, 8, ob.kind === "prism" ? "#2CBEB1" : "#E8D8C0", 170);
      }
    }
    // Keep speed lively
    const spd = Math.hypot(p.vx, p.vy) || 1;
    p.vx = (p.vx / spd) * 440;
    p.vy = (p.vy / spd) * 440;

    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 16) p.trail.shift();
    this.updateFX(dt);
  }

  updatePlayer(dt) {
    const p = this.player;
    p.invuln = Math.max(0, p.invuln - dt);
    p.cooldown = Math.max(0, p.cooldown - dt);

    // Move in substeps to avoid tunneling through thin obstacles at high dash speeds
    const steps = p.isDashing ? 2 : 1;
    const subDt = dt / steps;

    const bounceRetention = Math.min(0.99, 0.88 + this.relic("ricochet_mastery") * 0.035);

    for (let s = 0; s < steps; s++) {
      p.x += p.vx * subDt;
      p.y += p.vy * subDt;

      // Courtyard walls
      const wall = collideRoundedRect(p.x, p.y, p.r, ARENA_HALF, ARENA_HALF, ARENA_CORNER);
      if (wall) {
        p.x = wall.x;
        p.y = wall.y;
        const r = reflect(p.vx, p.vy, wall.nx, wall.ny, bounceRetention);
        p.vx = r.vx;
        p.vy = r.vy;
        const spdRatio = clamp(Math.hypot(p.vx, p.vy) / BASE_LAUNCH_SPEED, 0.2, 1);
        if (spdRatio > 0.26) {
          audio.stoneBounce(spdRatio);
          this.bouncesThisDash++;
          this.spawnBurst(wall.x - wall.nx * p.r, wall.y - wall.ny * p.r, 6, "#F4B632", 140);
          this.shake = Math.max(this.shake, 2.5 * spdRatio);
        }
      }

      // Obstacles (Stone Bumpers & Crystal Prisms)
      for (const ob of this.obstacles) {
        const c = collideCircle(p.x, p.y, p.r, ob.x, ob.y, ob.r);
        if (c) {
          p.x += c.nx * (c.depth + 0.5);
          p.y += c.ny * (c.depth + 0.5);
          const r = reflect(p.vx, p.vy, c.nx, c.ny, ob.kind === "prism" ? Math.min(1.04, bounceRetention + 0.08) : bounceRetention);
          p.vx = r.vx;
          p.vy = r.vy;
          ob.pulse = 1;
          this.bouncesThisDash++;

          if (ob.kind === "prism" && ob.echoCooldown <= 0) {
            this.triggerPrismEcho(ob);
          } else {
            audio.stoneBounce(clamp(Math.hypot(p.vx, p.vy) / BASE_LAUNCH_SPEED, 0.3, 1));
            this.spawnBurst(ob.x + c.nx * ob.r, ob.y + c.ny * ob.r, 7, "#E8D8C0", 160);
          }
        }
      }
    }

    // Smooth air friction
    const drag = p.isDashing ? Math.pow(0.28, dt) : Math.pow(0.03, dt);
    p.vx *= drag;
    p.vy *= drag;

    const speed = Math.hypot(p.vx, p.vy);
    p.isDashing = speed > DASH_THRESHOLD;
    if (!p.isDashing && speed < 14) {
      p.vx = 0;
      p.vy = 0;
    }

    // Ribbon trail
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > (p.isDashing ? 18 : 9)) {
      p.trail.shift();
    }
  }

  triggerPrismEcho(prism) {
    prism.echoCooldown = 0.45;
    this.combo += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.comboTimer = 2.0;

    // Vital Spark relic heal check
    const vitalLv = this.relic("vital_spark");
    if (vitalLv > 0 && !this.vitalComboUsed && this.combo >= 10 - (vitalLv - 1) * 2) {
      this.vitalComboUsed = true;
      if (this.player.hp < this.player.maxHp) {
        this.player.hp += 1;
        audio.heal();
        this.spawnPopup(this.player.x, this.player.y - 26, "+1 HEART", "#DF6948", 22);
      } else {
        this.save.shards += 15;
        this.runShards += 15;
        this.cb.onSaveChange();
        this.spawnPopup(this.player.x, this.player.y - 26, "+15 SHARDS", "#F4B632", 20);
      }
    }

    audio.prismHit(this.combo);
    this.shake = Math.max(this.shake, 5.5);
    this.hitStop = Math.max(this.hitStop, 0.025);
    this.shockwaves.push({
      x: prism.x,
      y: prism.y,
      radius: 135,
      life: 0.34,
      maxLife: 0.34,
      color: "#2CBEB1",
      width: 7,
    });
    this.spawnBurst(prism.x, prism.y, 14, "#2CBEB1", 260);
    this.spawnPopup(prism.x, prism.y - prism.r - 12, `×${this.combo}`, "#2CBEB1", 24);

    // Fire Echo light beams at nearest enemies!
    const beamCount = 2 + this.relic("twin_echo");
    const beamDmg = Math.max(1, Math.round((1 + this.relic("prism_res") * 0.6) * (1 + Math.min(2, (this.combo - 2) * 0.25))));
    const sorted = [...this.enemies].sort(
      (a, b) => Math.hypot(a.x - prism.x, a.y - prism.y) - Math.hypot(b.x - prism.x, b.y - prism.y)
    );
    const targets = sorted.slice(0, beamCount);
    for (const enemy of targets) {
      this.beams.push({
        x1: prism.x,
        y1: prism.y,
        x2: enemy.x,
        y2: enemy.y,
        life: 0.28,
        maxLife: 0.28,
        color: "#2CBEB1",
        width: 10,
      });
      audio.echoBeam();
      this.damageEnemy(enemy, beamDmg, true, enemy.x - prism.x, enemy.y - prism.y);
    }
  }

  updateSparks(dt) {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      if (this.enemies.length > 0) {
        const nearest = this.enemies.reduce((best, e) => {
          const d = Math.hypot(e.x - sp.x, e.y - sp.y);
          return d < best.d ? { e, d } : best;
        }, { e: null, d: Infinity }).e;
        if (nearest) {
          const ang = Math.atan2(nearest.y - sp.y, nearest.x - sp.x);
          sp.vx += Math.cos(ang) * 1450 * dt;
          sp.vy += Math.sin(ang) * 1450 * dt;
        }
      }
      const spd = Math.hypot(sp.vx, sp.vy) || 1;
      sp.vx = (sp.vx / spd) * Math.min(620, spd);
      sp.vy = (sp.vy / spd) * Math.min(620, spd);
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;

      const hitEnemy = this.enemies.find((e) => collideCircle(sp.x, sp.y, sp.r, e.x, e.y, e.r));
      if (hitEnemy) {
        this.damageEnemy(hitEnemy, sp.dmg, true, sp.vx, sp.vy);
        this.spawnBurst(sp.x, sp.y, 7, "#F4B632", 180);
        this.sparks.splice(i, 1);
      }
    }
  }

  updateEnemies(dt) {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5.5);

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const toPlayerAngle = Math.atan2(dy, dx);

      // AI behaviors
      if (e.type === "wisp" || e.type === "mini" || e.type === "splitter") {
        e.vx += (dx / dist) * e.speed * 3.4 * dt;
        e.vy += (dy / dist) * e.speed * 3.4 * dt;
      } else if (e.type === "bulwark") {
        const dAng = angleDiff(toPlayerAngle, e.shieldAngle);
        e.shieldAngle += clamp(dAng, -1.8 * dt, 1.8 * dt);
        e.vx += (dx / dist) * e.speed * 2.8 * dt;
        e.vy += (dy / dist) * e.speed * 2.8 * dt;
      } else if (e.type === "lancer") {
        if (e.chargeDash > 0) {
          e.chargeDash -= dt;
        } else if (e.telegraph > 0) {
          e.telegraph -= dt;
          e.vx *= 0.85;
          e.vy *= 0.85;
          if (e.telegraph <= 0) {
            e.vx = Math.cos(e.chargeAngle) * 510;
            e.vy = Math.sin(e.chargeAngle) * 510;
            e.chargeDash = 0.55;
            e.chargeTimer = 2.0 + Math.random() * 0.9;
          }
        } else {
          e.chargeAngle = toPlayerAngle;
          e.chargeTimer -= dt;
          e.vx += (dx / dist) * e.speed * 2.6 * dt;
          e.vy += (dy / dist) * e.speed * 2.6 * dt;
          if (e.chargeTimer <= 0 && dist < 380) {
            e.telegraph = 0.58;
            e.chargeAngle = toPlayerAngle;
          }
        }
      } else if (e.type === "orbiter") {
        const wantDist = 210;
        const radial = dist > wantDist ? 1 : dist < wantDist - 40 ? -1 : 0;
        e.vx += ((dx / dist) * radial + (-dy / dist) * 0.7) * e.speed * 2.4 * dt;
        e.vy += ((dy / dist) * radial + (dx / dist) * 0.7) * e.speed * 2.4 * dt;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.fireTimer = Math.max(1.8, 2.8 - this.wave * 0.05);
          this.projectiles.push({
            x: e.x + (dx / dist) * (e.r + 8),
            y: e.y + (dy / dist) * (e.r + 8),
            vx: (dx / dist) * 210,
            vy: (dy / dist) * 210,
            r: 8,
            friendly: false,
            life: 4.5,
          });
        }
      } else if (e.type === "boss") {
        e.shieldAngle += 0.95 * dt;
        e.vx += (dx / dist) * e.speed * 1.9 * dt;
        e.vy += (dy / dist) * e.speed * 1.9 * dt;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.fireTimer = 2.1;
          const count = 6;
          for (let k = 0; k < count; k++) {
            const a = e.shieldAngle + (k / count) * Math.PI * 2;
            this.projectiles.push({
              x: e.x + Math.cos(a) * (e.r + 12),
              y: e.y + Math.sin(a) * (e.r + 12),
              vx: Math.cos(a) * 195,
              vy: Math.sin(a) * 195,
              r: 9,
              friendly: false,
              life: 4.5,
            });
          }
        }
      }

      // Apply friction & cap
      e.vx *= Math.pow(0.18, dt);
      e.vy *= Math.pow(0.18, dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      // Enemy-wall collision
      const ew = collideRoundedRect(e.x, e.y, e.r, ARENA_HALF, ARENA_HALF, ARENA_CORNER);
      if (ew) {
        e.x = ew.x;
        e.y = ew.y;
        const r = reflect(e.vx, e.vy, ew.nx, ew.ny, 0.5);
        e.vx = r.vx;
        e.vy = r.vy;
      }

      // Enemy-obstacle collision
      for (const ob of this.obstacles) {
        const oc = collideCircle(e.x, e.y, e.r, ob.x, ob.y, ob.r);
        if (oc) {
          e.x += oc.nx * oc.depth;
          e.y += oc.ny * oc.depth;
        }
      }

      // Soft separation between enemies
      for (let j = i - 1; j >= 0; j--) {
        const other = this.enemies[j];
        const sc = collideCircle(e.x, e.y, e.r, other.x, other.y, other.r);
        if (sc) {
          e.x += sc.nx * sc.depth * 0.5;
          e.y += sc.ny * sc.depth * 0.5;
          other.x -= sc.nx * sc.depth * 0.5;
          other.y -= sc.ny * sc.depth * 0.5;
        }
      }

      // Player-Enemy Collision
      const pc = collideCircle(p.x, p.y, p.r, e.x, e.y, e.r);
      if (pc) {
        p.x += pc.nx * pc.depth * 0.7;
        p.y += pc.ny * pc.depth * 0.7;

        if (p.isDashing) {
          const hitAngle = Math.atan2(p.y - e.y, p.x - e.x);
          const blockedByBulwark = e.type === "bulwark" && Math.abs(angleDiff(hitAngle, e.shieldAngle)) < 0.92;
          const blockedByBoss =
            e.type === "boss" &&
            (Math.abs(angleDiff(hitAngle, e.shieldAngle)) < 0.62 ||
              Math.abs(angleDiff(hitAngle, e.shieldAngle + Math.PI)) < 0.62);

          if (blockedByBulwark || blockedByBoss) {
            // Deflect off front shield with satisfying metallic clank!
            const r = reflect(p.vx, p.vy, pc.nx, pc.ny, 0.92);
            p.vx = r.vx;
            p.vy = r.vy;
            e.vx -= pc.nx * 180;
            e.vy -= pc.ny * 180;
            e.hitFlash = 0.6;
            audio.shieldClank();
            this.spawnBurst(e.x + pc.nx * e.r, e.y + pc.ny * e.r, 8, "#C7CEFF", 180);
            this.spawnPopup(e.x, e.y - e.r - 12, "BLOCKED", "#8B95E5", 16);
          } else {
            const baseDmg = 1 + this.relic("kinetic_surge") * 0.5 + this.bouncesThisDash * this.relic("ricochet_mastery") * 0.28;
            const dmg = Math.max(1, Math.round(baseDmg * (1 + Math.min(1.5, (this.combo - 1) * 0.15))));
            // Keep player momentum slightly deflected so multi-kill chains feel awesome!
            const pushBack = e.type === "boss" ? 0.95 : 0.35;
            if (e.type === "boss") {
              const r = reflect(p.vx, p.vy, pc.nx, pc.ny, 0.95);
              p.vx = r.vx;
              p.vy = r.vy;
            } else {
              p.vx += pc.nx * Math.hypot(p.vx, p.vy) * pushBack * 0.2;
              p.vy += pc.ny * Math.hypot(p.vx, p.vy) * pushBack * 0.2;
            }
            this.combo += 1;
            if (this.combo > this.maxCombo) this.maxCombo = this.combo;
            this.comboTimer = 1.9;
            this.damageEnemy(e, dmg, false, -pc.nx, -pc.ny);
          }
        } else {
          // Player takes chip damage if not dashing
          this.hurtPlayer(pc.nx, pc.ny);
        }
      }
    }
  }

  damageEnemy(e, amount, fromBeam, pushX = 0, pushY = 0) {
    if (!this.enemies.includes(e)) return;
    e.hp -= amount;
    e.hitFlash = 1;
    const pl = Math.hypot(pushX, pushY) || 1;
    e.vx += (pushX / pl) * (e.type === "boss" ? 90 : 210);
    e.vy += (pushY / pl) * (e.type === "boss" ? 90 : 210);

    if (e.hp > 0) {
      audio.enemyHit(this.combo);
      this.spawnBurst(e.x, e.y, 6, fromBeam ? "#2CBEB1" : "#FF6B5A", 140);
      this.spawnPopup(e.x, e.y - e.r - 6, `-${amount}`, fromBeam ? "#2CBEB1" : "#FFF3C4", 18);
      return;
    }

    // Shattered!
    const idx = this.enemies.indexOf(e);
    if (idx !== -1) this.enemies.splice(idx, 1);

    const isBoss = e.type === "boss";
    audio.enemyShatter(isBoss);
    this.hitStop = Math.max(this.hitStop, isBoss ? 0.08 : 0.032);
    this.shake = Math.max(this.shake, isBoss ? 14 : 6);
    this.dashKills += 1;

    const gained = e.score * this.combo;
    this.score += gained;
    this.spawnBurst(e.x, e.y, isBoss ? 36 : 15, isBoss ? "#F4B632" : "#2D2540", isBoss ? 360 : 230);
    this.spawnBurst(e.x, e.y, isBoss ? 22 : 8, "#FF6B5A", isBoss ? 280 : 180);
    this.spawnPopup(e.x, e.y - 10, `+${gained}`, this.combo >= 3 ? "#F4B632" : "#FFF9EF", isBoss ? 32 : 20);

    // Drop Sun Shards
    const shardCount = isBoss ? 10 : e.type === "mini" ? 1 : Math.random() < 0.65 ? 2 : 1;
    for (let s = 0; s < shardCount; s++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 110;
      this.shards.push({
        x: e.x,
        y: e.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        value: isBoss ? 3 : 1,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Splitter spawns 2 minis
    if (e.type === "splitter") {
      for (const side of [-1, 1]) {
        this.spawnEnemy("mini", clamp(e.x + side * 20, -ARENA_HALF + 30, ARENA_HALF - 30), e.y);
      }
    }

    // Supernova relic: first kill per dash blasts nearby enemies
    const novaLv = this.relic("supernova");
    if (novaLv > 0 && this.dashKills === 1 && !fromBeam) {
      const rad = 115 + novaLv * 32;
      this.shockwaves.push({ x: e.x, y: e.y, radius: rad, life: 0.36, maxLife: 0.36, color: "#F4B632", width: 11 });
      const copy = [...this.enemies];
      for (const other of copy) {
        if (Math.hypot(other.x - e.x, other.y - e.y) <= rad) {
          this.damageEnemy(other, novaLv, true, other.x - e.x, other.y - e.y);
        }
      }
    }

    // Ember Sigil relic: drop a delayed sun-burst mine
    const mineLv = this.relic("chain_mine");
    if (mineLv > 0 && e.type !== "mini") {
      this.mines.push({
        x: e.x,
        y: e.y,
        radius: 82 + mineLv * 18,
        timer: 0.58,
        maxTimer: 0.58,
        dmg: mineLv,
      });
    }

    if (isBoss) happyTime();
  }

  hurtPlayer(nx, ny) {
    const p = this.player;
    if (p.invuln > 0) return;
    p.hp -= 1;
    p.invuln = 1.45;
    p.vx = nx * 320;
    p.vy = ny * 320;
    this.combo = 1;
    this.hitStop = 0.05;
    this.shake = 12;
    audio.playerHurt();
    this.spawnBurst(p.x, p.y, 16, "#DF6948", 240);
    this.shockwaves.push({ x: p.x, y: p.y, radius: 95, life: 0.3, maxLife: 0.3, color: "#DF6948", width: 8 });

    if (p.hp <= 0) {
      this.triggerGameOver();
    }
  }

  updateProjectiles(dt) {
    const p = this.player;
    const canDeflect = p.isDashing || this.relic("deflect_ward") > 0;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0 || collideRoundedRect(pr.x, pr.y, pr.r, ARENA_HALF, ARENA_HALF, ARENA_CORNER)) {
        this.spawnBurst(pr.x, pr.y, 5, pr.friendly ? "#F4B632" : "#FF6B5A", 90);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.friendly) {
        const hit = this.enemies.find((e) => collideCircle(pr.x, pr.y, pr.r, e.x, e.y, e.r));
        if (hit) {
          this.damageEnemy(hit, 2, true, pr.vx, pr.vy);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      // Enemy projectile vs player
      const pc = collideCircle(pr.x, pr.y, pr.r, p.x, p.y, p.r);
      if (pc) {
        if (canDeflect && p.isDashing) {
          pr.friendly = true;
          pr.vx = -pr.vx * 2.1;
          pr.vy = -pr.vy * 2.1;
          pr.life = 2.5;
          audio.deflect();
          this.spawnPopup(pr.x, pr.y - 12, "DEFLECT!", "#F4B632", 18);
          this.score += 120;
        } else {
          this.hurtPlayer(pc.nx, pc.ny);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  updateMines(dt) {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.timer -= dt;
      if (m.timer <= 0) {
        this.shockwaves.push({ x: m.x, y: m.y, radius: m.radius, life: 0.3, maxLife: 0.3, color: "#DF6948", width: 8 });
        this.spawnBurst(m.x, m.y, 12, "#F4B632", 220);
        audio.enemyHit(3);
        const copy = [...this.enemies];
        for (const e of copy) {
          if (Math.hypot(e.x - m.x, e.y - m.y) <= m.radius) {
            this.damageEnemy(e, m.dmg, true, e.x - m.x, e.y - m.y);
          }
        }
        this.mines.splice(i, 1);
      }
    }
  }

  updateShards(dt) {
    const p = this.player;
    const magR = 115 + this.relic("magnet_halo") * 125;
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.vx *= Math.pow(0.08, dt);
      s.vy *= Math.pow(0.08, dt);

      const dx = p.x - s.x;
      const dy = p.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < magR) {
        const pull = (1 - d / magR) * 760 + 180;
        s.vx += (dx / d) * pull * dt * 4;
        s.vy += (dy / d) * pull * dt * 4;
      }

      s.x += s.vx * dt;
      s.y += s.vy * dt;

      if (d < p.r + 14) {
        this.save.shards += s.value;
        this.runShards += s.value;
        this.shardStreak += 1;
        this.shardStreakTimer = 0.8;
        audio.pickupShard(this.shardStreak);
        this.shards.splice(i, 1);
        this.cb.onSaveChange();
      }
    }
  }

  updateFX(dt) {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].life -= dt;
      if (this.shockwaves[i].life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.18, dt);
      pt.vy *= Math.pow(0.18, dt);
      pt.rot += pt.vrot * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.y += pop.vy * dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
  }

  onWaveCleared() {
    audio.waveClear();
    const waveBonus = this.wave * 250;
    const shardBonus = 5 + this.wave * 2;
    this.score += waveBonus;
    this.save.shards += shardBonus;
    this.runShards += shardBonus;
    if (this.wave > this.save.bestWave) this.save.bestWave = this.wave;
    if (this.score > this.save.bestScore) this.save.bestScore = this.score;
    this.cb.onSaveChange();

    // Auto-collect remaining loose shards on wave clear
    for (const s of this.shards) {
      this.save.shards += s.value;
      this.runShards += s.value;
    }
    this.shards = [];

    this.aiming = null;
    this.preview = null;
    this.draftRerollUsed = false;
    this.draftChoices = pickRelicChoices(this.relicCounts, 3);
    if (this.draftChoices.length === 0) {
      // Every relic maxed — heal & go straight to next wave!
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
      this.loadWave(this.wave + 1);
      return;
    }

    gameplayStop();
    this.mode = "draft";
    this.cb.onModeChange("draft");
    this.cb.onDraftChoices(this.draftChoices, this.relicCounts, !this.draftRerollUsed);
  }

  triggerGameOver() {
    this.mode = "gameover";
    this.aiming = null;
    this.preview = null;
    gameplayStop();
    audio.gameOver();

    const isNewBest = this.score > this.bestBeforeRun && this.score > 0;
    if (this.score > this.save.bestScore) {
      this.save.bestScore = this.score;
    }
    if (isNewBest) {
      happyTime();
    }
    if (this.wave > this.save.bestWave) this.save.bestWave = this.wave;
    this.cb.onSaveChange();
    this.cb.onGameOver({
      score: this.score,
      bestScore: this.save.bestScore,
      isNewBest,
      wave: this.wave,
      maxCombo: this.maxCombo,
      shardsEarned: this.runShards,
      canRevive: !this.reviveUsed,
    });
    this.cb.onModeChange("gameover");
  }

  spawnBurst(x, y, count, color, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.5 + Math.random() * 5,
        color,
        shape: Math.random() < 0.55 ? "diamond" : "circle",
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 9,
        life: 0.28 + Math.random() * 0.34,
        maxLife: 0.62,
      });
    }
  }

  spawnPopup(x, y, text, color, size = 20) {
    this.popups.push({
      x,
      y,
      text,
      color,
      size,
      vy: -54,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  render() {
    this.renderer.render({
      theme: this.theme,
      time: this.time,
      slowFactor: this.slowFactor,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      waveFlash: this.waveFlash,
      player: this.player,
      skin: this.getSkin(),
      obstacles: this.obstacles,
      pendingSpawns: this.pendingSpawns,
      enemies: this.enemies,
      projectiles: this.projectiles,
      shards: this.shards,
      beams: this.beams,
      sparks: this.sparks,
      mines: this.mines,
      shockwaves: this.shockwaves,
      particles: this.particles,
      popups: this.popups,
      aiming: this.aiming,
      preview: this.preview,
      showTutorial: this.mode === "playing" && !this.hasDraggedOnce && this.wave === 1 && !this.aiming,
    });
  }
}
