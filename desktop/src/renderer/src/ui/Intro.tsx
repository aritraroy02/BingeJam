import { useEffect, useRef, useState, type CSSProperties, type JSX } from 'react'
import { BRAND } from '@shared/brand'
import { playStartupSound, startupSoundOn, type StartupSound } from './startupSound'

// The launch intro, "Two friends, one play" (same story as the phone's splash, StartupSplash.kt):
// a red and an orange dot fly in and draw the two sync arrows, the ring spins once into sync and turns
// white, play drops in, a dark-red curtain opens from the logo and the name rises, then everything
// glides up and away into the app, which is already loading underneath. The startup sound
// (startupSound.ts) follows the same beats.
//
// About 2.9 s the first launch of the day; later launches show the finished logo and leave in about
// 0.7 s. A click or any key skips to the exit. With reduced motion: the finished logo, then a fade.
// Waits while the window is hidden (started with Windows into the tray), so nobody hears it unseen.

const DAY_KEY = 'bj.introDay'
/** When the exit starts (ms) in the full intro; the CSS timeline in motion.css matches. */
const EXIT_AT = 2450
const QUICK_EXIT_AT = 260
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

export function Intro({ onDone }: { onDone: () => void }): JSX.Element | null {
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible')
  const [exiting, setExiting] = useState(false)
  const quick = useRef<boolean | null>(null)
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

  useEffect(() => {
    if (!visible) return
    if (quick.current === null) quick.current = !firstToday()
    if (startupSoundOn()) sound.current = playStartupSound(quick.current)
    const t = setTimeout(() => setExiting(true), quick.current ? QUICK_EXIT_AT : EXIT_AT)
    return () => clearTimeout(t)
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

  const cls = ['intro', quick.current ? 'intro--quick' : '', exiting ? 'intro--exit' : '', visible ? 'intro--play' : ''].filter(Boolean).join(' ')
  return (
    <div className={cls} role="img" aria-label={BRAND.name}>
      <div className="intro__flood" aria-hidden="true" />
      <div className="intro__stage" aria-hidden="true">
        <svg className="intro__logo" viewBox="-30 -30 108 108">
          <circle className="intro__ripple" cx="24" cy="24" r="26" />
          <circle className="intro__disc" cx="24" cy="24" r="26" />
          <g className="intro__ring">
            {/* Drawn from where each friend lands to its arrowhead, like StartupSplash.kt's arcs. */}
            <path className="intro__arc intro__arc--b" d="M36.36 30.57A14 14 0 0 0 24 10" pathLength={1} />
            <path className="intro__arc intro__arc--a" d="M11.64 17.43A14 14 0 0 0 24 38" pathLength={1} />
            <polygon className="intro__head intro__head--b" points="24,2 16,10 24,18" />
            <polygon className="intro__head intro__head--a" points="24,46 32,38 24,30" />
          </g>
          <polygon className="intro__play" points="20,17 30,24 20,31" />
          <circle className="intro__friend intro__friend--a" cx="11.64" cy="17.43" r="2.6" />
          <circle className="intro__friend intro__friend--b" cx="36.36" cy="30.57" r="2.6" />
        </svg>
        <div className="intro__name">
          {Array.from(BRAND.name).map((ch, i) => (
            <span key={i} style={{ '--i': i } as CSSProperties}>
              {ch}
            </span>
          ))}
        </div>
        <div className="intro__tag">Watch together</div>
      </div>
    </div>
  )
}
