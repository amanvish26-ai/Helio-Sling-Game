// Entry point: wires CrazyGames SDK v3, Audio, Renderer, Game, and DOM UI

import { audio } from "./audio.js";
import { SKINS, getRelicById } from "./data.js";
import { Game } from "./game.js";
import { Renderer } from "./renderer.js";
import { initSDK, loadSave, persistSave, requestMidgameAd, requestRewardedAd } from "./sdk.js";

const $ = (id) => document.getElementById(id);

const els = {
  canvas: $("game-canvas"),
  hud: $("hud"),
  hudHearts: $("hud-hearts"),
  hudShards: $("hud-shards"),
  hudWave: $("hud-wave"),
  hudScore: $("hud-score"),
  hudCombo: $("hud-combo"),
  bossBar: $("boss-bar"),
  bossBarFill: $("boss-bar-fill"),

  screenTitle: $("screen-title"),
  screenDraft: $("screen-draft"),
  screenPause: $("screen-pause"),
  screenGameOver: $("screen-gameover"),
  screenSkins: $("screen-skins"),

  titleShardCount: $("title-shard-count"),
  titleBestScore: $("title-best-score"),

  draftWaveLabel: $("draft-wave-label"),
  relicGrid: $("relic-grid"),
  btnRerollAd: $("btn-reroll-ad"),

  pauseRelics: $("pause-relics"),
  btnResume: $("btn-resume"),
  btnPauseRestart: $("btn-pause-restart"),
  btnPauseHome: $("btn-pause-home"),

  goScore: $("go-score"),
  goNewBest: $("go-new-best"),
  goBest: $("go-best"),
  goWave: $("go-wave"),
  goCombo: $("go-combo"),
  goShards: $("go-shards"),
  btnReviveAd: $("btn-revive-ad"),
  btnRetry: $("btn-retry"),
  btnGoSkins: $("btn-go-skins"),
  btnGoHome: $("btn-go-home"),

  skinsGrid: $("skins-grid"),
  skinsTotalShards: $("skins-total-shards"),
  btnCloseSkins: $("btn-close-skins"),

  btnPlay: $("btn-play"),
  btnOpenSkins: $("btn-open-skins"),
  btnPause: $("btn-pause"),
  btnMute: $("btn-mute"),
  btnTitleMute: $("btn-title-mute"),

  toast: $("toast"),
};

const HEART_SVG = `<svg viewBox="0 0 24 24" class="heart-pip"><path d="M12 20.5s-8-4.9-8-10.8a4.4 4.4 0 0 1 8-2.6 4.4 4.4 0 0 1 8 2.6c0 5.9-8 10.8-8 10.8z" fill="#DF6948" stroke="#2A2438" stroke-width="1.8"/></svg>`;

let toastTimer = null;
function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 2400);
}

let lastHeartsKey = "";
let lastCombo = 1;
let saveData = loadSave();
let game = null;
let returnFromSkins = "title";

function syncMuteIcons() {
  const muted = audio.userMuted;
  for (const btn of [els.btnMute, els.btnTitleMute]) {
    const on = btn.querySelector(".icon-sound-on");
    const off = btn.querySelector(".icon-sound-off");
    if (on) on.classList.toggle("hidden", muted);
    if (off) off.classList.toggle("hidden", !muted);
  }
}

function syncMetaUI() {
  els.titleShardCount.textContent = String(saveData.shards);
  els.titleBestScore.textContent = saveData.bestScore.toLocaleString();
  els.skinsTotalShards.textContent = String(saveData.shards);
}

function renderPauseRelics() {
  els.pauseRelics.innerHTML = "";
  for (const id of game.relicOrder) {
    const r = getRelicById(id);
    if (!r) continue;
    const count = game.relicCounts[id] || 0;
    const chip = document.createElement("span");
    chip.className = "mini-relic-chip";
    chip.textContent = count > 1 ? `${r.name} ×${count}` : r.name;
    els.pauseRelics.appendChild(chip);
  }
}

