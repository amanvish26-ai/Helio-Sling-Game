// High-craft sunlit sky-temple Canvas 2D renderer

import { ARENA_CORNER, ARENA_HALF } from "./data.js";

function roundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = 1280;
    this.height = 720;
    this.dpr = 1;
    this.scale = 1;
    this.centerX = 640;
    this.centerY = 360;

    // Static parallax sky props
    this.clouds = [
      { x: -0.35, y: 0.18, s: 1.15, speed: 0.008 },
      { x: 0.25, y: 0.12, s: 0.9, speed: 0.006 },
      { x: 0.78, y: 0.26, s: 1.35, speed: 0.009 },
      { x: 0.08, y: 0.78, s: 1.4, speed: 0.005 },
      { x: 0.65, y: 0.85, s: 1.1, speed: 0.007 },
      { x: 0.92, y: 0.72, s: 0.85, speed: 0.006 },
    ];
    this.monoliths = [
      { x: -0.44, y: 0.34, w: 38, h: 120, speed: 0.6 },
      { x: -0.37, y: 0.56, w: 22, h: 68, speed: 0.9 },
      { x: 0.43, y: 0.28, w: 42, h: 140, speed: 0.5 },
      { x: 0.38, y: 0.62, w: 24, h: 82, speed: 0.8 },
    ];
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(300, rect.width || window.innerWidth);
    this.height = Math.max(300, rect.height || window.innerHeight);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);

    // Fit 680x680 courtyard comfortably with generous room for HUD on both landscape and portrait
    const padX = this.width < 600 ? 22 : 48;
    const padY = this.width < 600 ? 118 : 112;
    const availW = Math.max(200, this.width - padX * 2);
    const availH = Math.max(200, this.height - padY * 2);
    this.scale = Math.min(availW / (ARENA_HALF * 2 + 28), availH / (ARENA_HALF * 2 + 28));
    this.centerX = this.width * 0.5;
    this.centerY = this.height * 0.5 + (this.width < 600 ? 14 : 18);
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.centerX) / this.scale,
      y: (sy - this.centerY) / this.scale,
    };
  }

  render(state) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const { theme, time } = state;

    // 1. Sky background
    this.drawSky(ctx, theme, time, state.slowFactor);

    // 2. Camera transform with shake
    ctx.save();
    ctx.translate(this.centerX + state.shakeX * this.scale, this.centerY + state.shakeY * this.scale);
    ctx.scale(this.scale, this.scale);

    // 3. Elevated courtyard base + floor
    this.drawArena(ctx, theme, time, state.slowFactor, state.waveFlash);

    // 4. Ground hazards / mines / spawn telegraphs
    this.drawSpawns(ctx, state.pendingSpawns, time);
    this.drawMines(ctx, state.mines, time);
    this.drawShockwaves(ctx, state.shockwaves);

    // 5. Shards
    this.drawShards(ctx, state.shards, time);

    // 6. Slingshot live preview (below orb & enemies for clean readability)
    if (state.aiming && state.preview) {
      this.drawPreview(ctx, state.player, state.aiming, state.preview, time);
    }

    // 7. Obstacles (Stone bumpers & Crystal Prisms)
    this.drawObstacles(ctx, state.obstacles, time);

    // 8. Echo Light Beams
    this.drawBeams(ctx, state.beams);

    // 9. Enemies
    this.drawEnemies(ctx, state.enemies, time);

    // 10. Projectiles
    this.drawProjectiles(ctx, state.projectiles, time);

    // 11. Player trail + orb + focus ring
    this.drawTrail(ctx, state.player.trail, state.skin);
    this.drawPlayer(ctx, state.player, state.skin, state.aiming, time);

    // 12. Mini sun sparks
    this.drawSparks(ctx, state.sparks, state.skin);

    // 13. Particles
    this.drawParticles(ctx, state.particles);

    // 14. First-time animated drag hint
    if (state.showTutorial) {
      this.drawTutorialHand(ctx, state.player, state.obstacles, time);
    }

    // 15. Floating popups
    this.drawPopups(ctx, state.popups);

    ctx.restore();

    // 16. Subtle warm vignette when in aiming slow-mo
    if (state.slowFactor < 0.92) {
      const a = (1 - state.slowFactor) * 0.24;
      const grad = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        Math.min(this.width, this.height) * 0.22,
        this.width * 0.5,
        this.height * 0.5,
        Math.max(this.width, this.height) * 0.72
      );
      grad.addColorStop(0, "rgba(44, 190, 177, 0)");
      grad.addColorStop(1, `rgba(26, 40, 56, ${a.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }

  drawSky(ctx, theme, time, slowFactor) {
    const grad = ctx.createLinearGradient(0, 0, 0, this.height);
    grad.addColorStop(0, theme.top);
    grad.addColorStop(0.54, theme.mid);
    grad.addColorStop(1, theme.bot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Soft glowing sun disc in upper-left sky
    const sunX = this.width * 0.16;
    const sunY = this.height * 0.18;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, Math.max(this.width, this.height) * 0.42);
    sunGlow.addColorStop(0, theme.sun);
    sunGlow.addColorStop(0.2, "rgba(255, 242, 194, 0.42)");
    sunGlow.addColorStop(1, "rgba(255, 242, 194, 0)");
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, 0, this.width, this.height);

    // Gentle diagonal sunbeams
    ctx.save();
    ctx.fillStyle = "rgba(255, 251, 235, 0.11)";
    for (let i = 0; i < 3; i++) {
      const shift = Math.sin(time * 0.25 + i * 2) * 18;
      ctx.beginPath();
      ctx.moveTo(this.width * (0.04 + i * 0.18) + shift, 0);
      ctx.lineTo(this.width * (0.12 + i * 0.18) + shift, 0);
      ctx.lineTo(this.width * (0.45 + i * 0.18) + shift, this.height);
      ctx.lineTo(this.width * (0.31 + i * 0.18) + shift, this.height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Distant floating monoliths
    ctx.save();
    for (const m of this.monoliths) {
      const mx = this.width * 0.5 + m.x * this.width;
      const my = m.y * this.height + Math.sin(time * m.speed + m.x * 10) * 8;
      ctx.fillStyle = "rgba(120, 108, 132, 0.18)";
      ctx.beginPath();
      ctx.roundRect(mx - m.w * 0.5, my - m.h * 0.5, m.w, m.h, 6);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 248, 236, 0.28)";
      ctx.fillRect(mx - m.w * 0.5, my - m.h * 0.5, m.w * 0.35, m.h);
    }
    ctx.restore();

    // Layered drifting sunlit clouds
    ctx.save();
    ctx.globalAlpha = 0.72 + (1 - slowFactor) * 0.08;
    for (const c of this.clouds) {
      const drift = (c.x + time * c.speed) % 1.45;
      const cx = (drift < -0.2 ? drift + 1.45 : drift - 0.18) * this.width;
      const cy = c.y * this.height;
      const s = c.s * Math.min(this.width, this.height) * 0.095;
      ctx.fillStyle = theme.cloud;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.62, 0, Math.PI * 2);
      ctx.arc(cx + s * 0.58, cy + s * 0.06, s * 0.48, 0, Math.PI * 2);
      ctx.arc(cx - s * 0.56, cy + s * 0.1, s * 0.44, 0, Math.PI * 2);
      ctx.arc(cx + s * 0.22, cy - s * 0.3, s * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawArena(ctx, theme, time, slowFactor, waveFlash) {
    const half = ARENA_HALF;
    const outer = half + 18;
    const corner = ARENA_CORNER;

    // Floating platform drop shadow
    ctx.save();
    ctx.fillStyle = "rgba(42, 34, 58, 0.2)";
    roundedRectPath(ctx, -outer + 4, -outer + 26, outer * 2, outer * 2, corner + 14);
    ctx.fill();

    // Lower carved stone rim (3D depth)
    ctx.fillStyle = theme.wallDark;
    roundedRectPath(ctx, -outer, -outer + 12, outer * 2, outer * 2, corner + 14);
    ctx.fill();

    // Terracotta raised outer border wall
    ctx.fillStyle = theme.wall;
    roundedRectPath(ctx, -outer, -outer, outer * 2, outer * 2, corner + 14);
    ctx.fill();

    // Crisp rim outline
    ctx.strokeStyle = "#2A2438";
    ctx.lineWidth = 4;
    roundedRectPath(ctx, -outer, -outer, outer * 2, outer * 2, corner + 14);
    ctx.stroke();

    // Inner bevel ring
    ctx.fillStyle = theme.stoneEdge;
    roundedRectPath(ctx, -half - 4, -half - 4, (half + 4) * 2, (half + 4) * 2, corner + 4);
    ctx.fill();

    // Courtyard playable stone surface
    ctx.save();
    roundedRectPath(ctx, -half, -half, half * 2, half * 2, corner);
    ctx.clip();

    const floorGrad = ctx.createLinearGradient(-half, -half, half, half);
    floorGrad.addColorStop(0, "#FFFDF7");
    floorGrad.addColorStop(0.55, theme.stone);
    floorGrad.addColorStop(1, "#EDE0CA");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(-half, -half, half * 2, half * 2);

    // Subtle limestone tile grid
    ctx.strokeStyle = "rgba(130, 104, 72, 0.11)";
    ctx.lineWidth = 1.6;
    const step = 85;
    for (let x = -half + step; x < half; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, -half);
      ctx.lineTo(x, half);
      ctx.stroke();
    }
    for (let y = -half + step; y < half; y += step) {
      ctx.beginPath();
      ctx.moveTo(-half, y);
      ctx.lineTo(half, y);
      ctx.stroke();
    }

    // Center etched sundial compass motif
    ctx.strokeStyle = "rgba(217, 130, 74, 0.22)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 128, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 114, 0, Math.PI * 2);
    ctx.setLineDash([8, 10]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + time * 0.02;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
      ctx.lineTo(Math.cos(a) * 108, Math.sin(a) * 108);
      ctx.stroke();
    }

    // Gentle inner wall shadow
    const wallShadow = ctx.createLinearGradient(0, -half, 0, -half + 32);
    wallShadow.addColorStop(0, "rgba(72, 46, 36, 0.16)");
    wallShadow.addColorStop(1, "rgba(72, 46, 36, 0)");
    ctx.fillStyle = wallShadow;
    ctx.fillRect(-half, -half, half * 2, 32);

    // Subtle slow-mo grid shimmer
    if (slowFactor < 0.9) {
      ctx.fillStyle = `rgba(44, 190, 177, ${((1 - slowFactor) * 0.07).toFixed(3)})`;
      ctx.fillRect(-half, -half, half * 2, half * 2);
    }

    // Wave clear golden flash
    if (waveFlash > 0) {
      ctx.fillStyle = `rgba(255, 240, 190, ${(waveFlash * 0.45).toFixed(3)})`;
      ctx.fillRect(-half, -half, half * 2, half * 2);
    }

    ctx.restore();

    // Inner rim stroke
    ctx.strokeStyle = "rgba(42, 36, 56, 0.25)";
    ctx.lineWidth = 3;
    roundedRectPath(ctx, -half, -half, half * 2, half * 2, corner);
    ctx.stroke();

    ctx.restore();
  }

  drawSpawns(ctx, pendingSpawns, time) {
    for (const sp of pendingSpawns) {
      if (sp.timer > 0.95) continue;
      const t = 1 - Math.max(0, sp.timer) / 0.95;
      const r = Math.max(2, 34 - t * 14);
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.globalAlpha = 0.35 + t * 0.55;
      ctx.strokeStyle = sp.type === "boss" ? "#DF6948" : "#6B4272";
      ctx.lineWidth = sp.type === "boss" ? 4.5 : 3;
      ctx.beginPath();
      ctx.arc(0, 0, sp.type === "boss" ? r * 1.8 : r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "rgba(42, 36, 56, 0.14)";
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, (sp.type === "boss" ? 38 : 16) * t + Math.sin(time * 24) * 2), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawMines(ctx, mines, time) {
    for (const m of mines) {
      const p = 1 - m.timer / m.maxTimer;
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.strokeStyle = `rgba(223, 105, 72, ${0.4 + p * 0.5})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, m.radius * (0.45 + p * 0.55)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#F4B632";
      ctx.strokeStyle = "#DF6948";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, 9 + Math.sin(time * 26) * 2.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  drawShockwaves(ctx, waves) {
    for (const w of waves) {
      const t = 1 - w.life / w.maxLife;
      ctx.save();
      ctx.strokeStyle = w.color;
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.lineWidth = Math.max(1.5, (1 - t) * w.width);
      ctx.beginPath();
      ctx.arc(w.x, w.y, Math.max(1, w.radius * (0.18 + t * 0.82)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawObstacles(ctx, obstacles, time) {
    for (const ob of obstacles) {
      ctx.save();
      ctx.translate(ob.x, ob.y);
      const scale = 1 + ob.pulse * 0.16;
      ctx.scale(scale, scale);

      // Ground contact shadow
      ctx.fillStyle = "rgba(42, 36, 56, 0.16)";
      ctx.beginPath();
      ctx.ellipse(2, 9, ob.r * 0.96, ob.r * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();

      if (ob.kind === "stone") {
        // Carved stone octagon pillar
        const sides = 8;
        const drawPoly = (r, oy) => {
          ctx.beginPath();
          for (let i = 0; i < sides; i++) {
            const a = (i / sides) * Math.PI * 2 + Math.PI / 8;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r + oy;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        };

        // Side depth
        drawPoly(ob.r, 5);
        ctx.fillStyle = "#B89E7E";
        ctx.fill();
        ctx.strokeStyle = "#2A2438";
        ctx.lineWidth = 3;
        ctx.stroke();

        // Top face
        drawPoly(ob.r, 0);
        const sg = ctx.createLinearGradient(-ob.r, -ob.r, ob.r, ob.r);
        sg.addColorStop(0, "#FFF9EE");
        sg.addColorStop(1, "#DCC8AB");
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.stroke();

        // Carved seal
        drawPoly(ob.r * 0.56, 0);
        ctx.strokeStyle = "rgba(168, 128, 88, 0.45)";
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        // Faceted Crystal Prism (signature mechanic!)
        const ready = ob.echoCooldown <= 0;
        const rot = time * 0.7 + ob.phase;

        // Ambient halo ring
        ctx.strokeStyle = ready
          ? `rgba(44, 190, 177, ${0.38 + Math.sin(time * 4 + ob.phase) * 0.14})`
          : "rgba(140, 160, 165, 0.25)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, ob.r + 7 + Math.sin(time * 3 + ob.phase) * 2, 0, Math.PI * 2);
        ctx.stroke();

        // Outer base ring
        ctx.fillStyle = ready ? "#16756D" : "#5D7378";
        ctx.strokeStyle = "#2A2438";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 3, ob.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Main crystal body
        const g = ctx.createRadialGradient(-ob.r * 0.28, -ob.r * 0.3, 3, 0, 0, ob.r);
        if (ob.pulse > 0.25) {
          g.addColorStop(0, "#FFFFFF");
          g.addColorStop(0.55, "#A7FFF7");
          g.addColorStop(1, "#2CBEB1");
        } else if (ready) {
          g.addColorStop(0, "#E4FFFC");
          g.addColorStop(0.45, "#42D4C6");
          g.addColorStop(1, "#168F85");
        } else {
          g.addColorStop(0, "#CFE2E4");
          g.addColorStop(1, "#6C888D");
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, ob.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Rotating faceted diamond inside
        ctx.save();
        ctx.rotate(rot);
        ctx.fillStyle = ready ? "rgba(255, 255, 255, 0.85)" : "rgba(255, 255, 255, 0.35)";
        ctx.beginPath();
        const dr = ob.r * 0.56;
        ctx.moveTo(0, -dr);
        ctx.lineTo(dr * 0.68, 0);
        ctx.lineTo(0, dr);
        ctx.lineTo(-dr * 0.68, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Cooldown sweep if recently echoed
        if (!ready) {
          const frac = Math.min(1, ob.echoCooldown / 0.45);
          ctx.strokeStyle = "#F4B632";
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, ob.r + 3, -Math.PI / 2, -Math.PI / 2 + (1 - frac) * Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  drawPreview(ctx, player, aiming, preview, time) {
    // Pull-back slingshot band
    ctx.save();
    ctx.strokeStyle = "rgba(42, 36, 56, 0.25)";
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x - aiming.dirX * aiming.power * 72, player.y - aiming.dirY * aiming.power * 72);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pull anchor knob
    ctx.fillStyle = "#FFF9EF";
    ctx.strokeStyle = "#2A2438";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x - aiming.dirX * aiming.power * 72, player.y - aiming.dirY * aiming.power * 72, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dotted forward bounce prediction segments
    for (let i = 0; i < preview.segments.length; i++) {
      const seg = preview.segments[i];
      const alpha = Math.max(0.28, 0.9 - i * 0.24);
      ctx.strokeStyle = i === 0 ? `rgba(42, 36, 56, ${alpha})` : `rgba(25, 148, 136, ${alpha})`;
      ctx.lineWidth = i === 0 ? 4 : 3.2;
      ctx.lineCap = "round";
      ctx.setLineDash([4, 11]);
      ctx.lineDashOffset = -time * 48;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Bounce impact markers (glowing teal diamond when hitting a Crystal Prism!)
    for (const h of preview.hits) {
      ctx.save();
      ctx.translate(h.x, h.y);
      if (h.type === "prism") {
        ctx.fillStyle = "#2CBEB1";
        ctx.strokeStyle = "#FFF9EF";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(10, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = "#FFF9EF";
        ctx.strokeStyle = "#2A2438";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  drawBeams(ctx, beams) {
    for (const b of beams) {
      const alpha = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.lineCap = "round";
      ctx.globalAlpha = alpha;
      // Outer teal/gold aura
      ctx.strokeStyle = b.color || "#2CBEB1";
      ctx.lineWidth = b.width * 2.1 * alpha;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      // White-gold hot core
      ctx.strokeStyle = "#FFFDF5";
      ctx.lineWidth = b.width * 0.72 * alpha;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawShards(ctx, shards, time) {
    for (const s of shards) {
      const bob = Math.sin(time * 5 + s.phase) * 2.5;
      ctx.save();
      ctx.translate(s.x, s.y + bob);
      ctx.fillStyle = "rgba(42, 36, 56, 0.14)";
      ctx.beginPath();
      ctx.ellipse(0, 9 - bob, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      const sz = s.value >= 3 ? 9 : 7;
      ctx.fillStyle = s.value >= 3 ? "#2CBEB1" : "#F4B632";
      ctx.strokeStyle = "#2A2438";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.lineTo(sz * 0.75, 0);
      ctx.lineTo(0, sz);
      ctx.lineTo(-sz * 0.75, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#FFFDF2";
      ctx.beginPath();
      ctx.arc(-1.5, -2, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawEnemies(ctx, enemies, time) {
    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);

      // Lancer aiming laser telegraph
      if (e.type === "lancer" && e.telegraph > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(232, 78, 65, ${0.4 + Math.sin(time * 36) * 0.28})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(e.chargeAngle) * 260, Math.sin(e.chargeAngle) * 260);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Ground contact shadow
      ctx.fillStyle = "rgba(42, 36, 56, 0.22)";
      ctx.beginPath();
      ctx.ellipse(2, e.r * 0.52, e.r * 0.88, e.r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();

      const squash = 1 + e.hitFlash * 0.22;
      ctx.scale(squash, 1 / Math.max(0.85, squash * 0.96));

      const bodyFill = e.hitFlash > 0.25 ? "#FFFFFF" : "#2D2540";
      const accent = e.hitFlash > 0.25 ? "#FFF3D1" : e.type === "boss" ? "#F4B632" : "#FF6B5A";

      ctx.strokeStyle = "#181326";
      ctx.lineWidth = e.type === "boss" ? 4.5 : 3;

      if (e.type === "wisp" || e.type === "mini") {
        // Diamond wisp
        ctx.rotate(Math.sin(time * 4 + e.phase) * 0.14);
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        ctx.moveTo(0, -e.r * 1.12);
        ctx.lineTo(e.r * 1.0, 0);
        ctx.lineTo(0, e.r * 1.12);
        ctx.lineTo(-e.r * 1.0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing eye
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(0, 0, e.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === "bulwark") {
        // Heavy octagon with glowing front shield arc
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const px = Math.cos(a) * e.r;
          const py = Math.sin(a) * e.r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Eyes pointing toward shieldAngle
        ctx.save();
        ctx.rotate(e.shieldAngle);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(e.r * 0.28, -5, 3, 0, Math.PI * 2);
        ctx.arc(e.r * 0.28, 5, 3, 0, Math.PI * 2);
        ctx.fill();

        // Front reflective shield arc
        ctx.strokeStyle = "#8B95E5";
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 7, -0.92, 0.92);
        ctx.stroke();
        ctx.strokeStyle = "#E4E8FF";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 7, -0.78, 0.78);
        ctx.stroke();
        ctx.restore();
      } else if (e.type === "splitter") {
        // Cracked hexagon
        ctx.rotate(time * 0.6 + e.phase);
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const rr = i % 2 === 0 ? e.r * 1.06 : e.r * 0.88;
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Twin glowing seam cores
        ctx.strokeStyle = "#FF8C52";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-e.r * 0.5, -e.r * 0.5);
        ctx.lineTo(e.r * 0.5, e.r * 0.5);
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(-5, 3, 3.2, 0, Math.PI * 2);
        ctx.arc(5, -3, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === "lancer") {
        ctx.rotate(e.chargeAngle);
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        ctx.moveTo(e.r * 1.35, 0);
        ctx.lineTo(-e.r * 0.85, -e.r * 0.82);
        ctx.lineTo(-e.r * 0.45, 0);
        ctx.lineTo(-e.r * 0.85, e.r * 0.82);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = e.telegraph > 0 ? "#FFF099" : accent;
        ctx.beginPath();
        ctx.arc(e.r * 0.25, 0, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === "orbiter") {
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        ctx.arc(0, 0, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Rotating turret halo
        ctx.save();
        ctx.rotate(time * 2.2 + e.phase);
        ctx.strokeStyle = "#FF7B6B";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 5, 0, Math.PI * 0.65);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, e.r + 5, Math.PI, Math.PI * 1.65);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(0, 0, e.r * 0.38, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === "boss") {
        // Obsidian Colossus
        ctx.fillStyle = bodyFill;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + e.shieldAngle * 0.2;
          const rr = i % 2 === 0 ? e.r * 1.05 : e.r * 0.92;
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Rotating twin shield arcs
        ctx.save();
        ctx.rotate(e.shieldAngle);
        ctx.strokeStyle = "#8B95E5";
        ctx.lineWidth = 9;
        ctx.lineCap = "round";
        for (let k = 0; k < 2; k++) {
          ctx.beginPath();
          ctx.arc(0, 0, e.r + 12, k * Math.PI - 0.62, k * Math.PI + 0.62);
          ctx.stroke();
        }
        ctx.restore();

        // Inner fiery core
        ctx.fillStyle = "#FF6B5A";
        ctx.beginPath();
        ctx.arc(0, 0, e.r * 0.42 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFF2C2";
        ctx.beginPath();
        ctx.arc(0, 0, e.r * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (e.type !== "boss" && e.maxHp > 1 && e.hp < e.maxHp) {
        const w = e.r * 1.9;
        const h = 5;
        const bx = e.x - w / 2;
        const by = e.y - e.r - 13;
        ctx.fillStyle = "rgba(42, 36, 56, 0.72)";
        ctx.beginPath();
        ctx.roundRect(bx, by, w, h, 3);
        ctx.fill();
        ctx.fillStyle = "#FF6B5A";
        ctx.beginPath();
        ctx.roundRect(bx + 1, by + 1, Math.max(0, (w - 2) * (e.hp / e.maxHp)), h - 2, 2);
        ctx.fill();
      }
    }
  }

  drawProjectiles(ctx, projectiles, time) {
    for (const p of projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.friendly) {
        ctx.fillStyle = "#FFF3C4";
        ctx.strokeStyle = "#F4B632";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = "#FF6B5A";
        ctx.strokeStyle = "#2A2438";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, p.r + Math.sin(time * 20) * 1.2), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FFF0E6";
        ctx.beginPath();
        ctx.arc(-2, -2, p.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawTrail(ctx, trail, skin) {
    if (trail.length < 2) return;
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      const frac = i / trail.length;
      ctx.strokeStyle = skin.trail;
      ctx.globalAlpha = frac * 0.5;
      ctx.lineWidth = Math.max(2, frac * 22);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPlayer(ctx, p, skin, aiming, time) {
    ctx.save();
    ctx.translate(p.x, p.y);

    // Contact shadow
    ctx.fillStyle = "rgba(42, 36, 56, 0.2)";
    ctx.beginPath();
    ctx.ellipse(2, p.r * 0.58, p.r * 0.92, p.r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Slow-mo focus bar arc while aiming
    if (aiming && p.focus < 0.999) {
      ctx.strokeStyle = "rgba(42, 36, 56, 0.2)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, p.r + 16, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = p.focus > 0.28 ? "#2CBEB1" : "#DF6948";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, p.r + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, p.focus));
      ctx.stroke();
    }

    // Orbiting amber shield petals representing current HP
    for (let i = 0; i < p.hp; i++) {
      const a = time * 1.65 + (i / Math.max(1, p.hp)) * Math.PI * 2;
      const ox = Math.cos(a) * (p.r + 10);
      const oy = Math.sin(a) * (p.r + 10);
      ctx.fillStyle = "#F4B632";
      ctx.strokeStyle = "#2A2438";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ox, oy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Outer radiant glow during dash
    const glowR = p.isDashing ? p.r * 2.1 : p.r * 1.55;
    const glow = ctx.createRadialGradient(0, 0, p.r * 0.2, 0, 0, glowR);
    glow.addColorStop(0, skin.glow);
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Blink briefly during invulnerability
    if (p.invuln > 0 && Math.floor(time * 18) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // Squash & stretch along velocity
    const spd = Math.hypot(p.vx, p.vy);
    if (spd > 180) {
      const ang = Math.atan2(p.vy, p.vx);
      const stretch = Math.min(1.22, 1 + spd / 2400);
      ctx.rotate(ang);
      ctx.scale(stretch, 1 / stretch);
    }

    const og = ctx.createRadialGradient(-p.r * 0.32, -p.r * 0.32, 2, 0, 0, p.r);
    og.addColorStop(0, skin.core);
    og.addColorStop(0.55, skin.mid);
    og.addColorStop(1, skin.rim);
    ctx.fillStyle = og;
    ctx.strokeStyle = "#2A2438";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp specular highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.beginPath();
    ctx.ellipse(-p.r * 0.3, -p.r * 0.34, p.r * 0.28, p.r * 0.16, -0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawSparks(ctx, sparks, skin) {
    for (const sp of sparks) {
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.fillStyle = skin.trail;
      ctx.strokeStyle = "#FFFDF5";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, sp.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  drawParticles(ctx, particles) {
    for (const pt of particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.fillStyle = pt.color;
      if (pt.shape === "diamond") {
        const s = pt.size * (0.5 + alpha * 0.5);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.7, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.7, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawTutorialHand(ctx, player, obstacles, time) {
    // Demonstrate pulling down-right to launch up-left into a glowing Crystal Prism
    const prism = obstacles.find((o) => o.kind === "prism");
    const tx = prism ? prism.x : -150;
    const ty = prism ? prism.y : -90;
    const ang = Math.atan2(ty - player.y, tx - player.x);
    const cycle = (time * 0.75) % 1;
    const pull = Math.sin(Math.min(1, cycle * 1.4) * Math.PI * 0.5);
    const alpha = cycle > 0.85 ? (1 - cycle) / 0.15 : 1;

    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    const px = player.x - Math.cos(ang) * (24 + pull * 96);
    const py = player.y - Math.sin(ang) * (24 + pull * 96);

    // Subtle target ring around first prism
    if (prism) {
      ctx.strokeStyle = "#2CBEB1";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(prism.x, prism.y, prism.r + 16 + Math.sin(time * 6) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Pull indicator line
    ctx.strokeStyle = "#2A2438";
    ctx.lineWidth = 3.5;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pointer dot
    ctx.fillStyle = "#FFF9EF";
    ctx.strokeStyle = "#2A2438";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#DF6948";
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();

    // Label pill
    ctx.fillStyle = "#2A2438";
    ctx.beginPath();
    ctx.roundRect(px - 44, py + 24, 88, 24, 12);
    ctx.fill();
    ctx.fillStyle = "#FFF9EF";
    ctx.font = "800 11px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PULL & AIM", px, py + 36);
    ctx.restore();
  }

  drawPopups(ctx, popups) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const pop of popups) {
      const t = 1 - pop.life / pop.maxLife;
      const alpha = t < 0.7 ? 1 : (1 - t) / 0.3;
      ctx.globalAlpha = Math.max(0, alpha);
      const scale = t < 0.15 ? 0.75 + (t / 0.15) * 0.4 : 1.05 - t * 0.1;
      ctx.save();
      ctx.translate(pop.x, pop.y);
      ctx.scale(scale, scale);
      ctx.font = `900 ${pop.size}px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif`;
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "#2A2438";
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }
}
