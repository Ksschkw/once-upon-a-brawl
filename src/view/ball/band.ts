// The ballroom band: music made live in WebAudio, so the Midnight Ball can turn on the bar from a waltz to disco,
// and at midnight to a wobbling drop. One original tune over A minor, F, C and G carries through all three styles.
// No samples and no files: every sound here is an oscillator or a burst of noise.
import { musicPort } from '../audio';

export type Mood = 0 | 1 | 2;                       // the waltz, disco, after midnight
export const MOODS = ['Waltz', 'Disco', 'Midnight'] as const;

const STYLE = [{ bpm: 168, beats: 3 }, { bpm: 118, beats: 4 }, { bpm: 140, beats: 4 }];
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];       // Am F C G
// The tune, per chord, as [note, beat, beats] in waltz time: each chord lasts two bars of three.
const TUNE: [number, number, number][][] = [
  [[76, 0, 2], [81, 2, 1], [79, 3, 1], [76, 4, 1], [72, 5, 1]],
  [[77, 0, 2], [81, 2, 1], [84, 3, 1], [81, 4, 1], [77, 5, 1]],
  [[79, 0, 2], [76, 2, 1], [72, 3, 1], [76, 4, 1], [79, 5, 1]],
  [[83, 0, 3], [86, 3, 1], [83, 4, 1], [79, 5, 1]],
];
const ENDING: [number, number, number][] = [[83, 0, 2], [81, 2, 1], [79, 3, 3]];
// The same tune squeezed into one bar of four, for disco and the drop.
const SQUEEZE: Record<number, number> = { 0: 0, 2: 0.75, 3: 1.5, 4: 2, 5: 2.5 };

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

class Band {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer = 0;
  private mood: Mood = 0;
  private want: Mood = 0;
  private step = 0;                                  // sixteenths into the bar
  private bar = 0;                                   // bars into this style (-1 is the bar the clock strikes)
  private next = 0;                                  // when the next sixteenth sounds, on the audio clock
  private start = 0;                                 // when this style began, for the lights
  private quiet = 0;                                 // a stand-in clock when there is no audio
  playing = false;

