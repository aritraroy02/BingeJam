// Voice join and leave sounds (2026-12), synthesised with Web Audio like the startup sound (no files).
//
// Join, welcoming: three warm bell notes rising through a major chord (G4 B4 D5) that bloom into a
// soft G-major shimmer, like a door opening onto friends. Leave, goodbye: two notes falling a fifth
// (D5 to G4), the "bye-bye" shape, softer, with a short fading tail.
// When someone else joins or leaves the channel we're in, the same sound plays quieter and shorter.
//
// Played through the speaker picked in Settings → Voice. Off switch: Settings → Voice → Join and
// leave sounds (this PC only).

import { roomImpulse } from './startupSound'

const KEY = 'bj.voice.cues'

export type VoiceCue = 'join' | 'leave'

export function voiceCuesOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

export function setVoiceCues(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    // Only this session.
  }
}

// One context for every cue (made on first use, then kept): cues can come quickly one after another.
let shared: { ctx: AudioContext; out: GainNode; room: ConvolverNode; sink: string | null } | null = null

async function context(sinkId: string | null): Promise<NonNullable<typeof shared> | null> {
  if (!shared) {
    let ctx: AudioContext
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' })
    } catch {
      return null
    }
    const out = ctx.createGain()
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.ratio.value = 6
    out.connect(limiter).connect(ctx.destination)
    const room = ctx.createConvolver()
    room.buffer = roomImpulse(ctx, 1.4)
    const wet = ctx.createGain()
    wet.gain.value = 0.22
    room.connect(wet).connect(out)
    shared = { ctx, out, room, sink: null }
  }
  const s = shared
  // The chosen speakers (Settings → Voice), like the call itself.
  const want = sinkId ?? ''
  const withSink = s.ctx as AudioContext & { setSinkId?: (id: string) => Promise<void> }
  if ((s.sink ?? '') !== want && withSink.setSinkId) {
    try {
      await withSink.setSinkId(want)
      s.sink = want
    } catch {
      // That device is gone: stay on the current one.
    }
  }
  try {
    if (s.ctx.state === 'suspended') await s.ctx.resume()
  } catch {
    return null
  }
  return s.ctx.state === 'running' ? s : null
}

/**
 * Plays [cue]. [self]: we joined or left (full sound); otherwise someone else did (quieter, shorter).
 * Silent when switched off or when audio can't play.
 */
export function playVoiceCue(cue: VoiceCue, opts: { self: boolean; sinkId?: string | null; force?: boolean }): void {
  if (!opts.force && !voiceCuesOn()) return
  void context(opts.sinkId ?? null).then((s) => {
    if (!s) return
    const t = s.ctx.currentTime + 0.02
    const level = opts.self ? 0.4 : 0.24
    if (cue === 'join') join(s.ctx, s.out, s.room, t, level, opts.self)
    else leave(s.ctx, s.out, s.room, t, level, opts.self)
  })
}

/** Rising G4 B4 D5, then the chord rings together: arrival. */
function join(ctx: AudioContext, out: AudioNode, room: AudioNode, at: number, level: number, full: boolean): void {
  const notes = full ? [392, 493.88, 587.33] : [493.88, 587.33]
  const step = full ? 0.085 : 0.07
  notes.forEach((f, i) => bell(ctx, out, room, at + i * step, f, level * (0.8 + i * 0.1), full ? 1.1 : 0.7, (i - 1) * 0.25))
  if (full) {
    // A soft octave G on top as the chord blooms: the welcome.
    bell(ctx, out, room, at + notes.length * step + 0.02, 783.99, level * 0.45, 1.2, 0)
  }
}

/** D5 falling to G4, gentler and a little slower: goodbye. */
function leave(ctx: AudioContext, out: AudioNode, room: AudioNode, at: number, level: number, full: boolean): void {
  const step = full ? 0.15 : 0.12
  bell(ctx, out, room, at, 587.33, level * 0.85, full ? 0.6 : 0.45, 0.15)
  bell(ctx, out, room, at + step, 392, level * 0.75, full ? 1 : 0.6, -0.15, true)
}

/**
 * One soft bell: a sine with a quieter overtone a fifth-and-octave up (warm, glassy), a quick strike
 * and an exponential ring-out. [sag] bends the note down a touch as it fades (the goodbye sigh).
 */
function bell(ctx: AudioContext, out: AudioNode, room: AudioNode, at: number, freq: number, level: number, length: number, pan: number, sag = false): void {
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, at)
  env.gain.exponentialRampToValueAtTime(level, at + 0.008)
  env.gain.exponentialRampToValueAtTime(level * 0.35, at + 0.12)
  env.gain.exponentialRampToValueAtTime(0.0001, at + length)
  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = 4200
  const panner = ctx.createStereoPanner()
  panner.pan.value = pan
  tone.connect(env).connect(panner)
  panner.connect(out)
  panner.connect(room)
  for (const [mult, gain, type] of [
    [1, 1, 'sine'],
    [2, 0.22, 'sine'],
    [3, 0.06, 'triangle']
  ] as const) {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq * mult, at)
    if (sag) osc.frequency.exponentialRampToValueAtTime(freq * mult * 0.985, at + length)
    const g = ctx.createGain()
    g.gain.value = gain
    osc.connect(g).connect(tone)
    osc.start(at)
    osc.stop(at + length + 0.05)
  }
}
