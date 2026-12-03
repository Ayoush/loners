import type { AudioKit } from './contract.ts';
import { placeById, type PlaceId } from './shared/world.ts';

// Mostly WebAudio synthesis; one-shots in SAMPLES are recorded mp3s from
// public/sfx, fetched lazily on first use with the synth as fallback.
// Ambiences are generative (no obvious loop); every node/timer a builder
// creates is tracked and torn down.
type Ambience = 'space' | PlaceId | 'none';
type Sfx =
  | 'click' | 'whoosh' | 'stamp' | 'join' | 'chat' | 'step' | 'win' | 'lose' | 'count'
  | 'tag' | 'freeze' | 'free' | 'throw' | 'smash' | 'hit' | 'place' | 'pittu' | 'start' | 'over'
  | 'fx' | 'edge';

const MUTE_KEY = 'loners:muted';
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]!;

function storedMuted(): boolean {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}

class Ctx {
  ctx: AudioContext;
  master: GainNode;
  amb: GainNode;
  sfx: GainNode;
  noise: AudioBuffer;
  constructor() {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = storedMuted() ? 0 : 1;
    this.master.connect(this.ctx.destination);
    // Ambiences stay musical and quiet (~-18 dB).
    this.amb = this.ctx.createGain();
    this.amb.gain.value = 0.126;
    this.amb.connect(this.master);
    this.sfx = this.ctx.createGain();
    this.sfx.gain.value = 0.5;
    this.sfx.connect(this.master);
    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
}

// A per-ambience disposable scope.
class Scope {
  nodes: AudioNode[] = [];
  timers: number[] = [];
  live = true;
  constructor(private c: Ctx) {}
  // Repeating generative scheduler with a random period.
  every(minMs: number, maxMs: number, fn: () => void): void {
    if (!this.live) return;
    const id = window.setTimeout(() => {
      if (!this.live) return;
      fn();
      this.every(minMs, maxMs, fn);
    }, rand(minMs, maxMs));
    this.timers.push(id);
  }
  keep(n: AudioNode): AudioNode { this.nodes.push(n); return n; }
  stop(): void {
    this.live = false;
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    for (const n of this.nodes) {
      try { (n as OscillatorNode).stop?.(); } catch { /* already stopped */ }
      try { n.disconnect(); } catch { /* already gone */ }
    }
    this.nodes = [];
  }
  get ctx(): AudioContext { return this.c.ctx; }
  get amb(): GainNode { return this.c.amb; }
  get noise(): AudioBuffer { return this.c.noise; }
}

function drone(s: Scope, freqs: number[], cutoff: number, level: number): void {
  const c = s.ctx;
  const filt = c.createBiquadFilter();
  filt.type = 'lowpass'; filt.frequency.value = cutoff; filt.Q.value = 0.6;
  const g = c.createGain(); g.gain.value = level;
  filt.connect(g); g.connect(s.amb);
  s.keep(filt); s.keep(g);
  freqs.forEach((f) => {
    const o = c.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = rand(-6, 6);
    const og = c.createGain(); og.gain.value = 1 / freqs.length;
    // Each string breathes on its own slow cycle, like re-plucked sympathetic strings.
    const lfo = c.createOscillator();
    lfo.frequency.value = rand(0.05, 0.12);
    const depth = c.createGain(); depth.gain.value = 0.35 / freqs.length;
    lfo.connect(depth); depth.connect(og.gain);
    o.connect(og); og.connect(filt);
    o.start(); lfo.start();
    s.keep(o); s.keep(lfo);
  });
}

// Short plucked note with a wooden exponential decay.
function pluck(s: Scope, freq: number, when: number, dur: number, level: number, bright: number): void {
  const c = s.ctx;
  const o = c.createOscillator();
  o.type = 'triangle'; o.frequency.value = freq;
  const f = c.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = bright;
  const g = c.createGain();
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(level, when + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0004, when + dur);
  o.connect(f); f.connect(g); g.connect(s.amb);
  o.start(when); o.stop(when + dur + 0.1);
  s.keep(o);
}

function wind(s: Scope, level: number, band: number): void {
  const c = s.ctx;
  const src = c.createBufferSource();
  src.buffer = s.noise; src.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = band; f.Q.value = 0.5;
  const g = c.createGain(); g.gain.value = level;
  const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
  const d = c.createGain(); d.gain.value = band * 0.5;
  lfo.connect(d); d.connect(f.frequency);
  const lfo2 = c.createOscillator(); lfo2.frequency.value = 0.11;
  const d2 = c.createGain(); d2.gain.value = level * 0.5;
  lfo2.connect(d2); d2.connect(g.gain);
  src.connect(f); f.connect(g); g.connect(s.amb);
  src.start(); lfo.start(); lfo2.start();
  s.keep(src); s.keep(lfo); s.keep(lfo2);
}

// Random-walk plucks on a scale; `metal` adds a struck-metal partial.
function plucks(s: Scope, scale: number[], minMs: number, maxMs: number, dur: number, level: number, bright: number, metal = false): void {
  const c = s.ctx;
  let i = Math.floor(Math.random() * scale.length);
  s.every(minMs, maxMs, () => {
    i = Math.min(scale.length - 1, Math.max(0, i + pick([-2, -1, -1, 1, 1, 2])));
    const f = scale[i]!;
    const t = c.currentTime;
    pluck(s, f, t, rand(dur * 0.7, dur * 1.4), level, bright);
    if (metal) {
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * 2.76;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * 0.22, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0004, t + dur * 0.5);
      o.connect(g); g.connect(s.amb);
      o.start(t); o.stop(t + dur);
      s.keep(o);
    } else if (Math.random() < 0.22) {
      pluck(s, f * 2, t + rand(0.05, 0.25), dur / 2, level * 0.35, bright);
    }
  });
}