  /** Strikes up the waltz from the top. */
  begin() {
    this.end(0);
    const port = musicPort();
    this.mood = this.want = 0;
    this.step = 0;
    this.bar = 0;
    this.playing = true;
    this.quiet = performance.now() / 1000;
    if (!port) return;
    const { ctx, bus } = port;
    this.ctx = ctx;
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -14;
    squash.ratio.value = 4;
    squash.attack.value = 0.004;
    squash.release.value = 0.2;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0, ctx.currentTime);
    this.out.gain.linearRampToValueAtTime(0.8, ctx.currentTime + 0.6);
    this.out.connect(squash).connect(bus);
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    this.next = this.start = ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 25);
    this.schedule();
  }

  /** Fades the band out. */
  end(fade = 0.8) {
    clearInterval(this.timer);
    this.playing = false;
    const { ctx, out } = this;
    if (ctx && out) {
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setValueAtTime(out.gain.value, ctx.currentTime);
      out.gain.linearRampToValueAtTime(0, ctx.currentTime + Math.max(0.01, fade));
      setTimeout(() => out.disconnect(), fade * 1000 + 100);
    }
    this.out = null;
  }

  /** Asks for a style; the band changes on the next bar line, and only ever forward. */
  turn(mood: Mood) {
    if (mood > this.want) this.want = mood;
    if (!this.live && this.playing && mood > this.mood) {
      this.mood = mood;
      this.quiet = performance.now() / 1000;
    }
  }

  /** Where the music is, for the lights: the style, beats since it began, and how far into the current beat. */
  pulse() {
    const live = this.live, now = live ? this.ctx!.currentTime : performance.now() / 1000;
    const since = live ? now - this.start : now - this.quiet;
    const beats = Math.max(0, since) * STYLE[this.mood].bpm / 60;
    return { mood: this.mood, beats, beat: beats % 1, bar: live ? this.bar : Math.floor(beats / STYLE[this.mood].beats), striking: live && this.bar < 0 };
  }

  /** Whether the audio clock is running; with the sound blocked the lights keep their own time. */
  private get live() { return !!this.ctx && this.ctx.state === 'running' && !!this.out; }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || !this.out) return;
    while (this.next < ctx.currentTime + 0.12) {
      const style = STYLE[this.mood], per = style.beats * 4, sixteenth = 60 / style.bpm / 4;
      if (this.step === 0 && this.want !== this.mood) {          // a new style starts on the bar line
        const from = this.mood;
        this.mood = this.want;
        this.bar = this.mood === 2 ? -1 : 0;
        this.start = this.next;
        if (from === 0) this.scratch(this.next);
        continue;
      }
      this.play(this.step, this.bar, this.next);
      this.next += sixteenth;
      if (++this.step >= per) {
        this.step = 0;
        if (++this.bar === 0) this.start = this.next;             // the drop lands after the clock strikes
      }
    }
  }

  private play(step: number, bar: number, t: number) {
    const beat = 60 / STYLE[this.mood].bpm;
    if (this.mood === 0) return this.waltz(step, bar, t, beat);
    if (this.mood === 1) return this.disco(step, bar, t, beat);
    if (bar < 0) { if (step % 4 === 0) this.bell(step === 0 ? 45 : 57, t, step === 0 ? 0.5 : 0.32); return; }
    this.drop(step, bar, t, beat);
  }

  // ---------- the three styles ----------
  private waltz(step: number, bar: number, t: number, beat: number) {
    const chord = CHORDS[Math.floor(bar / 2) % 4], second = bar % 2;
    if (step === 0 && !second) this.pad(chord, t, beat * 6, 0.05);
    if (step === 0) this.tone(hz(chord[0] - 24 + (second ? 7 : 0)), t, beat * 0.9, 'triangle', 0.22, 0.005, 1200);
    if (step === 4 || step === 8) for (const n of chord) this.tone(hz(n), t, 0.16, 'triangle', 0.05, 0.003, 2400);
    if (step % 4 === 0) {
      const at = second * 3 + step / 4, ci = Math.floor(bar / 2) % 4;
      const tune = ci === 3 && Math.floor(bar / 8) % 2 ? ENDING : TUNE[ci];
      for (const [n, b, len] of tune) if (b === at) this.musicBox(hz(n), t, beat * len);
    }
  }

  private disco(step: number, bar: number, t: number, beat: number) {
    const chord = CHORDS[bar % 4];
    if (step % 4 === 0) this.kick(t, 0.5, 120);
    if (step % 4 === 2) this.hat(t, 0.22, 0.09);
    if (step === 4 || step === 12) this.clap(t, 0.3);
    if (step % 2 === 0) this.tone(hz(chord[0] - (step % 4 ? 12 : 24)), t, beat * 0.4, 'sawtooth', 0.14, 0.004, 700);
    if (step === 6 || step === 14) for (const n of chord) this.tone(hz(n + 12), t, beat * 0.3, 'sawtooth', 0.035, 0.005, 3000);
    if (bar % 8 >= 4) this.tune(bar % 4, step, t, beat, 0, 'square', 0.05);
    else if (step === 0) this.pad(chord.map((n) => n + 12), t, beat * 4, 0.03);
  }

  private drop(step: number, bar: number, t: number, beat: number) {
    const chord = CHORDS[bar % 4];
    if (step === 0 || (step === 10 && bar % 2)) this.kick(t, 0.75, 160);
    if (step === 8) this.snare(t, 0.45);
    if (step % 2 === 0) this.hat(t, step % 4 ? 0.08 : 0.12, 0.04);
    if (step === 0) this.tone(hz(chord[0] - 36), t, beat * 4, 'sine', 0.3, 0.01, 200);
    const rates = [2, 4, 3, 8];                                    // wobbles per beat, a new feel every bar
    if (step % 4 === 0) this.wobble(hz(chord[0] - 24), t, beat, rates[(bar + step / 4) % 4] / beat);
    if (bar % 8 >= 4) this.tune(bar % 4, step, t, beat, -12, 'sawtooth', 0.04);
  }

  /** The tune, squeezed into one bar of four. */
  private tune(chord: number, step: number, t: number, beat: number, shift: number, type: OscillatorType, gain: number) {
    const at = step / 4, notes = TUNE[chord];
    notes.forEach(([n, b], i) => {
      const from = SQUEEZE[b], until = i + 1 < notes.length ? SQUEEZE[notes[i + 1][1]] : 4;
      if (from === at) this.tone(hz(n + shift), t, (until - from) * beat * 0.92, type, gain, 0.01, 2600, 6);
    });
  }

  // ---------- the instruments ----------
  private env(t: number, dur: number, peak: number, attack: number) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setTargetAtTime(0, t + Math.max(attack, dur), Math.max(0.03, dur * 0.25));
    return g;
  }

  private tone(f: number, t: number, dur: number, type: OscillatorType, gain: number, attack = 0.01, cutoff = 4000, detune = 0) {
    const ctx = this.ctx!, o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = this.env(t, dur, gain, attack);
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    lp.frequency.value = cutoff;
    o.connect(lp).connect(g).connect(this.out!);
    o.start(t);
    o.stop(t + dur + 1);
  }

  private pad(notes: number[], t: number, dur: number, gain: number) {
    for (const n of notes) for (const d of [-7, 7]) this.tone(hz(n), t, dur * 0.95, 'sawtooth', gain / 2, 0.3, 1500, d);
  }

  private musicBox(f: number, t: number, dur: number) {
    this.tone(f, t, Math.min(dur, 0.25), 'sine', 0.16, 0.003);
    this.tone(f * 2, t, 0.08, 'sine', 0.05, 0.002);
    this.tone(f, t, dur * 0.95, 'triangle', 0.05, 0.08, 2000, 4);         // a violin under the bell, holding the note
  }

  private noiseHit(t: number, dur: number, gain: number, type: BiquadFilterType, freq: number, q = 1) {
    const ctx = this.ctx!, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = this.env(t, dur, gain, 0.002);
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    src.connect(f).connect(g).connect(this.out!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.5);
    return f;
  }

  private kick(t: number, gain: number, from: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = this.env(t, 0.18, gain, 0.002);
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    o.connect(g).connect(this.out!);
    o.start(t);
    o.stop(t + 0.8);
  }

  private hat(t: number, gain: number, dur: number) { this.noiseHit(t, dur, gain, 'highpass', 7500); }
  private clap(t: number, gain: number) { for (const d of [0, 0.012, 0.024]) this.noiseHit(t + d, 0.09, gain, 'bandpass', 1400, 1.5); }
  private snare(t: number, gain: number) {
    this.noiseHit(t, 0.22, gain, 'bandpass', 2200, 0.8);
    this.tone(190, t, 0.08, 'triangle', gain * 0.5, 0.002);
  }

  private wobble(f: number, t: number, dur: number, rate: number) {
    const ctx = this.ctx!, lp = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), depth = ctx.createGain(), g = this.env(t, dur * 0.94, 0.16, 0.005);
    lp.type = 'lowpass';
    lp.Q.value = 9;
    lp.frequency.value = 900;
    lfo.type = 'sine';
    lfo.frequency.value = rate;
    depth.gain.value = 750;
    lfo.connect(depth).connect(lp.frequency);
    for (const [type, mult, det] of [['sawtooth', 1, -12], ['sawtooth', 1, 12], ['square', 0.5, 0]] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mult;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.4);
    }
    lp.connect(g).connect(this.out!);
    lfo.start(t);
    lfo.stop(t + dur + 0.4);
  }

  /** A struck bell: a handful of partials that don't line up, ringing out. */
  private bell(note: number, t: number, gain: number) {
    for (const [ratio, part] of [[0.5, 0.6], [1, 1], [1.19, 0.5], [1.56, 0.4], [2, 0.35], [2.74, 0.22], [3.76, 0.12]]) {
      this.tone(hz(note) * ratio, t, 2.6 / ratio, 'sine', gain * part * 0.4, 0.002);
    }
  }

  /** The record scratch as the waltz gives way. */
  private scratch(t: number) {
    const f = this.noiseHit(t - 0.32, 0.3, 0.35, 'bandpass', 600, 6);
    f.frequency.setValueAtTime(400, t - 0.32);
    f.frequency.exponentialRampToValueAtTime(3200, t - 0.2);
    f.frequency.exponentialRampToValueAtTime(300, t - 0.05);
  }
}

export const band = new Band();
