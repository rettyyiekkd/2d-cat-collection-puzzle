/* Sound effects: the cats' voices are four audio files, everything else is synthesized with WebAudio.
 *
 * The four voices ship *inside* the game bundle, so a single-file build keeps them:
 * replace src/assets/audio/cat-1.mp3 … cat-4.mp3 and run `npm run build`.
 * Optionally drop the same four names into an audio/ folder next to the built
 * index.html to override them without rebuilding (when that folder is served).
 */
import cat1 from "../assets/audio/cat-1.mp3?inline";
import cat2 from "../assets/audio/cat-2.mp3?inline";
import cat3 from "../assets/audio/cat-3.mp3?inline";
import cat4 from "../assets/audio/cat-4.mp3?inline";

/** Optional overrides next to index.html. */
const CAT_FILES = ["audio/cat-1.mp3", "audio/cat-2.mp3", "audio/cat-3.mp3", "audio/cat-4.mp3"];
/** The copies embedded in the bundle: available even with no audio folder at all. */
const EMBEDDED = [cat1, cat2, cat3, cat4];

/** Decodes an embedded data: URI without any network access. */
function decodeDataUri(ctx: AudioContext, uri: string): Promise<AudioBuffer | null> {
  try {
    const comma = uri.indexOf(",");
    const meta = uri.slice(0, comma);
    const data = uri.slice(comma + 1);
    let bytes: Uint8Array;
    if (meta.includes(";base64")) {
      const binary = atob(data);
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    } else {
      bytes = new TextEncoder().encode(decodeURIComponent(data));
    }
    return ctx.decodeAudioData(bytes.buffer as ArrayBuffer).catch(() => null);
  } catch {
    return Promise.resolve(null);
  }
}

async function decodeFile(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await ctx.decodeAudioData(await res.arrayBuffer());
  } catch {
    return null;
  }
}

class SoundFX {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private fx: GainNode | null = null;
  private meows: AudioBuffer[] = [];
  muted = false;

  /**
   * Gets the four cat voices ready as soon as the game may make sound.
   * The embedded copies always load (no network, works from disk and from a
   * single index.html); files dropped next to the game override them per slot.
   */
  private async loadMeows(ctx: AudioContext): Promise<void> {
    if (this.meows.length) return;
    const embedded = await Promise.all(EMBEDDED.map((uri) => decodeDataUri(ctx, uri)));
    let overrides: (AudioBuffer | null)[] = embedded.map(() => null);
    if (/^https?:$/.test(location.protocol)) {
      overrides = await Promise.all(CAT_FILES.map((file) => decodeFile(ctx, file)));
    }
    const loaded = embedded
      .map((voice, i) => overrides[i] ?? voice)
      .filter((voice): voice is AudioBuffer => voice !== null);
    if (loaded.length) this.meows = loaded;
  }

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        // Every sound except the cats' voices goes through this quieter bus.
        this.fx = this.ctx.createGain();
        this.fx.gain.value = 0.5;
        this.fx.connect(this.master);
        this.master.connect(this.ctx.destination);
        void this.loadMeows(this.ctx);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  /** Output for everything except the cats' voices. */
  private out(): GainNode | null {
    const ctx = this.ensure();
    return ctx ? this.fx ?? this.master : null;
  }

  /** For every cat, plays one random file of cat-1…cat-4, exactly as it was recorded. */
  meow(pitch = 1, volume = 0.9): void {
    const ctx = this.ensure();
    const out = this.master; // the voices stay at full level
    if (!ctx || !out) return;
    if (!this.meows.length) return this.synthMeow(pitch, volume);
    const meow = this.meows[Math.floor(Math.random() * this.meows.length)];
    const level = volume * 0.8;
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    src.buffer = meow;
    g.gain.value = level;
    src.connect(g);
    g.connect(out);
    src.start();
  }

  /** Stand-in for when none of the cat files are available: pitch glide up then down with vibrato. */
  private synthMeow(pitch: number, volume: number): void {
    const ctx = this.ensure();
    const out = this.master; // stand-in for a voice: same level as the files
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const dur = 0.34;

    const osc = ctx.createOscillator();
    osc.type = "triangle";
    const f0 = 520 * pitch;
    const f1 = 880 * pitch;
    const f2 = 430 * pitch;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + 0.11);
    osc.frequency.exponentialRampToValueAtTime(f1 * 0.94, t + 0.18);
    osc.frequency.exponentialRampToValueAtTime(f2, t + dur);