// A practised hand: a short repeating motif, with skips to stay human.
function motif(s: Scope, notes: number[], minMs: number, maxMs: number, dur: number, level: number, bright: number, skip = 0.12): void {
  let step = Math.floor(Math.random() * notes.length);
  s.every(minMs, maxMs, () => {
    step = (step + 1) % notes.length;
    if (Math.random() < skip) return;
    pluck(s, notes[step]! * (Math.random() < 0.1 ? 2 : 1), s.ctx.currentTime, dur, level, bright);
  });
}

// Songbirds: quick up-down sine glissandi.
function birds(s: Scope, minMs = 2500, maxMs = 7000): void {
  const c = s.ctx;
  s.every(minMs, maxMs, () => {
    const t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sine';
    const f0 = rand(2400, 4200);
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * rand(0.7, 1.3), t + 0.12);
    o.frequency.exponentialRampToValueAtTime(f0, t + 0.22);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0004, t + 0.3);
    o.connect(g); g.connect(s.amb);
    o.start(t); o.stop(t + 0.4);
    s.keep(o);
  });
}

// Crickets: a thin shimmer that winks on and off.
function crickets(s: Scope, freq = 4300): void {
  const c = s.ctx;
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
  const g = c.createGain(); g.gain.value = 0;
  const am = c.createOscillator(); am.frequency.value = 28;
  const d = c.createGain(); d.gain.value = 0.007;
  am.connect(d); d.connect(g.gain);
  o.connect(g); g.connect(s.amb);
  o.start(); am.start();
  s.keep(o); s.keep(am);
  s.every(4000, 9000, () => {
    const t = c.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.007, t);
    g.gain.setValueAtTime(0, t + rand(0.8, 2.2));
  });
}

