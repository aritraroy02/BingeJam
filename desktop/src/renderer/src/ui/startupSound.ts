// The startup sound, synthesised with Web Audio (no audio file, nothing to license). It follows the
// intro's story beat for beat (ui/Intro.tsx): two friends arrive as two plucked notes a fifth apart,
// glide into unison as the ring spins into sync, then a warm A-major swell with a soft low boom and
// a high shimmer opens as the red curtain reveals the name. About 3 s; the quick intro (later launches
// the same day) plays only the swell, shorter and quieter.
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

/** Seconds from the start of the sound; matches the intro's timeline in Intro.tsx. */
const BEAT = { friendA: 0.08, friendB: 0.26, sync: 0.82, reveal: 1.3 }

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
    // The two friends: E4 from the left, B4 from the right, then both glide to A4 (unison = in sync).
    pluck(ctx, master, reverb, t0 + BEAT.friendA, t0 + BEAT.sync, 329.63, 440, -0.45)
    pluck(ctx, master, reverb, t0 + BEAT.friendB, t0 + BEAT.sync, 493.88, 440, 0.45)
  }
  swell(ctx, master, reverb, t0 + reveal, quick)
  boom(ctx, master, t0 + reveal)
  shimmer(ctx, reverb, t0 + reveal + 0.12, quick)

  const total = (quick ? 1.6 : 3.2) + 0.4
  await new Promise((r) => setTimeout(r, total * 1000))
  void ctx.close()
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
