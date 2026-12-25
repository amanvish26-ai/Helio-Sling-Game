"""
Synthesize a polished 20.0s, 120 BPM, C-major-pentatonic stereo soundtrack + synced SFX
for the HELIO SLING launch video. Outputs work/audio.wav (48 kHz, 16-bit PCM stereo).
"""
import math
import os
import random
import struct
import wave

SR = 48000
DUR = 20.0
BPM = 120.0
BEAT = 60.0 / BPM  # 0.5s per beat
N = int(SR * DUR)

buf_l = [0.0] * N
buf_r = [0.0] * N
rng = random.Random(42)

def note_hz(midi):
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))

def add_sample(t, val, pan=0.0):
    i = int(t * SR)
    if 0 <= i < N:
        gl = math.cos((pan + 1.0) * math.pi * 0.25)
        gr = math.sin((pan + 1.0) * math.pi * 0.25)
        buf_l[i] += val * gl
        buf_r[i] += val * gr

def add_tone(t0, dur, freq, end_freq=None, amp=0.18, wave_type="sine", attack=0.008, decay=6.0, pan=0.0):
    start = int(t0 * SR)
    end = min(N, int((t0 + dur) * SR))
    phase = 0.0
    gl = math.cos((pan + 1.0) * math.pi * 0.25)
    gr = math.sin((pan + 1.0) * math.pi * 0.25)
    for i in range(max(0, start), end):
        dt = (i - start) / SR
        p = dt / dur
        f = freq if end_freq is None else freq * ((end_freq / freq) ** p)
        phase += 2.0 * math.pi * f / SR
        if wave_type == "sine":
            s = math.sin(phase)
        elif wave_type == "tri":
            s = 2.0 * abs(2.0 * ((phase / (2.0 * math.pi)) % 1.0) - 1.0) - 1.0
        else:
            s = math.sin(phase) + 0.35 * math.sin(2 * phase) + 0.12 * math.sin(3 * phase)
        env = min(1.0, dt / max(0.001, attack)) * math.exp(-decay * dt)
        val = s * amp * env
        buf_l[i] += val * gl
        buf_r[i] += val * gr

def add_kick(t0, amp=0.42):
    add_tone(t0, 0.22, 138.0, 42.0, amp=amp, wave_type="sine", attack=0.002, decay=13.5, pan=0.0)
    add_tone(t0, 0.04, 240.0, 80.0, amp=amp * 0.25, wave_type="tri", attack=0.001, decay=45.0, pan=0.0)

def add_noise_burst(t0, dur, amp=0.14, hp_alpha=0.65, decay=18.0, pan=0.0):
    start = int(t0 * SR)
    end = min(N, int((t0 + dur) * SR))
    prev = 0.0
    gl = math.cos((pan + 1.0) * math.pi * 0.25)
    gr = math.sin((pan + 1.0) * math.pi * 0.25)
    for i in range(max(0, start), end):
        dt = (i - start) / SR
        x = rng.uniform(-1.0, 1.0)
        y = hp_alpha * (prev + x) * 0.5
        prev = x
        env = min(1.0, dt / 0.002) * math.exp(-decay * dt)
        val = y * amp * env
        buf_l[i] += val * gl
        buf_r[i] += val * gr

def add_clap(t0, amp=0.16):
    add_noise_burst(t0, 0.12, amp=amp, hp_alpha=0.95, decay=26.0, pan=-0.08)
    add_noise_burst(t0 + 0.009, 0.11, amp=amp * 0.7, hp_alpha=0.85, decay=28.0, pan=0.1)

def add_hat(t0, amp=0.075, pan=0.25):
    add_noise_burst(t0, 0.055, amp=amp, hp_alpha=1.1, decay=48.0, pan=pan)

