// Static config, palettes, skins, relics, and balanced wave generator

export const ARENA_HALF = 340; // 680x680 rounded sunlit courtyard
export const ARENA_CORNER = 62;
export const PLAYER_RADIUS = 19;

export const SKY_THEMES = [
  // Dawn Apricot
  { top: "#73B4E8", mid: "#C6DEF0", bot: "#F8DBC0", cloud: "#FFF8EE", sun: "#FFF2C2", stone: "#F7EFE1", stoneEdge: "#D9C3A3", wall: "#DE6D4D", wallDark: "#A9452B" },
  // Sunlit Sage
  { top: "#5FB0BD", mid: "#B9DFDF", bot: "#F5E4C5", cloud: "#FFFFFF", sun: "#FFF6D1", stone: "#F6F2E7", stoneEdge: "#CFD0BA", wall: "#C87A45", wallDark: "#8F5026" },
  // Golden Hour
  { top: "#5F7EC2", mid: "#D9A9B8", bot: "#FBD59E", cloud: "#FFF2E2", sun: "#FFE59E", stone: "#FAF0E1", stoneEdge: "#DABFA4", wall: "#C75A4E", wallDark: "#8F372E" },
  // Rose Opal
  { top: "#7B6EB8", mid: "#E2A6BE", bot: "#FCE0B9", cloud: "#FFF5F0", sun: "#FFF0BF", stone: "#F9EFF0", stoneEdge: "#D7BEC4", wall: "#BA5B6B", wallDark: "#843644" },
];

export const SKINS = [
  {
    id: "solaris",
    name: "Solaris",
    cost: 0,
    core: "#FFF8D4",
    mid: "#F7B733",
    rim: "#D95E3B",
    glow: "rgba(247, 183, 51, 0.55)",
    trail: "#F4B632",
    preview: "radial-gradient(circle at 35% 30%, #FFF8D4 0%, #F7B733 55%, #D95E3B 100%)",
  },
  {
    id: "azure",
    name: "Azure Tide",
    cost: 60,
    core: "#F0FDFF",
    mid: "#3EC7D6",
    rim: "#2368A2",
    glow: "rgba(62, 199, 214, 0.55)",
    trail: "#2CBEB1",
    preview: "radial-gradient(circle at 35% 30%, #F0FDFF 0%, #3EC7D6 55%, #2368A2 100%)",
  },
  {
    id: "sakura",
    name: "Sakura Dawn",
    cost: 120,
    core: "#FFF5F8",
    mid: "#F48FB1",
    rim: "#C0486E",
    glow: "rgba(244, 143, 177, 0.55)",
    trail: "#F06292",
    preview: "radial-gradient(circle at 35% 30%, #FFF5F8 0%, #F48FB1 55%, #C0486E 100%)",
  },
  {
    id: "jade",
    name: "Verdant Jade",
    cost: 200,
    core: "#F2FFF6",
    mid: "#52C78E",
    rim: "#1E7858",
    glow: "rgba(82, 199, 142, 0.55)",
    trail: "#35B87B",
    preview: "radial-gradient(circle at 35% 30%, #F2FFF6 0%, #52C78E 55%, #1E7858 100%)",
  },
  {
    id: "eclipse",
    name: "Eclipse Crown",
    cost: 320,
    core: "#3A314F",
    mid: "#1E192B",
    rim: "#F4B632",
    glow: "rgba(244, 182, 50, 0.72)",
    trail: "#F4B632",
    preview: "radial-gradient(circle at 35% 30%, #564873 0%, #1E192B 68%, #F4B632 100%)",
  },
];