// Frogs: low croaks pulsed at a wobble rate.
function frogs(s: Scope, lo = 140, hi = 260): void {
  const c = s.ctx;
  s.every(1800, 5000, () => {
    const t = c.currentTime;
    const o = c.createOscillator(); o.type = 'square'; o.frequency.value = rand(lo, hi);
    const g = c.createGain(); g.gain.value = 0;
    const am = c.createOscillator(); am.frequency.value = rand(18, 30);
    const d = c.createGain(); d.gain.value = 0.018;
    am.connect(d); d.connect(g.gain);
    g.gain.setValueAtTime(0.018, t);
    g.gain.setValueAtTime(0, t + rand(0.2, 0.45));
    o.connect(g); g.connect(s.amb);
    o.start(t); am.start(t); o.stop(t + 0.6); am.stop(t + 0.6);
    s.keep(o); s.keep(am);
  });
}

// Moving water: looped noise through a filter with a slow swell.
function wash(s: Scope, type: 'low' | 'high', freq: number, level: number, rate = 0.09): void {
  const c = s.ctx;
  const src = c.createBufferSource(); src.buffer = s.noise; src.loop = true;
  const f = c.createBiquadFilter();
  f.type = type === 'low' ? 'lowpass' : 'highpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = level;
  const lfo = c.createOscillator(); lfo.frequency.value = rate;
  const d = c.createGain(); d.gain.value = level * 0.6;
  lfo.connect(d); d.connect(g.gain);
  src.connect(f); f.connect(g); g.connect(s.amb);
  src.start(); lfo.start();
  s.keep(src); s.keep(lfo);
}

// Droplets on broad leaves or wet stone.
function drips(s: Scope, minMs: number, maxMs: number): void {
  const c = s.ctx;
  s.every(minMs, maxMs, () => {
    pluck(s, rand(1800, 5200), c.currentTime, rand(0.05, 0.16), 0.045, 6000);
  });
}

// Breath flute: short phrases with vibrato.
function flute(s: Scope, scale: number[], minMs: number, maxMs: number, level = 0.06): void {
  const c = s.ctx;
  s.every(minMs, maxMs, () => {
    let t = c.currentTime + 0.1;
    for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) {
      const dur = rand(0.4, 0.9);
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = pick(scale);
      const vib = c.createOscillator(); vib.frequency.value = 5;
      const vd = c.createGain(); vd.gain.value = 4;
      vib.connect(vd); vd.connect(o.frequency);
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + 0.12);
      g.gain.setValueAtTime(level, t + Math.max(0.13, dur - 0.15));
      g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(g); g.connect(s.amb);
      o.start(t); vib.start(t); o.stop(t + dur + 0.1); vib.stop(t + dur + 0.1);
      s.keep(o); s.keep(vib);
      t += dur + rand(0.1, 0.5);
    }
  });
}

// Two-note calls: same pitch twice reads as a dove, a falling third as a cuckoo.
function calls(s: Scope, a: number, b: number, minMs: number, maxMs: number, level = 0.045): void {
  const c = s.ctx;
  s.every(minMs, maxMs, () => {
    for (let k = 0; k < 2; k++) {
      const t = c.currentTime + k * 0.35;
      const pair: Array<[number, number]> = [[a, 0], [b, 0.18]];
      for (const [f, dt] of pair) {
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const g = c.createGain();
        g.gain.setValueAtTime(0, t + dt);
        g.gain.linearRampToValueAtTime(level, t + dt + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0004, t + dt + 0.28);
        o.connect(g); g.connect(s.amb);
        o.start(t + dt); o.stop(t + dt + 0.35);
        s.keep(o);
      }
    }
  });
}

// Talking drum: membrane tones bending up or down in a warm cycle.
function talking(s: Scope, base: number): void {
  const c = s.ctx;
  const steps = [0, 3, 5, 7, 5, 3, 2, 0];
  let i = 0;
  s.every(380, 760, () => {
    const f = base * Math.pow(2, steps[i++ % steps.length]! / 12);
    const t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f * 0.8, t);
    o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.25 : 0.9), t + 0.18);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.15, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0004, t + 0.3);
    o.connect(g); g.connect(s.amb);
    o.start(t); o.stop(t + 0.4);
    s.keep(o);
  });
}