def add_marimba(t0, midi, amp=0.15, dur=0.42, pan=0.0):
    f = note_hz(midi)
    add_tone(t0, dur, f, None, amp=amp, wave_type="sine", attack=0.004, decay=7.5, pan=pan)
    add_tone(t0, dur * 0.6, f * 2.0, None, amp=amp * 0.24, wave_type="tri", attack=0.003, decay=13.0, pan=pan)
    add_tone(t0, dur * 0.3, f * 3.0, None, amp=amp * 0.08, wave_type="sine", attack=0.002, decay=22.0, pan=pan)

def add_prism_chime(t0, midi, amp=0.2, pan=0.0):
    f = note_hz(midi)
    add_tone(t0, 0.65, f, None, amp=amp, wave_type="sine", attack=0.003, decay=5.2, pan=pan)
    add_tone(t0, 0.45, f * 1.5, None, amp=amp * 0.35, wave_type="tri", attack=0.004, decay=8.0, pan=-pan * 0.5)
    add_tone(t0, 0.32, f * 2.0, None, amp=amp * 0.22, wave_type="sine", attack=0.002, decay=11.0, pan=pan * 0.5)

def add_whoosh(t0, dur=0.22, amp=0.18, up=True):
    f1, f2 = (220.0, 920.0) if up else (780.0, 180.0)
    add_tone(t0, dur, f1, f2, amp=amp * 0.7, wave_type="tri", attack=0.02, decay=6.5, pan=0.0)
    add_noise_burst(t0, dur, amp=amp * 0.9, hp_alpha=0.8, decay=9.0, pan=0.0)

# --- 1. HOOK (0.0 - 2.5s, beats 0-5) ---
add_tone(0.0, 0.9, 98.0, 65.4, amp=0.22, wave_type="sine", attack=0.03, decay=2.8)
add_tone(0.4, 1.55, 196.0, 523.25, amp=0.09, wave_type="tri", attack=0.45, decay=1.2) # rising slow-mo tension
add_marimba(0.5, 67, amp=0.09, pan=-0.2)
add_marimba(1.0, 69, amp=0.11, pan=0.2)
add_marimba(1.5, 72, amp=0.13, pan=-0.15)
# Beat 4 (2.0s) SNAP LAUNCH!
add_kick(2.0, amp=0.46)
add_whoosh(1.98, dur=0.24, amp=0.22, up=True)
add_prism_chime(2.12, 79, amp=0.22, pan=0.22)  # G5 prism ping!

# --- 2. MAIN GROOVE (2.5s - 17.5s, beats 5-35) ---
# Chords in C major: C, Am, F, G (2 beats each, looping cleanly)
bass_prog = [
    48, 48, 45, 45, 41, 41, 43, 43,  # beats 5-12
    48, 48, 45, 45, 41, 41, 43, 43,  # beats 13-20
    48, 48, 45, 45, 41, 41, 43, 43,  # beats 21-28
    45, 45, 41, 41, 43, 43,          # beats 29-34 (epic lift)
]
arp_notes = [
    72, 76, 79, 84,  69, 72, 76, 81,  65, 69, 72, 77,  67, 71, 74, 79,
]

for b_idx in range(5, 34):
    t = b_idx * BEAT
    # Kick & clap grid
    add_kick(t, amp=0.38 if b_idx < 28 else 0.44)
    if b_idx % 2 == 1:
        add_clap(t, amp=0.13)
    # Offbeat hats
    add_hat(t + BEAT * 0.5, amp=0.068, pan=0.25 if b_idx % 2 == 0 else -0.25)
    add_hat(t + BEAT * 0.25, amp=0.032, pan=-0.18)

    # Warm bass
    bm = bass_prog[(b_idx - 5) % len(bass_prog)]
    add_tone(t, BEAT * 0.88, note_hz(bm), None, amp=0.19, wave_type="warm", attack=0.012, decay=3.6)

    # Joyful marimba 8th-note arpeggio
    p1 = arp_notes[((b_idx - 5) * 2) % len(arp_notes)]
    p2 = arp_notes[((b_idx - 5) * 2 + 1) % len(arp_notes)]
    add_marimba(t, p1, amp=0.115, pan=-0.28)
    add_marimba(t + BEAT * 0.5, p2, amp=0.105, pan=0.28)

