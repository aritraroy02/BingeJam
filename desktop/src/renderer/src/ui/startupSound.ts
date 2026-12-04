// The startup sound, synthesised with Web Audio (no audio file, nothing to license). It follows the
// "Movie night" intro beat for beat (ui/introScene.ts): soft footsteps as the viewer walks in, a
// cushion thump as they sit, the remote's click and the TV powering on; then, as the BingeJam mark
// spins on the screen, two friends arrive as two plucked notes a fifth apart and glide into unison
// (in sync), and a warm A-major swell with a soft low boom and a high shimmer opens as play pops in.
// About 7 s; the quick intro (later launches the same day) plays only the swell, shorter and quieter.
//
// Off switch: Settings → Appearance → Startup sound (localStorage, this PC only).

const KEY = 'bj.startupSound'

export function startupSoundOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

export function setStartupSound(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    // Only this session.
  }
}

/** Seconds from the start of the sound; matches the intro's timeline in introScene.ts. */
const BEAT = {
  /** Footfalls of the walk in (the scene's gait: one step per half stride, slowing to a stop). */
  steps: [0.1, 0.2, 0.32, 0.44, 0.57, 0.73, 0.91, 1.15, 1.6],
  sit: 2.47,
  click: 2.98,
  tvOn: 3.06,
  friendA: 3.38,
  friendB: 3.56,
  sync: 4.12,
  reveal: 4.21
}

export interface StartupSound {
  /** Fades the sound out over a moment (the intro was skipped). */
  fadeOut(): void
}

/** Plays the sound once; [fadeOut] ends it early. Silent when audio isn't available or allowed. */
export function playStartupSound(quick = false): StartupSound {
  let fade: (() => void) | null = null
  let faded = false
  void play(quick, (f) => {
    fade = f
    if (faded) f()
  })
  return {
    fadeOut() {
      faded = true
      fade?.()
    }
  }
}

async function play(quick: boolean, onFade: (fade: () => void) => void): Promise<void> {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return
  let ctx: AudioContext
  try {
    ctx = new Ctx({ latencyHint: 'interactive' })
  } catch {
    return
  }
  try {
    if (ctx.state === 'suspended') await ctx.resume()
  } catch {
    // Autoplay refused: stay silent.
  }
  if (ctx.state !== 'running') {
    void ctx.close()
    return
  }

  const t0 = ctx.currentTime + 0.05
  // Master: gentle level, a limiter so stacked voices never clip, and a short synthetic room.
  const master = ctx.createGain()
  master.gain.value = quick ? 0.22 : 0.32
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -14
  limiter.knee.value = 8
  limiter.ratio.value = 6
  limiter.attack.value = 0.003
  limiter.release.value = 0.25
  master.connect(limiter).connect(ctx.destination)
  onFade(() => {
    const now = ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setValueAtTime(master.gain.value, now)
    master.gain.setTargetAtTime(0, now, 0.12)
  })
  const reverb = ctx.createConvolver()
  reverb.buffer = roomImpulse(ctx, 2.4)
  const wet = ctx.createGain()
  wet.gain.value = 0.32
  reverb.connect(wet).connect(master)

  const reveal = quick ? 0.02 : BEAT.reveal
  if (!quick) {
    const noise = noiseBuffer(ctx)
    // The room: footsteps (softer as they slow), the sofa, the remote, the TV.
    BEAT.steps.forEach((at, i) => footstep(ctx, master, noise, t0 + at, i % 2 ? 0.2 : -0.2, 1 - i * 0.07))
    thump(ctx, master, reverb, noise, t0 + BEAT.sit)
    click(ctx, master, noise, t0 + BEAT.click)
    click(ctx, master, noise, t0 + BEAT.click + 0.07, 0.6)
    tvOn(ctx, master, reverb, noise, t0 + BEAT.tvOn)
    // The two friends: E4 from the left, B4 from the right, then both glide to A4 (unison = in sync).
    pluck(ctx, master, reverb, t0 + BEAT.friendA, t0 + BEAT.sync, 329.63, 440, -0.45)
    pluck(ctx, master, reverb, t0 + BEAT.friendB, t0 + BEAT.sync, 493.88, 440, 0.45)
  }
  swell(ctx, master, reverb, t0 + reveal, quick)
  boom(ctx, master, t0 + reveal)
  shimmer(ctx, reverb, t0 + reveal + 0.12, quick)

  const total = (quick ? 1.6 : BEAT.reveal + 2.9) + 0.4
  await new Promise((r) => setTimeout(r, total * 1000))
  void ctx.close()
}

/** Two seconds of white noise, shared by the room's sounds. */
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