// Shaker: a soft ticked pulse with the accent off the beat.
function shaker(s: Scope): void {
  const c = s.ctx;
  let n = 0;
  s.every(240, 300, () => {
    const t = c.currentTime;
    const src = c.createBufferSource(); src.buffer = s.noise;
    src.playbackRate.value = rand(1.4, 1.7);
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6500;
    const g = c.createGain();
    g.gain.setValueAtTime(n++ % 8 === 4 ? 0.05 : 0.026, t);
    g.gain.exponentialRampToValueAtTime(0.0004, t + 0.05);
    src.connect(f); f.connect(g); g.connect(s.amb);
    src.start(t); src.stop(t + 0.08);
  });
}

// New countries stand in on the redrock wind until the audio worker composes them.
const HOME: Record<string, PlaceId> = { IN: 'thar', CN: 'guilin', US: 'redrock', BR: 'rio', GB: 'redrock', FR: 'redrock', AU: 'redrock', IL: 'redrock', EG: 'redrock', AE: 'redrock', RU: 'karelia' };

const builders: Partial<Record<Exclude<Ambience, 'none'>, (s: Scope) => void>> & { space(s: Scope): void } = {
  space(s) {
    // Soft airy pad: stacked sines through a low ceiling, slow shimmer above.
    const c = s.ctx;
    const g = c.createGain(); g.gain.value = 0.5;
    const f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 700;
    g.connect(f); f.connect(s.amb);
    s.keep(g); s.keep(f);
    for (const fr of [110, 164.81, 220, 277.18]) {
      const o = c.createOscillator();
      o.type = 'sine'; o.frequency.value = fr; o.detune.value = rand(-8, 8);
      const og = c.createGain(); og.gain.value = 0.22;
      const lfo = c.createOscillator(); lfo.frequency.value = rand(0.04, 0.09);
      const d = c.createGain(); d.gain.value = 0.1;
      lfo.connect(d); d.connect(og.gain);
      o.connect(og); og.connect(g);
      o.start(); lfo.start();
      s.keep(o); s.keep(lfo);
    }
    s.every(7000, 13000, () => {
      pluck(s, pick([440, 523.25, 587.33, 659.25, 880]), c.currentTime, 4, 0.05, 1200);
    });
  },
  thar(s) {
    // Tanpura-like drone on D with slow plucked answers, desert wind.
    drone(s, [73.42, 110, 146.83, 220], 520, 0.5);
    wind(s, 0.16, 500);
    plucks(s, [146.83, 174.61, 196, 220, 261.63, 293.66], 5000, 11000, 3.5, 0.15, 900);
  },
  punjab(s) {
    // Drone with brighter tumbi-like plucks, birds, a water trickle.
    drone(s, [98, 146.83, 196], 700, 0.38);
    motif(s, [196, 196, 293.66, 261.63, 220, 196], 700, 1400, 0.5, 0.13, 2400);
    birds(s);
    wash(s, 'high', 5000, 0.018);
    drips(s, 900, 2600);
  },
  meghalaya(s) {
    // Monsoon rain, droplets, frogs and crickets, soft bamboo-flute phrases.
    wash(s, 'high', 2800, 0.055, 0.07);
    wash(s, 'low', 400, 0.09, 0.11);
    drips(s, 300, 1200);
    frogs(s);
    crickets(s);
    flute(s, [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33], 9000, 18000);
  },
  guilin(s) {
    // Guqin-like low pentatonic plucks drifting over the river wash.
    wash(s, 'low', 600, 0.07);
    drips(s, 1500, 4200);
    plucks(s, [293.66, 329.63, 369.99, 440, 493.88, 587.33], 3800, 9000, 4, 0.12, 800);
  },
  redrock(s) {
    // Desert wind under a reedy harmonica-like pad, crickets after dusk.
    wind(s, 0.15, 420);
    drone(s, [110, 138.59, 164.81, 220], 950, 0.32);
    crickets(s, 3800);
    plucks(s, [220, 246.94, 293.66, 329.63, 370], 9000, 18000, 3, 0.045, 1000);
  },
  rio(s) {
    // Surf, soft nylon bossa figures, a ticking shaker.
    wash(s, 'low', 700, 0.11, 0.06);
    motif(s, [196, 220, 261.63, 293.66, 329.63, 293.66, 261.63, 246.94], 420, 900, 1.4, 0.09, 1400, 0.18);
    shaker(s);
    birds(s, 6000, 14000);
  },
  karelia(s) {
    // Bright kantele figures over still lake water, a far cuckoo.
    wash(s, 'low', 450, 0.065, 0.07);
    wind(s, 0.05, 500);
    plucks(s, [293.66, 329.63, 392, 440, 523.25, 587.33], 1400, 3200, 2.8, 0.09, 3400, true);
    calls(s, 740, 587.33, 12000, 24000, 0.026);
  },
};

