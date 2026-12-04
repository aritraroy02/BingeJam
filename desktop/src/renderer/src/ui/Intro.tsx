import { useEffect, useRef, useState, type JSX } from 'react'
import { BRAND } from '@shared/brand'
import { createIntroScene, INTRO_DURATION } from './introScene'
import { playStartupSound, startupSoundOn, type StartupSound } from './startupSound'

// The launch intro, "Movie night" (introScene.ts): a viewer walks in, sits down, points the remote,
// the TV glows red and the camera pushes into the BingeJam mark on it. The app loads underneath and
// the final logo fades into it. The startup sound (startupSound.ts) follows the same beats.
//
// The whole scene (~6.5 s) plays on the first launch of the day; later launches show only the
// last moments of the push-in (about 1 s). A click or any key skips to the exit. Reduced motion:
// the final logo, still, then a fade. Waits while the window is hidden (started with Windows into
// the tray), so nobody hears it unseen.

const DAY_KEY = 'bj.introDay'
/** Quick launches start the scene here (s): the logo is formed and the camera almost in. */
const QUICK_FROM = 5.2
/** The last frame holds this long before the exit (ms). */
const HOLD_MS = 300
const EXIT_MS = 450

function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/** Full intro once a day, quick after that (like the phone). */
function firstToday(): boolean {
  try {
    const seen = localStorage.getItem(DAY_KEY) === today()
    localStorage.setItem(DAY_KEY, today())
    return !seen
  } catch {
    return true
  }
}

export function Intro({ onDone }: { onDone: () => void }): JSX.Element {
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible')
  const [exiting, setExiting] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const sound = useRef<StartupSound | null>(null)
  const finish = useRef(onDone)
  finish.current = onDone

  // Hidden at start (tray): wait until the window is shown.
  useEffect(() => {
    if (visible) return
    const on = (): void => {
      if (document.visibilityState === 'visible') setVisible(true)
    }
    document.addEventListener('visibilitychange', on)
    return () => document.removeEventListener('visibilitychange', on)
  }, [visible])

  // The scene: drawn every frame from the clock, then held, then the exit.
  useEffect(() => {
    const el = canvas.current
    if (!visible || !el) return
    const scene = createIntroScene(el)
    const onResize = (): void => scene.resize()
    window.addEventListener('resize', onResize)
    scene.resize()
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const quick = !firstToday()
    const from = still ? INTRO_DURATION : quick ? QUICK_FROM : 0
    if (startupSoundOn() && !still) sound.current = playStartupSound(quick)
    // The name is drawn in Inter: make sure the face is ready before it appears.
    void document.fonts?.load('700 32px Inter').catch(() => undefined)
    const start = performance.now()
    let frame = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = (now: number): void => {
      const t = Math.min(INTRO_DURATION, from + (now - start) / 1000)
      scene.draw(t)
      if (t < INTRO_DURATION) frame = requestAnimationFrame(tick)
      else timer = setTimeout(() => setExiting(true), still ? 600 : HOLD_MS)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      window.removeEventListener('resize', onResize)
    }
  }, [visible])

  // Skip: a click or any key jumps to the exit (the sound fades with it).
  useEffect(() => {
    if (!visible || exiting) return
    const skip = (): void => {
      setExiting(true)
      sound.current?.fadeOut()
    }
    window.addEventListener('keydown', skip, { once: true })
    window.addEventListener('pointerdown', skip, { once: true })
    return () => {
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
    }
  }, [visible, exiting])

  useEffect(() => {
    if (!exiting) return
    const t = setTimeout(() => finish.current(), EXIT_MS)
    return () => clearTimeout(t)
  }, [exiting])

  return (
    <div
      className={exiting ? 'intro intro--exit' : 'intro'}
      role="img"
      aria-label={`${BRAND.name}: someone sits down on the sofa and turns on the TV, which shows the ${BRAND.name} logo`}
    >
      <canvas ref={canvas} className="intro__canvas" />
      {/* The window can still be moved by its top edge while the intro plays. */}
      <div className="intro__drag" aria-hidden="true" />
    </div>
  )
}