function renderSkinsModal() {
  els.skinsTotalShards.textContent = String(saveData.shards);
  els.skinsGrid.innerHTML = "";
  for (const skin of SKINS) {
    const unlocked = saveData.unlockedSkins.includes(skin.id);
    const equipped = saveData.equippedSkin === skin.id;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `skin-card ${equipped ? "equipped" : ""} ${unlocked ? "" : "locked"}`;
    btn.innerHTML = `
      <div class="skin-orb-preview" style="background: ${skin.preview};"></div>
      <div class="skin-name">${skin.name}</div>
      <div class="skin-status">${equipped ? "EQUIPPED" : unlocked ? "EQUIP" : `◆ ${skin.cost}`}</div>
    `;
    btn.addEventListener("click", () => {
      audio.unlock();
      if (unlocked) {
        saveData.equippedSkin = skin.id;
        persistSave(saveData);
        audio.uiClick();
        renderSkinsModal();
        showToast(`${skin.name} equipped!`);
      } else if (saveData.shards >= skin.cost) {
        saveData.shards -= skin.cost;
        saveData.unlockedSkins.push(skin.id);
        saveData.equippedSkin = skin.id;
        persistSave(saveData);
        syncMetaUI();
        audio.skinUnlock();
        renderSkinsModal();
        showToast(`Unlocked ${skin.name}!`);
      } else {
        const need = skin.cost - saveData.shards;
        showToast(`Need ${need} more Sun Shards`);
      }
    });
    els.skinsGrid.appendChild(btn);
  }
}

function openSkins(fromMode) {
  audio.unlock();
  audio.uiClick();
  returnFromSkins = fromMode;
  renderSkinsModal();
  els.screenSkins.classList.remove("hidden");
}

function closeSkins() {
  audio.uiClick();
  els.screenSkins.classList.add("hidden");
  syncMetaUI();
  if (returnFromSkins === "title") {
    els.screenTitle.classList.remove("hidden");
  }
}

function setModeUI(mode) {
  els.screenTitle.classList.toggle("hidden", mode !== "title");
  els.screenDraft.classList.toggle("hidden", mode !== "draft");
  els.screenPause.classList.toggle("hidden", mode !== "paused");
  els.screenGameOver.classList.toggle("hidden", mode !== "gameover");
  els.hud.classList.toggle("hidden", mode === "title");
  els.hud.setAttribute("aria-hidden", mode === "title" ? "true" : "false");

  if (mode !== "playing") {
    els.bossBar.classList.add("hidden");
  }
  if (mode === "paused") {
    renderPauseRelics();
  }
  if (mode === "title") {
    syncMetaUI();
  }
}

function updateHUD(h) {
  const hKey = `${h.hp}/${h.maxHp}`;
  if (hKey !== lastHeartsKey) {
    lastHeartsKey = hKey;
    els.hudHearts.innerHTML = "";
    for (let i = 0; i < h.maxHp; i++) {
      const wrap = document.createElement("span");
      wrap.innerHTML = HEART_SVG;
      const svg = wrap.firstElementChild;
      if (i >= h.hp) svg.classList.add("lost");
      els.hudHearts.appendChild(svg);
    }
  }
  els.hudShards.textContent = String(h.shards);
  els.hudWave.textContent = String(h.wave);
  els.hudScore.textContent = h.score.toLocaleString();

  if (h.combo >= 2) {
    els.hudCombo.textContent = `×${h.combo}`;
    els.hudCombo.classList.remove("hidden");
    if (h.combo !== lastCombo) {
      els.hudCombo.style.animation = "none";
      void els.hudCombo.offsetWidth;
      els.hudCombo.style.animation = "";
    }
  } else {
    els.hudCombo.classList.add("hidden");
  }
  lastCombo = h.combo;

  if (h.bossMaxHp > 0) {
    els.bossBar.classList.remove("hidden");
    const pct = Math.max(0, Math.min(100, (h.bossHp / h.bossMaxHp) * 100));
    els.bossBarFill.style.width = `${pct}%`;
  } else {
    els.bossBar.classList.add("hidden");
  }
}

function renderDraft(choices, ownedCounts, canReroll) {
  els.draftWaveLabel.textContent = `WAVE ${game.wave} CLEARED`;
  els.relicGrid.innerHTML = "";
  for (const r of choices) {
    const owned = ownedCounts[r.id] || 0;
    const card = document.createElement("button");
    card.type = "button";
    card.className = "relic-item";
    card.dataset.rarity = r.rarity;
    card.innerHTML = `
      <div class="relic-icon">${r.icon}</div>
      <div class="relic-text">
        <div class="relic-name">${r.name}</div>
        <div class="relic-desc">${r.desc}</div>
      </div>
      ${owned > 0 ? `<span class="relic-stack">LV ${owned + 1}</span>` : r.rarity === "rare" ? `<span class="relic-stack">RARE</span>` : ""}
    `;
    card.addEventListener("click", () => {
      audio.unlock();
      game.pickRelic(r.id);
    });
    els.relicGrid.appendChild(card);
  }
  els.btnRerollAd.classList.toggle("hidden", !canReroll);
}