// One recorded layer: played with slight random pitch/volume so repeats vary.
interface SampleLayer { file: string; level: number; delay: number }
const sample = (file: string, level = 0.8, delay = 0): SampleLayer => ({ file, level, delay });

// Play-name -> recorded layers. Names without an entry stay synthesized;
// names here with no synth case (roll, hop, animals, ...) play only samples.
const SAMPLES: Record<string, SampleLayer[]> = {
  roll: [sample('dice-roll.mp3', 0.9)],
  step: [sample('token-hop.mp3', 0.55)],
  hop: [sample('token-hop.mp3', 0.7)],
  move: [sample('token-hop.mp3', 0.6)],
  capture: [sample('capture-bonk.mp3', 0.9)],
  smash: [sample('stones-crash.mp3', 0.9)],
  throw: [sample('throw-whoosh.mp3', 0.8)],
  win: [sample('win-pop.mp3', 0.9), sample('crowd-cheer.mp3', 0.5, 0.25)],
  cheer: [sample('crowd-cheer.mp3', 0.7)],
  lose: [sample('crowd-aww.mp3', 0.7)],
  start: [sample('whistle.mp3', 0.8)],
  freeze: [sample('freeze-ice.mp3', 0.8)],
  stamp: [sample('stamp-thump.mp3', 0.9)],
  elephant: [sample('elephant.mp3', 0.8)],
  peacock: [sample('peacock.mp3', 0.8)],
  tiger: [sample('tiger.mp3', 0.8)],
  camel: [sample('camel.mp3', 0.8)],
  kookaburra: [sample('kookaburra.mp3', 0.8)],
  seagulls: [sample('seagulls-waves.mp3', 0.7)],
  train: [sample('steam-train.mp3', 0.7)],
  fireworks: [sample('fireworks.mp3', 0.7)],
  market: [sample('market-crowd.mp3', 0.6)],
  drums: [sample('drums.mp3', 0.8)],
};

const sfxUrl = (file: string): string => `${import.meta.env.BASE_URL}sfx/${file}`;

class Kit implements AudioKit {
  private c: Ctx | null = null;
  private scope: Scope | null = null;
  private kind: Ambience = 'none';
  private stepN = 0;
  private countN = 0;
  private m = storedMuted();
  private bufs = new Map<string, AudioBuffer | null>(); // null = fetch failed, use synth
  private loads = new Map<string, Promise<AudioBuffer | null>>();

  get muted(): boolean { return this.m; }
  set muted(m: boolean) {
    this.m = m;
    try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch { /* ignore */ }
    if (this.c) {
      this.c.master.gain.setTargetAtTime(m ? 0 : 1, this.c.ctx.currentTime, 0.02);
      if (!m) void this.c.ctx.resume();
    }
  }

