// CrazyGames HTML5 SDK v3 Wrapper with safe local/offline fallbacks

const SAVE_KEY = "helio_sling_save_v1";
const MIDGAME_COOLDOWN_MS = 90000; // avoid spamming ads on rapid restarts

const DEFAULT_SAVE = {
  bestScore: 0,
  bestWave: 1,
  shards: 0,
  unlockedSkins: ["solaris"],
  equippedSkin: "solaris",
  muted: false,
  tutorialDone: false,
};

let sdkReady = false;
let gameplayActive = false;
let lastMidgameAt = 0;
let adInProgress = false;

function getSDK() {
  return (typeof window !== "undefined" && window.CrazyGames && window.CrazyGames.SDK) || null;
}

export async function initSDK() {
  const sdk = getSDK();
  if (!sdk || typeof sdk.init !== "function") {
    sdkReady = false;
    return false;
  }
  try {
    await Promise.race([
      sdk.init(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("SDK init timeout")), 3000)),
    ]);
    sdkReady = true;
    return true;
  } catch {
    sdkReady = false;
    return false;
  }
}

export function isSDKReady() {
  return sdkReady;
}

export function isAdActive() {
  return adInProgress;
}

export function gameplayStart() {
  if (gameplayActive) return;
  gameplayActive = true;
  const sdk = getSDK();
  if (sdkReady && sdk?.game?.gameplayStart) {
    try {
      sdk.game.gameplayStart();
    } catch {
      // ignore portal errors
    }
  }
}

export function gameplayStop() {
  if (!gameplayActive) return;
  gameplayActive = false;
  const sdk = getSDK();
  if (sdkReady && sdk?.game?.gameplayStop) {
    try {
      sdk.game.gameplayStop();
    } catch {
      // ignore portal errors
    }
  }
}

export function happyTime() {
  const sdk = getSDK();
  if (sdkReady && sdk?.game?.happytime) {
    try {
      sdk.game.happytime();
    } catch {
      // ignore
    }
  }
}

/**
 * Request a CrazyGames midgame ad at a natural break.
 * Pauses & mutes audio inside adStarted, restores on adFinished & adError.
 */
export function requestMidgameAd({ onPause, onResume, onDone } = {}) {
  const now = Date.now();
  const sdk = getSDK();

  if (adInProgress) {
    onDone?.(false);
    return;
  }
  if (!sdkReady || !sdk?.ad?.requestAd || now - lastMidgameAt < MIDGAME_COOLDOWN_MS) {
    onDone?.(false);
    return;
  }

  let finished = false;
  const finalize = (shown) => {
    if (finished) return;
    finished = true;
    adInProgress = false;
    onResume?.();
    onDone?.(shown);
  };

  try {
    adInProgress = true;
    sdk.ad.requestAd("midgame", {
      adStarted: () => {
        onPause?.();
      },
      adFinished: () => {
        lastMidgameAt = Date.now();
        finalize(true);
      },
      adError: () => {
        finalize(false);
      },
    });
  } catch {
    finalize(false);
  }
}

/**
 * Request an opt-in CrazyGames rewarded ad.
 * Never grants reward on adError or when SDK is unavailable.
 */
export function requestRewardedAd({ onPause, onResume, onReward, onUnavailable } = {}) {
  const sdk = getSDK();

  if (adInProgress) {
    onUnavailable?.();
    return;
  }
  if (!sdkReady || !sdk?.ad?.requestAd) {
    onUnavailable?.();
    return;
  }

  let finished = false;
  let rewarded = false;

  const finalize = () => {
    if (finished) return;
    finished = true;
    adInProgress = false;
    if (rewarded) {
      onReward?.();
    } else {
      onUnavailable?.();
    }
    onResume?.();
  };

  try {
    adInProgress = true;
    sdk.ad.requestAd("rewarded", {
      adStarted: () => {
        onPause?.();
      },
      adFinished: () => {
        rewarded = true;
        finalize();
      },
      adError: () => {
        finalize();
      },
    });
  } catch {
    finalize();
  }
}

export function loadSave() {
  let raw = null;
  const sdk = getSDK();
  if (sdkReady && sdk?.data?.getItem) {
    try {
      raw = sdk.data.getItem(SAVE_KEY);
    } catch {
      raw = null;
    }
  }
  if (!raw) {
    try {
      raw = window.localStorage.getItem(SAVE_KEY);
    } catch {
      raw = null;
    }
  }
  if (!raw) return { ...DEFAULT_SAVE, unlockedSkins: [...DEFAULT_SAVE.unlockedSkins] };

  try {
    const parsed = JSON.parse(raw);
    const unlocked = Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length
      ? Array.from(new Set(["solaris", ...parsed.unlockedSkins]))
      : ["solaris"];
    return {
      bestScore: Number.isFinite(parsed.bestScore) ? Math.max(0, Math.floor(parsed.bestScore)) : 0,
      bestWave: Number.isFinite(parsed.bestWave) ? Math.max(1, Math.floor(parsed.bestWave)) : 1,
      shards: Number.isFinite(parsed.shards) ? Math.max(0, Math.floor(parsed.shards)) : 0,
      unlockedSkins: unlocked,
      equippedSkin: unlocked.includes(parsed.equippedSkin) ? parsed.equippedSkin : "solaris",
      muted: Boolean(parsed.muted),
      tutorialDone: Boolean(parsed.tutorialDone),
    };
  } catch {
    return { ...DEFAULT_SAVE, unlockedSkins: [...DEFAULT_SAVE.unlockedSkins] };
  }
}

export function persistSave(data) {
  const payload = JSON.stringify(data);
  try {
    window.localStorage.setItem(SAVE_KEY, payload);
  } catch {
    // storage quota or privacy mode
  }
  const sdk = getSDK();
  if (sdkReady && sdk?.data?.setItem) {
    try {
      sdk.data.setItem(SAVE_KEY, payload);
    } catch {
      // ignore
    }
  }
}