function renderGameOver(stats) {
  els.goScore.textContent = stats.score.toLocaleString();
  els.goBest.textContent = stats.bestScore.toLocaleString();
  els.goWave.textContent = String(stats.wave);
  els.goCombo.textContent = `×${stats.maxCombo}`;
  els.goShards.textContent = `+${stats.shardsEarned}`;
  els.goNewBest.classList.toggle("hidden", !stats.isNewBest);
  els.btnReviveAd.classList.toggle("hidden", !stats.canRevive);
  syncMetaUI();
}

function toggleMute() {
  audio.unlock();
  saveData.muted = !saveData.muted;
  audio.setMuted(saveData.muted);
  persistSave(saveData);
  syncMuteIcons();
  if (!saveData.muted) audio.uiClick();
}

function handleRestartWithAd() {
  requestMidgameAd({
    onPause: () => game.setAdPaused(true),
    onResume: () => game.setAdPaused(false),
    onDone: () => game.startNewRun(),
  });
}

async function boot() {
  // Init CrazyGames SDK v3 first (non-blocking timeout inside wrapper)
  await initSDK();

  // Re-load save in case CrazyGames SDK data module provided cloud save
  saveData = loadSave();
  audio.setMuted(saveData.muted);
  syncMuteIcons();
  syncMetaUI();

  const renderer = new Renderer(els.canvas);
  renderer.resize();

  game = new Game(
    renderer,
    {
      onModeChange: setModeUI,
      onHUDUpdate: updateHUD,
      onDraftChoices: renderDraft,
      onGameOver: renderGameOver,
      onSaveChange: () => {
        persistSave(saveData);
        syncMetaUI();
      },
    },
    saveData
  );

  // Canvas pointer events (unified mouse + touch + pen)
  els.canvas.addEventListener("pointerdown", (e) => {
    els.canvas.setPointerCapture?.(e.pointerId);
    game.onPointerDown(e.pointerId, e.clientX, e.clientY);
  });
  els.canvas.addEventListener("pointermove", (e) => {
    game.onPointerMove(e.pointerId, e.clientX, e.clientY);
  });
  els.canvas.addEventListener("pointerup", (e) => {
    game.onPointerUp(e.pointerId);
  });
  els.canvas.addEventListener("pointercancel", () => {
    game.onPointerCancel();
  });

  // Buttons
  els.btnPlay.addEventListener("click", () => game.startNewRun());
  els.btnOpenSkins.addEventListener("click", () => openSkins("title"));
  els.btnGoSkins.addEventListener("click", () => openSkins("gameover"));
  els.btnCloseSkins.addEventListener("click", closeSkins);

  els.btnPause.addEventListener("click", () => game.togglePause());
  els.btnResume.addEventListener("click", () => game.togglePause());
  els.btnPauseRestart.addEventListener("click", handleRestartWithAd);
  els.btnPauseHome.addEventListener("click", () => game.goHome());

  els.btnRetry.addEventListener("click", handleRestartWithAd);
  els.btnGoHome.addEventListener("click", () => game.goHome());

  els.btnMute.addEventListener("click", toggleMute);
  els.btnTitleMute.addEventListener("click", toggleMute);

  els.btnRerollAd.addEventListener("click", () => {
    audio.unlock();
    requestRewardedAd({
      onPause: () => game.setAdPaused(true),
      onResume: () => game.setAdPaused(false),
      onReward: () => {
        game.rerollDraft();
        showToast("Relics rerolled!");
      },
      onUnavailable: () => {
        showToast("Ad unavailable right now");
      },
    });
  });

  els.btnReviveAd.addEventListener("click", () => {
    audio.unlock();
    requestRewardedAd({
      onPause: () => game.setAdPaused(true),
      onResume: () => game.setAdPaused(false),
      onReward: () => {
        game.revivePlayer();
        showToast("Revived with 2 Hearts!");
      },
      onUnavailable: () => {
        showToast("Ad unavailable right now");
      },
    });
  });

  // Keyboard support + prevent scrolling on Arrow/Space keys (CrazyGames requirement)
  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    game.keys.add(e.code);
    if (e.code === "KeyP" || e.code === "Escape") {
      if (!els.screenSkins.classList.contains("hidden")) {
        closeSkins();
      } else {
        game.togglePause();
      }
    } else if (e.code === "KeyM") {
      toggleMute();
    } else if (e.code === "Space" && !e.repeat) {
      if (game.mode === "playing") game.quickBurstKey();
    }
  });
  window.addEventListener("keyup", (e) => {
    game.keys.delete(e.code);
  });

  // Resize & DPR scaling
  let resizeRaf = null;
  window.addEventListener("resize", () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => renderer.resize());
  });

  // Auto-pause cleanly when tab hidden
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && game.mode === "playing") {
      game.togglePause();
    }
  });

  setModeUI("title");
  game.startLoop();
}

boot();