    // vibrato
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 26;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 22 * pitch;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    // breathy formant
    const osc2 = ctx.createOscillator();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(f0 * 2.02, t);
    osc2.frequency.exponentialRampToValueAtTime(f1 * 2.02, t + 0.11);
    osc2.frequency.exponentialRampToValueAtTime(f2 * 2.02, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.55 * volume, t + 0.045);
    g.gain.setValueAtTime(0.5 * volume, t + 0.16);
    g.gain.linearRampToValueAtTime(0, t + dur);

    const g2 = ctx.createGain();
    g2.gain.value = 0.12;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(900 * pitch, t);
    filter.frequency.exponentialRampToValueAtTime(1500 * pitch, t + 0.12);
    filter.frequency.exponentialRampToValueAtTime(800 * pitch, t + dur);
    filter.Q.value = 1.1;

    osc.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(g);
    g.connect(out);

    osc.start(t);
    osc2.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.02);
    osc2.stop(t + dur + 0.02);
    lfo.stop(t + dur + 0.02);
  }

  /** A soft rounded plink — the box is done, nothing explodes. */
  pop(vol = 0.5): void {
    const ctx = this.ensure();
    const out = this.out();
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(900, t);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2 * vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  private noiseBuffer(ctx: AudioContext, dur: number): AudioBuffer {
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** A gentle airy puff: short, soft and low — no boom. */
  poof(vol = 0.7): void {
    const ctx = this.ensure();
    const out = this.out();
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.24);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1700, t);
    filter.frequency.exponentialRampToValueAtTime(520, t + 0.22);
    filter.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3 * vol, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(t);
  }

  slide(): void {
    const ctx = this.ensure();
    const out = this.out();
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(330, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  blocked(volume = 1): void {
    const ctx = this.ensure();
    const out = this.out();
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.value = 130;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16 * volume, t);
    g.gain.exponentialRampToValueAtTime(0.001 * volume, t + 0.09);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  coin(): void {
    const ctx = this.ensure();
    const out = this.out();
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    [988, 1319].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = f;
      const g = ctx.createGain();
      const st = t + i * 0.07;
      g.gain.setValueAtTime(0.22, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
      osc.connect(g);
      g.connect(out);
      osc.start(st);
      osc.stop(st + 0.24);
    });
  }

  win(): void {
    const ctx = this.ensure();
    const out = this.out();
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = f;
      const g = ctx.createGain();
      const st = t + i * 0.09;
      g.gain.setValueAtTime(0.0, st);
      g.gain.linearRampToValueAtTime(0.3, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.5);
      osc.connect(g);
      g.connect(out);
      osc.start(st);
      osc.stop(st + 0.55);
    });
  }

  rocket(): void {
    const ctx = this.ensure();
    const out = this.out();
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    // whoosh up
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.65);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(3200, t + 0.5);
    bp.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(t);
    // boom
    const boom = ctx.createBufferSource();
    boom.buffer = this.noiseBuffer(ctx, 0.35);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(500, t + 0.55);
    lp.frequency.exponentialRampToValueAtTime(90, t + 0.9);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.setValueAtTime(0.6, t + 0.55);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
    boom.connect(lp);
    lp.connect(bg);
    bg.connect(out);
    boom.start(t + 0.5);
  }

  eraserZap(): void {
    const ctx = this.ensure();
    const out = this.out();
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(200, t + 0.22);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(lp);
    lp.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  balloon(): void {
    const ctx = this.ensure();
    const out = this.out();
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(400, t);
    osc.frequency.exponentialRampToValueAtTime(950, t + 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.6);
    // pop at the end
    const p = ctx.createOscillator();
    p.type = "square";
    p.frequency.setValueAtTime(700, t + 0.55);
    p.frequency.exponentialRampToValueAtTime(150, t + 0.62);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.0001, t);
    pg.gain.setValueAtTime(0.2, t + 0.55);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
    p.connect(pg);
    pg.connect(out);
    p.start(t + 0.55);
    p.stop(t + 0.66);
  }

  click(): void {
    const ctx = this.ensure();
    const out = this.out();
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  select(): void {
    const ctx = this.ensure();
    const out = this.out();
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.09);
  }
}

export const snd = new SoundFX();
