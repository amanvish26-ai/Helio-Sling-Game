import assert from "node:assert/strict";
import {
  ARENA_CORNER,
  ARENA_HALF,
  RELICS,
  SKINS,
  generateWaveLayout,
  pickRelicChoices,
} from "../js/data.js";
import {
  angleDiff,
  collideCircle,
  collideRoundedRect,
  reflect,
  traceBouncePreview,
} from "../js/physics.js";
import {
  gameplayStart,
  gameplayStop,
  initSDK,
  requestMidgameAd,
  requestRewardedAd,
} from "../js/sdk.js";

// 1. Physics: rounded rectangle wall collision
assert.equal(collideRoundedRect(0, 0, 19, ARENA_HALF, ARENA_HALF, ARENA_CORNER), null);
const rightHit = collideRoundedRect(ARENA_HALF - 5, 0, 19, ARENA_HALF, ARENA_HALF, ARENA_CORNER);
assert.ok(rightHit, "Expected right wall collision");
assert.equal(rightHit.nx, -1);
assert.ok(rightHit.x <= ARENA_HALF - 19 + 0.001);

const cornerHit = collideRoundedRect(ARENA_HALF - 4, ARENA_HALF - 4, 19, ARENA_HALF, ARENA_HALF, ARENA_CORNER);
assert.ok(cornerHit, "Expected corner arc collision");
assert.ok(cornerHit.nx < 0 && cornerHit.ny < 0, "Corner normal should point inward toward origin");

// 2. Physics: reflection & angleDiff
const r = reflect(10, 0, -1, 0, 0.9);
assert.ok(Math.abs(r.vx + 9) < 0.001 && Math.abs(r.vy) < 0.001);
assert.ok(Math.abs(angleDiff(Math.PI - 0.1, -Math.PI + 0.1) - (-0.2)) < 0.001);

// 3. Physics: circle-circle collision
const cc = collideCircle(10, 0, 10, 0, 0, 10);
assert.ok(cc && Math.abs(cc.depth - 10) < 0.001 && Math.abs(cc.nx - 1) < 0.001);
assert.equal(collideCircle(30, 0, 10, 0, 0, 10), null);

// 4. Bounce preview detects Prism hit cleanly
const prismObs = [{ id: 1, x: 0, y: -140, r: 27, kind: "prism" }];
const preview = traceBouncePreview({
  startX: 0,
  startY: 0,
  dirX: 0,
  dirY: -1,
  playerR: 19,
  halfW: ARENA_HALF,
  halfH: ARENA_HALF,
  cornerR: ARENA_CORNER,
  obstacles: prismObs,
  maxDist: 600,
  maxBounces: 2,
});
assert.ok(preview.hits.length >= 1, "Preview should report at least one bounce");
assert.equal(preview.hits[0].type, "prism");
assert.equal(preview.segments.length >= 2, true);

// 5. Data integrity: waves, relics, skins
assert.ok(SKINS.length === 5);
assert.ok(RELICS.length === 12);
for (let w = 1; w <= 15; w++) {
  const layout = generateWaveLayout(w);
  assert.ok(layout.obstacles.length >= 3, `Wave ${w} should have obstacles`);
  assert.ok(layout.spawns.length >= 4, `Wave ${w} should have spawns`);
  if (w % 5 === 0) {
    assert.ok(layout.isBoss && layout.spawns.some((s) => s.type === "boss"), `Wave ${w} should spawn boss`);
  }
  for (const ob of layout.obstacles) {
    assert.ok(Math.hypot(ob.x, ob.y) >= 100, `Wave ${w} obstacle too close to player spawn`);
  }
}

const drafted = pickRelicChoices({}, 3);
assert.equal(drafted.length, 3);
assert.equal(new Set(drafted.map((d) => d.id)).size, 3, "Drafted relics must be unique");

// 6. SDK fallback safety (no window.CrazyGames in Node)
const ready = await initSDK();
assert.equal(ready, false);
gameplayStart();
gameplayStop();

let midgameDoneCalled = false;
requestMidgameAd({ onDone: () => { midgameDoneCalled = true; } });
assert.equal(midgameDoneCalled, true);

let rewardGranted = false;
let unavailableCalled = false;
requestRewardedAd({
  onReward: () => { rewardGranted = true; },
  onUnavailable: () => { unavailableCalled = true; },
});
assert.equal(rewardGranted, false, "Reward must never fire when SDK is unavailable");
assert.equal(unavailableCalled, true);

console.log("ALL_VERIFICATION_CHECKS_PASSED");