export const RELICS = [
  {
    id: "twin_echo",
    name: "Twin Echo",
    desc: "Prisms fire +1 extra light beam.",
    rarity: "rare",
    maxStacks: 3,
    icon: `<svg viewBox="0 0 32 32" width="30" height="30"><polygon points="16,3 25,16 16,29 7,16" fill="#2CBEB1" stroke="#16756D" stroke-width="2"/><path d="M16 16L4 8M16 16L28 8M16 16L28 24" stroke="#FFF9EF" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  },
  {
    id: "supernova",
    name: "Supernova",
    desc: "First kill per dash blasts nearby foes.",
    rarity: "rare",
    maxStacks: 3,
    icon: `<svg viewBox="0 0 32 32" width="30" height="30"><circle cx="16" cy="16" r="10" fill="#F4B632" stroke="#B96A11" stroke-width="2"/><path d="M16 2v6M16 24v6M2 16h6M24 16h6M6 6l4 4M22 22l4 4M26 6l-4 4M10 22l-4 4" stroke="#DF6948" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  },
  {
    id: "magnet_halo",
    name: "Magnet Halo",
    desc: "Pulls Sun Shards from far away.",
    rarity: "common",
    maxStacks: 2,
    icon: `<svg viewBox="0 0 32 32" width="30" height="30"><circle cx="16" cy="16" r="11" fill="none" stroke="#2CBEB1" stroke-width="2.5" stroke-dasharray="4 3"/><polygon points="16,9 22,16 16,23 10,16" fill="#F4B632" stroke="#B96A11" stroke-width="1.8"/></svg>`,
  },
  {
    id: "solar_split",
    name: "Solar Split",
    desc: "Launching spawns homing sun-sparks.",
    rarity: "rare",
    maxStacks: 3,
    icon: `<svg viewBox="0 0 32 32" width="30" height="30"><circle cx="16" cy="18" r="6" fill="#DF6948" stroke="#9B371F" stroke-width="2"/><circle cx="8" cy="10" r="4" fill="#F4B632"/><circle cx="24" cy="10" r="4" fill="#F4B632"/><path d="M16 18L8 10M16 18L24 10" stroke="#F4B632" stroke-width="2"/></svg>`,
  },
  {
    id: "aegis_petal",
    name: "Aegis Petal",
    desc: "+1 Max Heart and full heal now.",
    rarity: "rare",
    maxStacks: 3,
    icon: `<svg viewBox="0 0 32 32" width="30" height="30"><path d="M16 27s-10-6.2-10-13.5a5.5 5.5 0 0 1 10-3.2 5.5 5.5 0 0 1 10 3.2C26 20.8 16 27 16 27z" fill="#DF6948" stroke="#942E18" stroke-width="2"/><path d="M12 12a2.5 2.5 0 0 1 3-1" stroke="#FFF9EF" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
  },
  {
    id: "prism_res",
    name: "Prism Chorus",
    desc: "Start each dash at +1 combo & beam dmg.",
    rarity: "common",
    maxStacks: 3,
    icon: `<svg viewBox="0 0 32 32" width="30" height="30"><polygon points="10,7 16,16 10,25 4,16" fill="#2CBEB1"/><polygon points="22,7 28,16 22,25 16,16" fill="#F4B632" stroke="#B96A11" stroke-width="1.4"/></svg>`,
  },
  {
    id: "kinetic_surge",
    name: "Kinetic Surge",
    desc: "+18% launch speed & impact damage.",
    rarity: "common",
    maxStacks: 3,
    icon: `<svg viewBox="0 0 32 32" width="30" height="30"><path d="M5 18l11-11 2 7h9L15 26l-1-8H5z" fill="#F4B632" stroke="#B96A11" stroke-width="2" stroke-linejoin="round"/></svg>`,
  },
  {
    id: "deflect_ward",
    name: "Deflect Ward",
    desc: "Smash enemy orbs back as golden bolts.",
    rarity: "common",
    maxStacks: 2,
    icon: `<svg viewBox="0 0 32 32" width="30" height="30"><path d="M16 4l10 4v8c0 6.5-4.3 10.7-10 12-5.7-1.3-10-5.5-10-12V8l10-4z" fill="#2CBEB1" stroke="#16756D" stroke-width="2"/><path d="M12 16l3 3 6-6" fill="none" stroke="#FFF9EF" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  },
  {
    id: "chain_mine",
    name: "Ember Sigil",
    desc: "Kills leave a delayed sun-burst mine.",
    rarity: "common",
    maxStacks: 3,
    icon: `<svg viewBox="0 0 32 32" width="30" height="30"><circle cx="16" cy="16" r="7" fill="#DF6948" stroke="#9B371F" stroke-width="2"/><circle cx="16" cy="16" r="12" fill="none" stroke="#DF6948" stroke-width="2" stroke-dasharray="3 3"/></svg>`,
  },
  {
    id: "vital_spark",
    name: "Vital Spark",
    desc: "High combos (10+) heal 1 Heart.",
    rarity: "rare",
    maxStacks: 2,
    icon: `<svg viewBox="0 0 32 32" width="30" height="30"><circle cx="16" cy="16" r="11" fill="#F4B632" stroke="#B96A11" stroke-width="2"/><path d="M16 10v12M10 16h12" stroke="#FFF9EF" stroke-width="3.2" stroke-linecap="round"/></svg>`,
  },
  {
    id: "focus_glass",
    name: "Focus Glass",
    desc: "Longer aim slow-mo & extra bounce guide.",
    rarity: "common",
    maxStacks: 2,
    icon: `<svg viewBox="0 0 32 32" width="30" height="30"><circle cx="14" cy="14" r="8" fill="#DDF8F5" stroke="#198C82" stroke-width="2.5"/><path d="M20 20l7 7" stroke="#2A2438" stroke-width="3.5" stroke-linecap="round"/></svg>`,
  },
  {
    id: "ricochet_mastery",
    name: "Ricochet Soul",
    desc: "Bounces keep more speed & boost dmg.",
    rarity: "common",
    maxStacks: 3,
    icon: `<svg viewBox="0 0 32 32" width="30" height="30"><path d="M5 24L16 8l11 16" fill="none" stroke="#2A2438" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="8" r="4" fill="#2CBEB1"/><circle cx="27" cy="24" r="3.5" fill="#DF6948"/></svg>`,
  },
];

