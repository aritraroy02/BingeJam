import { useEffect, useState, type CSSProperties, type JSX } from 'react'

// Behind every screen: the warm black room, lit by what's on screen (2026-12 redesign). The colour
// of the artwork in focus (Home's feature, a live room) spills in from the top right like light
// from a cinema screen, and crossfades when the artwork changes. Preset names stay so screens can
// ask for a mood; [tint] wins when given.
export type BackdropPreset = 'home' | 'chat' | 'group' | 'room' | 'browser' | 'calm'

const PRESET: Record<BackdropPreset, { color: string; strength: number }> = {
  home: { color: '#c8102e', strength: 0.75 },
  room: { color: '#ff2e4d', strength: 1 },
  group: { color: '#c8102e', strength: 0.45 },
  chat: { color: '#c8102e', strength: 0.4 },
  browser: { color: '#c8102e', strength: 0.4 },
  calm: { color: '#c8102e', strength: 0.25 }
}

export function Backdrop({ preset = 'calm', tint }: { preset?: BackdropPreset; tint?: string | null }): JSX.Element {
  const p = PRESET[preset]
  const style = { '--spill': tint ?? p.color, '--spill-strength': tint ? Math.max(p.strength, 0.85) : p.strength } as CSSProperties
  return (
    <div className="backdrop" aria-hidden="true" style={style}>
      <div className="backdrop__spill" />
      <div className="backdrop__grain" />
    </div>
  )
}

const cache = new Map<string, string | null>()

/**
 * The artwork's main colour, for the light it casts: the average of its more colourful pixels,
 * lifted so it glows. From the first hex in [gradient] while the image loads, or when it can't be
 * read (no image, or the server doesn't allow reading its pixels).
 */
export function useArtTint(posterUrl: string | null | undefined, gradient: string | null | undefined): string | null {
  const fromGradient = gradient?.match(/#[0-9a-f]{6}/i)?.[0] ?? null
  const [tint, setTint] = useState<string | null>(() => (posterUrl && cache.get(posterUrl)) || fromGradient)
  useEffect(() => {
    if (!posterUrl) {
      setTint(fromGradient)
      return
    }
    const known = cache.get(posterUrl)
    if (known !== undefined) {
      setTint(known ?? fromGradient)
      return
    }
    let live = true
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const color = dominant(img)
      cache.set(posterUrl, color)
      if (live) setTint(color ?? fromGradient)
    }
    img.onerror = () => {
      cache.set(posterUrl, null)
      if (live) setTint(fromGradient)
    }
    img.src = posterUrl
    return () => {
      live = false
    }
  }, [posterUrl, fromGradient])
  return tint
}

function dominant(img: HTMLImageElement): string | null {
  try {
    const w = 24
    const h = 36
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, w, h)
    const data = ctx.getImageData(0, 0, w, h).data
    let r = 0
    let g = 0
    let b = 0
    let weight = 0
    for (let i = 0; i < data.length; i += 4) {
      const pr = data[i]
      const pg = data[i + 1]
      const pb = data[i + 2]
      const max = Math.max(pr, pg, pb)
      const min = Math.min(pr, pg, pb)
      // Colourful, not too dark: those pixels are what the eye remembers of a poster.
      const sat = max === 0 ? 0 : (max - min) / max
      const wgt = sat * sat * (max / 255)
      r += pr * wgt
      g += pg * wgt
      b += pb * wgt
      weight += wgt
    }
    if (weight < 1) return null
    // Lift to a glowing tone: scale so the brightest channel reaches ~230.
    const avg = [r / weight, g / weight, b / weight]
    const k = 230 / Math.max(...avg, 1)
    return `#${avg.map((c) => Math.round(Math.min(255, c * k)).toString(16).padStart(2, '0')).join('')}`
  } catch {
    // Tainted canvas: the image host doesn't allow reading pixels.
    return null
  }
}
