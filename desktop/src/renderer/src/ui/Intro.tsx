import { useEffect, useRef, useState, type JSX } from 'react'
import { BRAND } from '@shared/brand'
import { createIntroScene, INTRO_DURATION } from './introScene'
import { playStartupSound, startupSoundOn, type StartupSound } from './startupSound'

// The launch intro, "Movie night" (introScene.ts): a viewer walks in, sits down, points the remote,
// the TV glows red and the camera pushes into the BingeJam mark on it. The app loads underneath and
// the final logo fades into it. The startup sound (startupSound.ts) follows the same beats.
//
// The whole scene (~6.5 s) plays on every launch (the user's ask: the walk in is the point; it was
// once a day before 0.1.10, and 0.1.8's mark made 0.1.9 skip it). A click or any key skips to the
// exit. Reduced motion (Windows "Animation effects" off) still shows the walk in, the sit and the TV,
// but without the camera push (the zoom is the part that bothers people), then a fade. Waits while
// the window is hidden (started with Windows into the tray), so nobody hears it unseen.
//
// The scene's clock moves only with painted frames (each frame adds at most MAX_STEP): a busy first
// second (the app loading underneath) pauses the scene instead of skipping the walk.

/** The last frame holds this long before the exit (ms). */
const HOLD_MS = 300
const EXIT_MS = 450
/** Most scene time one frame may add (s): longer gaps are stalls, not time to skip. */
const MAX_STEP = 1 / 20
/** Without the push the scene is done here: the name and tagline are in, the logo's pulse faded. */
const STILL_END = 5.2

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
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const scene = createIntroScene(el, { push: !still })
    const end = still ? STILL_END : INTRO_DURATION
    const onResize = (): void => scene.resize()
    window.addEventListener('resize', onResize)
    scene.resize()
    scene.draw(0)
    // The name is drawn in Inter: make sure the face is ready before it appears.
    void document.fonts?.load('700 32px Inter').catch(() => undefined)
    let t = 0
    let prev: number | null = null
    let frame = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const tick = (now: number): void => {
      if (prev === null) {
        // First painted frame: the picture is really on screen, so the sound starts with it.
        if (startupSoundOn()) sound.current = playStartupSound()
      } else {
        t = Math.min(end, t + Math.min(MAX_STEP, (now - prev) / 1000))
      }
      prev = now
      scene.draw(t)
      if (t < end) frame = requestAnimationFrame(tick)
      else timer = setTimeout(() => setExiting(true), HOLD_MS)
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