export function getSkinById(id) {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}

export function getRelicById(id) {
  return RELICS.find((r) => r.id === id) || null;
}

export function pickRelicChoices(ownedCounts, count = 3) {
  const pool = RELICS.filter((r) => (ownedCounts[r.id] || 0) < r.maxStacks);
  const picked = [];
  const temp = [...pool];
  while (picked.length < count && temp.length > 0) {
    // mild weighting so rare relics feel exciting
    const totalW = temp.reduce((sum, r) => sum + (r.rarity === "rare" ? 0.85 : 1.15), 0);
    let roll = Math.random() * totalW;
    let idx = 0;
    for (let i = 0; i < temp.length; i++) {
      roll -= temp[i].rarity === "rare" ? 0.85 : 1.15;
      if (roll <= 0) {
        idx = i;
        break;
      }
    }
    picked.push(temp.splice(idx, 1)[0]);
  }
  return picked;
}

function makeObstacle(id, x, y, r, kind) {
  return {
    id,
    x,
    y,
    r,
    kind, // "prism" | "stone"
    pulse: 0,
    echoCooldown: 0,
    phase: Math.random() * Math.PI * 2,
  };
}

/**
 * Generates obstacles (Stone Bumpers & Crystal Prisms) and enemy spawn plan for a wave.
 * Guaranteed clear center zone around (0, 0) for safe starts and clean sightlines.
 */