/** A short burst of [noise] through a filter: the body of the room's sounds. */
function burst(ctx: AudioContext, out: AudioNode, noise: AudioBuffer, at: number, o: { type: BiquadFilterType; freq: number; q?: number; level: number; length: number; pan?: number }): void {
  const src = ctx.createBufferSource()
  src.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = o.type
  filter.frequency.value = o.freq
  filter.Q.value = o.q ?? 0.7
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, at)
  env.gain.exponentialRampToValueAtTime(o.level, at + 0.004)
  env.gain.exponentialRampToValueAtTime(0.0001, at + o.length)
  const panner = ctx.createStereoPanner()
  panner.pan.value = o.pan ?? 0
  src.connect(filter).connect(env).connect(panner).connect(out)
  // A random spot in the noise, so no two sound alike.
  src.start(at, Math.random() * 1.5, o.length + 0.05)
}

/** A soft footfall on a rug: a muffled low tap. */
function footstep(ctx: AudioContext, out: AudioNode, noise: AudioBuffer, at: number, pan: number, level: number): void {
  burst(ctx, out, noise, at, { type: 'lowpass', freq: 520, level: 0.3 * level, length: 0.09, pan })
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(95, at)
  osc.frequency.exponentialRampToValueAtTime(55, at + 0.08)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, at)
  env.gain.exponentialRampToValueAtTime(0.22 * level, at + 0.006)
  env.gain.exponentialRampToValueAtTime(0.0001, at + 0.1)
  osc.connect(env).connect(out)
  osc.start(at)
  osc.stop(at + 0.12)
}

/** Sitting down on the sofa: a deep, soft cushion thump with a little air pushed out. */
function thump(ctx: AudioContext, out: AudioNode, room: AudioNode, noise: AudioBuffer, at: number): void {
  burst(ctx, out, noise, at, { type: 'lowpass', freq: 300, level: 0.5, length: 0.28, pan: -0.25 })
  burst(ctx, room, noise, at + 0.02, { type: 'bandpass', freq: 900, q: 0.8, level: 0.06, length: 0.35, pan: -0.25 })
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(70, at)
  osc.frequency.exponentialRampToValueAtTime(40, at + 0.25)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, at)
  env.gain.exponentialRampToValueAtTime(0.4, at + 0.02)
  env.gain.exponentialRampToValueAtTime(0.0001, at + 0.3)
  osc.connect(env).connect(out)
  osc.start(at)
  osc.stop(at + 0.32)
}

/** The remote's button: a small plastic click (press, then a quieter release). */
function click(ctx: AudioContext, out: AudioNode, noise: AudioBuffer, at: number, level = 1): void {
  burst(ctx, out, noise, at, { type: 'bandpass', freq: 3200, q: 2.5, level: 0.35 * level, length: 0.018, pan: -0.15 })
}

/** The TV wakes: a low "thoom" and a soft rising sweep as the picture opens top to bottom. */
function tvOn(ctx: AudioContext, out: AudioNode, room: AudioNode, noise: AudioBuffer, at: number): void {
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(150, at)
  osc.frequency.exponentialRampToValueAtTime(62, at + 0.35)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, at)
  env.gain.exponentialRampToValueAtTime(0.32, at + 0.015)
  env.gain.exponentialRampToValueAtTime(0.0001, at + 0.5)
  osc.connect(env).connect(out)
  osc.start(at)
  osc.stop(at + 0.55)
  // The sweep: filtered noise whose band climbs with the scan line.
  const src = ctx.createBufferSource()
  src.buffer = noise
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 3
  band.frequency.setValueAtTime(500, at + 0.04)
  band.frequency.exponentialRampToValueAtTime(5200, at + 0.45)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, at + 0.04)
  g.gain.exponentialRampToValueAtTime(0.07, at + 0.12)
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5)
  const panner = ctx.createStereoPanner()
  panner.pan.value = 0.35
  src.connect(band).connect(g).connect(panner)
  panner.connect(out)
  panner.connect(room)
  src.start(at + 0.04, 0.3, 0.5)
}

