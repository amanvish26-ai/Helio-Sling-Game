// Pure collision & ricochet preview math (unit-testable, zero DOM dependencies)

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function angleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function reflect(vx, vy, nx, ny, restitution = 1) {
  const dot = vx * nx + vy * ny;
  if (dot >= 0) return { vx, vy };
  const rx = vx - 2 * dot * nx;
  const ry = vy - 2 * dot * ny;
  return { vx: rx * restitution, vy: ry * restitution };
}

/**
 * Keeps a circle inside a centered rounded rectangle of half-size (halfW, halfH) and corner radius cornerR.
 * Returns null if no collision, otherwise { x, y, nx, ny, depth }.
 */
export function collideRoundedRect(x, y, r, halfW, halfH, cornerR) {
  const innerW = Math.max(0, halfW - cornerR);
  const innerH = Math.max(0, halfH - cornerR);
  const maxDist = Math.max(0, cornerR - r);

  // Corner arc regions
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  if (ax > innerW && ay > innerH) {
    const cx = Math.sign(x) * innerW;
    const cy = Math.sign(y) * innerH;
    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) {
      const inv = dist > 0.0001 ? 1 / dist : 1;
      const nx = -dx * inv; // pointing inward
      const ny = -dy * inv;
      return {
        x: cx + dx * inv * maxDist,
        y: cy + dy * inv * maxDist,
        nx,
        ny,
        depth: dist - maxDist,
      };
    }
    return null;
  }

  // Straight edges
  const limitX = halfW - r;
  const limitY = halfH - r;
  if (x > limitX) return { x: limitX, y, nx: -1, ny: 0, depth: x - limitX };
  if (x < -limitX) return { x: -limitX, y, nx: 1, ny: 0, depth: -limitX - x };
  if (y > limitY) return { x, y: limitY, nx: 0, ny: -1, depth: y - limitY };
  if (y < -limitY) return { x, y: -limitY, nx: 0, ny: 1, depth: -limitY - y };
  return null;
}

/**
 * Resolves overlap between circle A and circle B.
 * Returns null if separated, otherwise { nx, ny, depth } with normal pointing from B to A.
 */
export function collideCircle(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const minDist = ar + br;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minDist * minDist) return null;
  const d = Math.sqrt(d2);
  if (d < 0.0001) {
    return { nx: 0, ny: -1, depth: minDist };
  }
  return { nx: dx / d, ny: dy / d, depth: minDist - d };
}

/**
 * Ray-marched bounce preview against arena rounded walls + circular obstacles.
 * Accurate, fast, and handles multiple bounces cleanly without corner tunneling.
 */
export function traceBouncePreview({
  startX,
  startY,
  dirX,
  dirY,
  playerR,
  halfW,
  halfH,
  cornerR,
  obstacles,
  maxDist = 660,
  maxBounces = 2,
  step = 6,
}) {
  const len = Math.hypot(dirX, dirY);
  if (len < 0.0001) return { segments: [], hits: [] };
  let vx = dirX / len;
  let vy = dirY / len;
  let x = startX;
  let y = startY;
  let segStartX = x;
  let segStartY = y;

  const segments = [];
  const hits = [];
  let traveled = 0;
  let bounces = 0;

  while (traveled < maxDist) {
    const move = Math.min(step, maxDist - traveled);
    x += vx * move;
    y += vy * move;
    traveled += move;

    let hit = null;
    let hitType = null;
    let hitObj = null;

    // Check obstacles first
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const c = collideCircle(x, y, playerR, ob.x, ob.y, ob.r);
      if (c) {
        hit = {
          x: x + c.nx * (c.depth + 0.5),
          y: y + c.ny * (c.depth + 0.5),
          nx: c.nx,
          ny: c.ny,
        };
        hitType = ob.kind; // "prism" | "stone"
        hitObj = ob;
        break;
      }
    }

    // Check arena walls
    if (!hit) {
      const w = collideRoundedRect(x, y, playerR, halfW, halfH, cornerR);
      if (w) {
        hit = { x: w.x, y: w.y, nx: w.nx, ny: w.ny };
        hitType = "wall";
      }
    }

    if (hit) {
      segments.push({ x1: segStartX, y1: segStartY, x2: hit.x, y2: hit.y });
      hits.push({ x: hit.x, y: hit.y, type: hitType, id: hitObj ? hitObj.id : null });

      if (bounces >= maxBounces) {
        return { segments, hits };
      }

      const r = reflect(vx, vy, hit.nx, hit.ny, 1);
      vx = r.vx;
      vy = r.vy;
      x = hit.x + hit.nx * 1.5;
      y = hit.y + hit.ny * 1.5;
      segStartX = x;
      segStartY = y;
      bounces++;
    }
  }

  segments.push({ x1: segStartX, y1: segStartY, x2: x, y2: y });
  return { segments, hits };
}