export function generateWaveLayout(wave) {
  const obstacles = [];
  let nextObsId = 1;
  const add = (x, y, r, kind) => obstacles.push(makeObstacle(nextObsId++, x, y, r, kind));

  const isBoss = wave % 5 === 0;

  if (wave === 1) {
    // Welcoming triangle: 2 bright Prisms right along natural bank shots!
    add(-150, -90, 27, "prism");
    add(150, -90, 27, "prism");
    add(0, 175, 25, "prism");
  } else if (wave === 2) {
    add(-165, -135, 26, "prism");
    add(165, -135, 26, "prism");
    add(-165, 135, 26, "stone");
    add(165, 135, 26, "stone");
    add(0, -195, 24, "prism");
  } else if (wave === 3) {
    add(0, -170, 27, "prism");
    add(0, 170, 27, "prism");
    add(-195, 0, 26, "prism");
    add(195, 0, 26, "stone");
    add(-135, -145, 22, "stone");
    add(135, 145, 22, "stone");
  } else if (isBoss) {
    // Open boss courtyard with 4 corner Prisms to chain Echo damage through Colossus shield!
    add(-195, -180, 27, "prism");
    add(195, -180, 27, "prism");
    add(-195, 180, 27, "prism");
    add(195, 180, 27, "prism");
    add(0, 235, 24, "stone");
    add(0, -235, 24, "stone");
  } else {
    const pattern = wave % 4;
    if (pattern === 0) {
      // Cross Court
      add(-150, -150, 26, "prism");
      add(150, -150, 26, "stone");
      add(-150, 150, 26, "stone");
      add(150, 150, 26, "prism");
      add(0, -210, 24, "prism");
      add(0, 210, 24, "prism");
    } else if (pattern === 1) {
      // Orbit Ring
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const dist = 205;
        add(Math.cos(a) * dist, Math.sin(a) * dist, 25, i % 2 === 0 ? "prism" : "stone");
      }
    } else if (pattern === 2) {
      // Twin Gates
      add(-195, -110, 26, "prism");
      add(-195, 110, 26, "stone");
      add(195, -110, 26, "stone");
      add(195, 110, 26, "prism");
      add(0, -185, 26, "prism");
      add(0, 185, 26, "prism");
    } else {
      // Diagonal Cascade
      add(-200, -195, 26, "prism");
      add(200, -195, 26, "prism");
      add(-200, 195, 26, "prism");
      add(200, 195, 26, "prism");
      add(-115, 0, 24, "stone");
      add(115, 0, 24, "stone");
    }
  }

  // Build enemy spawn list
  const spawns = [];
  if (wave === 1) {
    spawns.push(
      { type: "wisp", delay: 0.1 },
      { type: "wisp", delay: 0.25 },
      { type: "wisp", delay: 0.4 },
      { type: "wisp", delay: 2.0 },
      { type: "wisp", delay: 2.3 }
    );
  } else if (wave === 2) {
    spawns.push(
      { type: "wisp", delay: 0.1 },
      { type: "wisp", delay: 0.25 },
      { type: "bulwark", delay: 0.5 },
      { type: "wisp", delay: 1.8 },
      { type: "wisp", delay: 2.0 },
      { type: "splitter", delay: 2.4 }
    );
  } else if (isBoss) {
    spawns.push({ type: "boss", delay: 0.25 });
    const escortCount = Math.min(5, 2 + Math.floor(wave / 5));
    for (let i = 0; i < escortCount; i++) {
      spawns.push({ type: i % 2 === 0 ? "wisp" : "orbiter", delay: 1.8 + i * 2.2 });
    }
  } else {
    const budget = 5 + wave * 2;
    let remaining = budget;
    let t = 0.15;
    while (remaining > 0) {
      const choices = ["wisp"];
      if (wave >= 2) choices.push("bulwark", "splitter");
      if (wave >= 3) choices.push("lancer", "orbiter");
      const pick = choices[Math.floor(Math.random() * choices.length)];
      const cost = pick === "wisp" ? 1 : pick === "splitter" ? 2 : 2.2;
      spawns.push({ type: pick, delay: t });
      remaining -= cost;
      t += Math.max(0.28, 1.05 - wave * 0.045) * (Math.random() < 0.4 ? 0.35 : 1.0);
    }
  }

  return {
    obstacles,
    spawns,
    isBoss,
    theme: SKY_THEMES[Math.floor((wave - 1) / 2) % SKY_THEMES.length],
  };
}