  unlock(): void {
    if (!this.c) {
      try {
        this.c = new Ctx();
      } catch { return; }
      document.addEventListener('visibilitychange', () => {
        if (!this.c) return;
        if (document.hidden) void this.c.ctx.suspend();
        else if (!this.m) void this.c.ctx.resume();
      });
    }
    if (this.c.ctx.state === 'suspended' && !document.hidden) void this.c.ctx.resume();
    // An ambience requested before the first gesture starts now.
    if (this.kind !== 'none' && !this.scope) {
      const k = this.kind;
      this.kind = 'none';
      this.ambience(k);
    }
  }

  ambience(kind: Ambience): void {
    if (kind === this.kind) return;
    this.kind = kind;
    if (!this.c) return; // starts on unlock()
    this.scope?.stop();
    this.scope = null;
    if (kind === 'none') return;
    const next = new Scope(this.c);
    try {
      (builders[kind] ?? builders[HOME[placeById(kind)?.iso ?? ''] ?? 'space'] ?? builders.space)(next); // a country shares its home sound
    } catch {
      next.stop(); // a failed ambience must never break the game
      return;
    }
    this.scope = next;
  }

  // Wider than AudioKit.play on purpose: journey scenes pass extra names
  // (roll, cheer, animals, ...) through SceneCtx.sound; unknown names are ignored.
  play(name: string): void {
    if (!this.c || this.m || this.c.ctx.state !== 'running') return;
    try {
      const layers = SAMPLES[name];
      if (layers) void this.playSampled(name, layers, null).catch(() => { /* never throw */ });
      else this.oneShot(name as Sfx);
    } catch { /* sfx must never throw */ }
  }

  // Distance-attenuated play for journey scenes: full volume up close,
  // halving every ~10 m, silent past ~60 m. Never throws.
  playAt(name: string, distance: number): void {
    if (!this.c || this.m || this.c.ctx.state !== 'running') return;
    try {
      const d = Number(distance);
      const vol = !(d > 0) ? 1 : 1 / (1 + d / 10);
      if (vol <= 0.02) return;
      const out = vol >= 0.999 ? null : this.scaled(vol);
      const layers = SAMPLES[name];
      if (layers) void this.playSampled(name, layers, out).catch(() => { /* never throw */ });
      else this.oneShot(name as Sfx, out ?? undefined);
    } catch { /* sfx must never throw */ }
  }

  // A temporary bus at a fraction of full volume; disconnects itself.
  private scaled(vol: number): GainNode {
    const c = this.c!;
    const g = c.ctx.createGain();
    g.gain.value = vol;
    g.connect(c.sfx);
    window.setTimeout(() => { try { g.disconnect(); } catch { /* gone */ } }, 4000);
    return g;
  }

  private ensureSample(file: string): Promise<AudioBuffer | null> {
    const hit = this.bufs.get(file);
    if (hit !== undefined) return Promise.resolve(hit);
    const pend = this.loads.get(file);
    if (pend) return pend;
    const c = this.c;
    const p = (async (): Promise<AudioBuffer | null> => {
      try {
        if (!c) return null;
        const res = await fetch(sfxUrl(file));
        if (!res.ok) return null;
        const buf = await c.ctx.decodeAudioData(await res.arrayBuffer());
        this.bufs.set(file, buf);
        return buf;
      } catch {
        this.bufs.set(file, null);
        return null;
      } finally {
        this.loads.delete(file);
      }
    })();
    this.loads.set(file, p);
    return p;
  }

  private async playSampled(name: string, layers: readonly SampleLayer[], out: GainNode | null): Promise<void> {
    const c = this.c;
    if (!c) return;
    const bufs = await Promise.all(layers.map((l) => this.ensureSample(l.file)));
    if (this.m || this.c !== c) return;
    try {
      const dest = out ?? c.sfx;
      if (bufs.some((b) => !b)) { this.oneShot(name as Sfx, out ?? undefined); return; } // missing file -> synth
      const t0 = c.ctx.currentTime;
      layers.forEach((l, i) => {
        const src = c.ctx.createBufferSource();
        src.buffer = bufs[i]!;
        src.playbackRate.value = 1 + (Math.random() * 0.08 - 0.04); // +-4% pitch
        const g = c.ctx.createGain();
        g.gain.setValueAtTime(l.level * (0.9 + Math.random() * 0.2), t0 + l.delay);
        src.connect(g); g.connect(dest);
        src.start(t0 + l.delay);
      });
    } catch { /* sfx must never throw */ }
  }

