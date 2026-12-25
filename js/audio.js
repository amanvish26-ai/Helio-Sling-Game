// Procedural Web Audio API synthesizer for warm sunlit temple chimes & tactile foley

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.userMuted = false;
    this.adMuted = false;
    this.lastStretchTime = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.isMuted() ? 0 : 0.42;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  isMuted() {
    return this.userMuted || this.adMuted;
  }

  syncGain() {
    if (!this.master || !this.ctx) return;
    const target = this.isMuted() ? 0 : 0.42;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.02);
  }

  setMuted(muted) {
    this.userMuted = Boolean(muted);
    this.syncGain();
  }

  setAdMuted(muted) {
    this.adMuted = Boolean(muted);
    this.syncGain();
  }

  playTone({ freq = 440, endFreq = null, type = "sine", gain = 0.2, duration = 0.18, attack = 0.008, delay = 0 } = {}) {
    if (!this.ctx || !this.master || this.isMuted()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + duration);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  playNoise({ gain = 0.12, duration = 0.1, freq = 1200, q = 1.2, delay = 0 } = {}) {
    if (!this.ctx || !this.master || this.isMuted()) return;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;

    const g = this.ctx.createGain();
    const t0 = this.ctx.currentTime + delay;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  slingTick(power) {
    if (!this.ctx || this.isMuted()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStretchTime < 0.09) return;
    this.lastStretchTime = now;
    this.playTone({ freq: 240 + power * 240, type: "triangle", gain: 0.05, duration: 0.045 });
  }

  launch(power = 0.8) {
    this.playTone({ freq: 180 + power * 90, endFreq: 520 + power * 180, type: "triangle", gain: 0.22, duration: 0.16 });
    this.playNoise({ gain: 0.09, duration: 0.14, freq: 900 + power * 600, q: 0.8 });
  }

  stoneBounce(speedRatio = 0.6) {
    const vol = Math.min(0.24, 0.08 + speedRatio * 0.15);
    this.playTone({ freq: 165 + speedRatio * 55, endFreq: 78, type: "triangle", gain: vol, duration: 0.11 });
    this.playNoise({ gain: vol * 0.45, duration: 0.06, freq: 620, q: 1.5 });
  }

  prismHit(combo = 1) {
    const idx = Math.min(PENTATONIC.length - 1, Math.max(0, combo - 1));
    const base = PENTATONIC[idx];
    this.playTone({ freq: base, type: "sine", gain: 0.22, duration: 0.42 });
    this.playTone({ freq: base * 1.5, type: "triangle", gain: 0.11, duration: 0.28, delay: 0.015 });
    this.playTone({ freq: base * 2, type: "sine", gain: 0.06, duration: 0.22, delay: 0.03 });
  }

  echoBeam() {
    this.playTone({ freq: 980, endFreq: 420, type: "sine", gain: 0.09, duration: 0.14 });
  }

  enemyHit(combo = 1) {
    const idx = Math.min(PENTATONIC.length - 1, Math.max(0, combo % PENTATONIC.length));
    this.playTone({ freq: 150, endFreq: 68, type: "sawtooth", gain: 0.09, duration: 0.09 });
    this.playTone({ freq: PENTATONIC[idx] * 0.5, type: "triangle", gain: 0.11, duration: 0.11 });
  }

  enemyShatter(isBoss = false) {
    if (isBoss) {
      this.playTone({ freq: 196, endFreq: 52, type: "sawtooth", gain: 0.25, duration: 0.55 });
      this.playNoise({ gain: 0.22, duration: 0.45, freq: 720, q: 0.7 });
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playTone({ freq: f, type: "triangle", gain: 0.16, duration: 0.45, delay: 0.08 * i });
      });
      return;
    }
    this.playTone({ freq: 340, endFreq: 95, type: "triangle", gain: 0.16, duration: 0.18 });
    this.playNoise({ gain: 0.14, duration: 0.14, freq: 1850, q: 1.4 });
  }

  shieldClank() {
    this.playTone({ freq: 410, endFreq: 250, type: "square", gain: 0.09, duration: 0.09 });
    this.playTone({ freq: 720, endFreq: 540, type: "triangle", gain: 0.07, duration: 0.08 });
  }

  deflect() {
    this.playTone({ freq: 520, endFreq: 1240, type: "triangle", gain: 0.18, duration: 0.18 });
  }

  pickupShard(streak = 0) {
    const idx = Math.min(PENTATONIC.length - 1, 2 + (streak % 6));
    this.playTone({ freq: PENTATONIC[idx], type: "sine", gain: 0.09, duration: 0.16 });
  }

  playerHurt() {
    this.playTone({ freq: 155, endFreq: 55, type: "sawtooth", gain: 0.22, duration: 0.26 });
    this.playNoise({ gain: 0.16, duration: 0.16, freq: 420, q: 0.9 });
  }

  heal() {
    [523.25, 659.25, 783.99].forEach((f, i) => {
      this.playTone({ freq: f, type: "sine", gain: 0.14, duration: 0.28, delay: i * 0.065 });
    });
  }

  waveClear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone({ freq: f, type: "triangle", gain: 0.15, duration: 0.34, delay: i * 0.08 });
    });
  }

  bossSpawn() {
    this.playTone({ freq: 110, endFreq: 82.4, type: "sawtooth", gain: 0.18, duration: 0.65 });
    this.playTone({ freq: 164.8, endFreq: 123.5, type: "triangle", gain: 0.14, duration: 0.55, delay: 0.12 });
  }

  relicPick() {
    this.playTone({ freq: 659.25, type: "triangle", gain: 0.15, duration: 0.2 });
    this.playTone({ freq: 987.77, type: "sine", gain: 0.16, duration: 0.32, delay: 0.06 });
  }

  gameOver() {
    [392, 349.23, 293.66, 220].forEach((f, i) => {
      this.playTone({ freq: f, type: "triangle", gain: 0.14, duration: 0.32, delay: i * 0.1 });
    });
  }

  uiClick() {
    this.playTone({ freq: 580, endFreq: 760, type: "sine", gain: 0.09, duration: 0.07 });
  }

  skinUnlock() {
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      this.playTone({ freq: f, type: "sine", gain: 0.16, duration: 0.32, delay: i * 0.06 });
    });
  }
}

export const audio = new AudioEngine();
