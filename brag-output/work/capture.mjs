import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const ROOT = "C:/Users/amans/.gemini/antigravity/scratch/helio-sling";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const FRAMES_DIR = path.join(ROOT, "brag-output/work/frames");
const STILLS_DIR = path.join(ROOT, "brag-output/work/stills");
const FPS = 30;
const DURATION = 20.0;
const TOTAL_FRAMES = Math.round(FPS * DURATION); // 600

const mode = process.argv.includes("--stills") ? "stills" : "full";
const targetDir = mode === "stills" ? STILLS_DIR : FRAMES_DIR;
fs.mkdirSync(targetDir, { recursive: true });

const MIME = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".mjs": "application/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".wav": "audio/wav",
};

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const f = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath);
      if (!f.startsWith(path.normalize(ROOT)) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
        res.writeHead(404);
        return res.end("404");
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve({ srv, port: srv.address().port }));
  });
}

function waitForDebugPort(proc) {
  return new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => reject(new Error("Timed out waiting for Edge DevTools port")), 15000);
    const onData = (chunk) => {
      buf += chunk.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    };
    proc.stderr.on("data", onData);
    proc.stdout.on("data", onData);
    proc.on("exit", (code) => reject(new Error(`Edge exited early (${code}): ${buf}`)));
  });
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    };
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function run() {
  const { srv, port } = await startServer();
  const userData = path.join(ROOT, "brag-output/work/edge-profile");
  fs.mkdirSync(userData, { recursive: true });

  const proc = spawn(EDGE, [
    "--headless=new",
    "--disable-gpu-sandbox",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-networking",
    "--disable-extensions",
    "--hide-scrollbars",
    "--window-size=1920,1080",
    "--remote-debugging-port=0",
    `--user-data-dir=${userData}`,
    "about:blank",
  ], { stdio: ["ignore", "pipe", "pipe"] });

  let cdp = null;
  try {
    const browserWs = await waitForDebugPort(proc);
    const baseHttp = browserWs.replace("ws://", "http://").split("/devtools/")[0];
    const targets = await (await fetch(`${baseHttp}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === "page") || targets[0];
    cdp = new CDP(pageTarget.webSocketDebuggerUrl);

    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1920,
      height: 1080,
      deviceScaleFactor: 1,
      mobile: false,
    });

    const url = `http://127.0.0.1:${port}/brag-output/work/video.html`;
    await cdp.send("Page.navigate", { url });

    // Wait for __VIDEO_READY__
    let ready = false;
    for (let i = 0; i < 80; i++) {
      const r = await cdp.send("Runtime.evaluate", { expression: "Boolean(window.__VIDEO_READY__)", returnByValue: true });
      if (r.result?.value === true) {
        ready = true;
        break;
      }
      await new Promise((r2) => setTimeout(r2, 100));
    }
    if (!ready) throw new Error("video.html did not become ready");

    if (mode === "stills") {
      const times = [
        [1.35, "s1_hook_aim.png"],
        [2.20, "s1_hook_release.png"],
        [4.00, "s2_reveal.png"],
        [7.15, "s3_prism_echo.png"],
        [9.40, "s3_combo6.png"],
        [11.80, "s4_draft_cards.png"],
        [13.15, "s4_draft_selected.png"],
        [14.90, "s5_boss_beam.png"],
        [16.20, "s5_boss_skins.png"],
        [18.60, "s6_outro.png"],
      ];
      for (const [t, name] of times) {
        await cdp.send("Runtime.evaluate", { expression: `window.setFrame(${t});` });
        await cdp.send("Runtime.evaluate", { expression: "new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))", awaitPromise: true });
        const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
        fs.writeFileSync(path.join(STILLS_DIR, name), Buffer.from(shot.data, "base64"));
        console.log(`Saved still ${name} (t=${t})`);
      }
    } else {
      const tStart = Date.now();
      for (let i = 0; i < TOTAL_FRAMES; i++) {
        const t = i / FPS;
        await cdp.send("Runtime.evaluate", { expression: `window.setFrame(${t.toFixed(6)});` });
        const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
        const fname = `f_${String(i).padStart(4, "0")}.png`;
        fs.writeFileSync(path.join(FRAMES_DIR, fname), Buffer.from(shot.data, "base64"));
        if ((i + 1) % 60 === 0 || i === TOTAL_FRAMES - 1) {
          const el = ((Date.now() - tStart) / 1000).toFixed(1);
          console.log(`Captured ${i + 1}/${TOTAL_FRAMES} frames (${el}s)`);
        }
      }
    }
  } finally {
    if (cdp) cdp.close();
    proc.kill();
    srv.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