  private tone(freq: number, dur: number, level: number, type: OscillatorType, slideTo?: number, delay = 0, out?: GainNode): void {
    const c = this.c!;
    const t = c.ctx.currentTime + delay;
    const o = c.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = c.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0004, t + dur);
    o.connect(g); g.connect(out ?? c.sfx);
    o.start(t); o.stop(t + dur + 0.1);
  }

  private knock(freq: number, level: number, delay = 0, out?: GainNode): void {
    // Wooden knock: pitched thump plus a filtered noise tick.
    this.tone(freq, 0.12, level, 'sine', freq * 0.5, delay, out);
    const c = this.c!;
    const t = c.ctx.currentTime + delay;
    const src = c.ctx.createBufferSource(); src.buffer = c.noise;
    src.playbackRate.value = rand(0.9, 1.1);
    const f = c.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 1.2;
    const g = c.ctx.createGain();
    g.gain.setValueAtTime(level * 0.7, t);
    g.gain.exponentialRampToValueAtTime(0.0004, t + 0.06);
    src.connect(f); f.connect(g); g.connect(out ?? c.sfx);
    src.start(t); src.stop(t + 0.1);
  }

  private oneShot(name: Sfx, out?: GainNode): void {
    const c = this.c!;
    const t = c.ctx.currentTime;
    switch (name) {
      case 'click': this.tone(660, 0.06, 0.25, 'triangle', undefined, 0, out); break;
      case 'whoosh': {
        const src = c.ctx.createBufferSource(); src.buffer = c.noise; src.loop = true;
        const f = c.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.5;
        f.frequency.setValueAtTime(300, t);
        f.frequency.exponentialRampToValueAtTime(2400, t + 0.35);
        const g = c.ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.3, t + 0.12);
        g.gain.exponentialRampToValueAtTime(0.0004, t + 0.45);
        src.connect(f); f.connect(g); g.connect(out ?? c.sfx);
        src.start(t); src.stop(t + 0.5);
        break;
      }
      case 'stamp':
        this.tone(90, 0.25, 0.8, 'sine', 45, 0, out);
        this.knock(160, 0.5, 0.02, out);
        break;
      case 'join': this.tone(523.25, 0.3, 0.3, 'sine', undefined, 0, out); this.tone(784, 0.4, 0.25, 'sine', undefined, 0.09, out); break;
      case 'chat': this.tone(rand(700, 900), 0.08, 0.22, 'sine', 1200, 0, out); break;
      case 'step':
        // Varies every step so walking never sounds looped.
        this.stepN++;
        this.knock(180 + (this.stepN % 5) * 22 + rand(-8, 8), 0.32, 0, out);
        break;
      case 'count': {
        // Ticks climb, so a countdown feels like it is going somewhere.
        this.countN++;
        const f = 440 * Math.pow(2, (((this.countN - 1) % 4) * 2) / 12);
        this.knock(f, 0.4, 0, out);
        this.tone(f * 2, 0.08, 0.1, 'sine', undefined, 0.02, out);
        break;
      }
      case 'win':
        // Joyful: membrane drum, a rising run of friends, ghungroo shimmer.
        this.tone(210, 0.4, 0.6, 'sine', 95, 0, out);
        this.tone(315, 0.3, 0.3, 'sine', 140, 0.02, out);
        this.knock(180, 0.5, 0.08, out);
        [523.25, 587.33, 659.25, 784, 880].forEach((f, i) => this.tone(f, 0.3, 0.24, 'triangle', undefined, 0.12 + i * 0.09, out));
        for (let i = 0; i < 6; i++) this.tone(rand(5000, 8000), 0.05, 0.06, 'sine', undefined, 0.1 + i * 0.06, out);
        this.tone(1046.5, 0.7, 0.2, 'triangle', undefined, 0.6, out);
        break;
      case 'lose': this.tone(330, 0.5, 0.3, 'sine', 196, 0, out); this.tone(220, 0.6, 0.25, 'sine', 147, 0.18, out); break;
      case 'tag': {
        // A playful pounce: the chirp jumps around so tags never sound alike.
        const f = rand(620, 780);
        this.knock(520, 0.5, 0, out);
        this.tone(f, 0.1, 0.2, 'square', f * 1.5, 0.02, out);
        this.tone(f * 1.5, 0.14, 0.16, 'square', f * 2, 0.1, out);
        break;
      }
      case 'freeze': this.tone(1567, 0.5, 0.22, 'sine', 784, 0, out); break;
      case 'free': this.tone(784, 0.25, 0.25, 'sine', 1567, 0, out); break;
      case 'throw': {
        // Arm swing: airy lift into a woody release, different every time.
        const f = rand(260, 340);
        this.knock(f, 0.32, 0, out);
        this.tone(f, 0.18, 0.2, 'sine', f * rand(2.2, 3), 0.02, out);
        this.tone(rand(900, 1300), 0.1, 0.07, 'sine', 2400, 0.05, out);
        break;
      }
      case 'smash': {
        // Timber crash: deep breaks, bright shards, dust settling.
        this.knock(120, 0.85, 0, out);
        this.knock(90, 0.7, 0.05, out);
        this.knock(rand(150, 200), 0.5, 0.1, out);
        for (let i = 0; i < 3; i++) this.tone(rand(2200, 4200), 0.12, 0.09, 'triangle', undefined, 0.03 + i * 0.05, out);
        const src = c.ctx.createBufferSource(); src.buffer = c.noise;
        src.playbackRate.value = rand(0.7, 0.9);
        const nf = c.ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 0.8;
        const ng = c.ctx.createGain();
        ng.gain.setValueAtTime(0.32, t);
        ng.gain.exponentialRampToValueAtTime(0.0004, t + 0.35);
        src.connect(nf); nf.connect(ng); ng.connect(out ?? c.sfx);
        src.start(t); src.stop(t + 0.4);
        break;
      }
      case 'hit': this.knock(350, 0.55, 0, out); this.tone(520, 0.12, 0.18, 'sine', 260, 0.02, out); break;
      case 'place': {
        // Stones seating home: woody clicks that climb a little, plus a tick of dust.
        const f = rand(250, 300);
        this.knock(f, 0.42, 0, out);
        this.knock(f * 1.26, 0.36, 0.09, out);
        this.tone(f * 2.5, 0.15, 0.09, 'triangle', undefined, 0.16, out);
        break;
      }
      case 'pittu': [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.25, 0.28, 'triangle', undefined, i * 0.09, out)); break;
      case 'start': this.knock(440, 0.4, 0, out); this.knock(440, 0.4, 0.25, out); this.knock(660, 0.5, 0.5, out); break;
      case 'over': this.tone(523.25, 0.4, 0.3, 'triangle', undefined, 0, out); this.tone(392, 0.6, 0.25, 'triangle', undefined, 0.2, out); break;
      case 'fx':
        // Engine moments: a soft neutral sparkle that fits any game.
        this.tone(1046.5, 0.2, 0.16, 'sine', undefined, 0, out);
        this.tone(1568, 0.3, 0.12, 'sine', undefined, 0.08, out);
        break;
      case 'edge':
        // A gentle shepherding tone, never an alarm.
        this.tone(660, 0.25, 0.16, 'sine', 550, 0, out);
        this.tone(550, 0.3, 0.14, 'sine', undefined, 0.22, out);
        break;
    }
  }
}

export const audio: AudioKit = new Kit();