# --- 3. SYNCED GAMEPLAY SFX (same C pentatonic key!) ---
# Reveal hit (2.5s)
add_prism_chime(2.5, 72, amp=0.19, pan=-0.15)
add_prism_chime(2.56, 76, amp=0.14, pan=0.15)

# Highlight 1: Prism Echo Combos (6.0 - 10.5s)
echo_hits = [
    (6.25, 76, -0.35),
    (7.00, 79,  0.35),
    (7.75, 81, -0.25),
    (8.50, 84,  0.25),
    (9.25, 86, -0.20),
    (9.75, 88,  0.20),
]
for et, em, ep in echo_hits:
    add_prism_chime(et, em, amp=0.2, pan=ep)
    add_noise_burst(et + 0.04, 0.11, amp=0.085, hp_alpha=0.9, decay=24.0, pan=-ep)

# Highlight 2: Relic Draft card pops (beats 21, 22, 23 = 10.5, 11.0, 11.5s) + select at 13.0s
add_marimba(10.5, 72, amp=0.16, pan=-0.35)
add_marimba(11.0, 76, amp=0.16, pan=0.0)
add_marimba(11.5, 79, amp=0.16, pan=0.35)
# Select Twin Echo!
add_prism_chime(13.0, 84, amp=0.22, pan=0.0)
add_prism_chime(13.08, 88, amp=0.16, pan=0.2)
add_whoosh(13.0, dur=0.22, amp=0.14, up=True)

# Highlight 3: Boss Rise (14.0s) & impacts + Skins sparkle (15.75s)
add_tone(14.0, 0.9, 110.0, 65.4, amp=0.28, wave_type="warm", attack=0.02, decay=2.4)
add_whoosh(14.0, dur=0.35, amp=0.16, up=False)
add_prism_chime(14.75, 79, amp=0.18, pan=-0.3)
add_prism_chime(15.25, 84, amp=0.2, pan=0.3)
for i, sm in enumerate([79, 81, 84, 88, 91]):
    add_marimba(15.8 + i * 0.09, sm, amp=0.09, dur=0.3, pan=-0.4 + i * 0.2)

# --- 4. OUTRO SWELL (17.0 - 20.0s) ---
add_kick(17.0, amp=0.45)
add_whoosh(16.95, dur=0.28, amp=0.16, up=True)
# Lush Cmaj9 shimmering chord
for i, cm in enumerate([60, 67, 72, 76, 79, 83, 86]):
    add_tone(17.0 + i * 0.04, 2.75, note_hz(cm), None, amp=0.085, wave_type="sine", attack=0.03, decay=1.25, pan=(i - 3) * 0.16)
add_prism_chime(17.05, 84, amp=0.19, pan=0.0)
add_prism_chime(17.55, 88, amp=0.12, pan=0.25)

# --- Simple warm stereo polish & soft clip limiter ---
peak = max(max(abs(x) for x in buf_l), max(abs(x) for x in buf_r), 1e-6)
norm = 0.88 / peak
# Master fade-out last 0.45s so ending is silky clean
fade_start = int((DUR - 0.45) * SR)

os.makedirs("brag-output/work", exist_ok=True)
out_wav = "brag-output/work/audio.wav"
with wave.open(out_wav, "w") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    frames = bytearray()
    for i in range(N):
        fade = 1.0 if i < fade_start else max(0.0, 1.0 - (i - fade_start) / (N - fade_start))
        l = math.tanh(buf_l[i] * norm * 1.15) * 0.92 * fade
        r = math.tanh(buf_r[i] * norm * 1.15) * 0.92 * fade
        frames += struct.pack("<hh", int(l * 32767), int(r * 32767))
    wf.writeframes(frames)

print(f"Wrote {out_wav} ({os.path.getsize(out_wav)} bytes, {DUR}s stereo {SR}Hz)")