/** A soft plucked note at [at] that glides to [to] on the shared sync beat [syncAt]. */
function pluck(ctx: AudioContext, out: AudioNode, room: AudioNode, at: number, syncAt: number, from: number, to: number, pan: number): void {
  const glide = (param: AudioParam, a: number, b: number): void => {
    param.setValueAtTime(a, at)
    param.setValueAtTime(a, syncAt - 0.08)
    // Exponential: the glide lands rather than slides.
    param.exponentialRampToValueAtTime(b, syncAt + 0.22)
  }
  const osc = ctx.createOscillator()
  osc.type = 'triangle'
  glide(osc.frequency, from, to)
  const overtone = ctx.createOscillator()
  overtone.type = 'sine'
  glide(overtone.frequency, from * 2, to * 2)
  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.setValueAtTime(2400, at)
  tone.frequency.exponentialRampToValueAtTime(900, at + 0.6)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, at)
  env.gain.exponentialRampToValueAtTime(0.5, at + 0.012)
  env.gain.exponentialRampToValueAtTime(0.16, at + 0.35)
  env.gain.setTargetAtTime(0.0001, syncAt + 0.5, 0.22)
  const otGain = ctx.createGain()
  otGain.gain.value = 0.18
  const panner = ctx.createStereoPanner()
  // The friends move to the centre as they sync.
  panner.pan.setValueAtTime(pan, at)
  panner.pan.setValueAtTime(pan, syncAt - 0.08)
  panner.pan.linearRampToValueAtTime(0, syncAt + 0.3)
  osc.connect(tone)
  overtone.connect(otGain).connect(tone)
  tone.connect(env).connect(panner)
  panner.connect(out)
  panner.connect(room)
  osc.start(at)
  overtone.start(at)
  osc.stop(syncAt + 1.8)
  overtone.stop(syncAt + 1.8)
}

/** The reveal: an A-major chord through a lowpass that opens, like a curtain. */
function swell(ctx: AudioContext, out: AudioNode, room: AudioNode, at: number, quick: boolean): void {
  const notes = [110, 164.81, 220, 277.18, 329.63, 440] // A2 E3 A3 C#4 E4 A4
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = 0.7
  filter.frequency.setValueAtTime(260, at)
  filter.frequency.exponentialRampToValueAtTime(quick ? 1800 : 2600, at + (quick ? 0.3 : 0.55))
  filter.frequency.setTargetAtTime(700, at + 0.8, 0.6)
  const env = ctx.createGain()
  const length = quick ? 1.3 : 2.4
  env.gain.setValueAtTime(0.0001, at)
  env.gain.exponentialRampToValueAtTime(0.22, at + (quick ? 0.12 : 0.22))
  env.gain.setTargetAtTime(0.0001, at + length * 0.45, length * 0.22)
  filter.connect(env)
  env.connect(out)
  env.connect(room)
  notes.forEach((f, i) => {
    // Two slightly detuned saws per note: a wide, warm pad.
    for (const detune of [-7, 6]) {
      const osc = ctx.createOscillator()
      osc.type = i < 2 ? 'triangle' : 'sawtooth'
      osc.frequency.value = f
      osc.detune.value = detune
      const g = ctx.createGain()
      g.gain.value = (i < 2 ? 0.5 : 0.22) / notes.length
      osc.connect(g).connect(filter)
      osc.start(at)
      osc.stop(at + length + 0.6)
    }
  })
}

/** A soft cinematic low hit under the reveal: a sine that drops in pitch. */
function boom(ctx: AudioContext, out: AudioNode, at: number): void {
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(92, at)
  osc.frequency.exponentialRampToValueAtTime(44, at + 0.5)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, at)
  env.gain.exponentialRampToValueAtTime(0.7, at + 0.02)
  env.gain.exponentialRampToValueAtTime(0.0001, at + 0.9)
  osc.connect(env).connect(out)
  osc.start(at)
  osc.stop(at + 1)
}

/** High, quiet sparkle that rides the reverb: E6 and A6 with a slow tremolo. */
function shimmer(ctx: AudioContext, room: AudioNode, at: number, quick: boolean): void {
  const length = quick ? 1 : 1.9
  for (const [f, level] of [
    [1318.51, 0.05],
    [1760, 0.035],
    [2637.02, 0.015]
  ] as const) {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = f
    const trem = ctx.createOscillator()
    trem.frequency.value = 5.5
    const tremDepth = ctx.createGain()
    tremDepth.gain.value = level * 0.4
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, at)
    env.gain.exponentialRampToValueAtTime(level, at + 0.3)
    env.gain.setTargetAtTime(0.0001, at + length * 0.5, length * 0.2)
    trem.connect(tremDepth).connect(env.gain)
    osc.connect(env).connect(room)
    osc.start(at)
    trem.start(at)
    osc.stop(at + length + 0.5)
    trem.stop(at + length + 0.5)
  }
}

/** Stereo noise with an exponential tail: a small, warm room without an impulse file. */
export function roomImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(2, Math.floor(rate * seconds), rate)
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch)
    let last = 0
    for (let i = 0; i < data.length; i++) {
      const t = i / rate
      // Lightly low-passed noise (one-pole) so the tail is warm, not hissy.
      last = last * 0.6 + (Math.random() * 2 - 1) * 0.4
      data[i] = last * Math.pow(1 - t / seconds, 2.6)
    }
  }
  return buffer
}
