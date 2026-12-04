import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type JSX } from 'react'
import { BRAND } from '@shared/brand'
import { Icon, LogoMark, type IconName } from './Icon'
import type { VoiceConnectionVM } from './models'
import { Avatar, Badge, LiveDot, Switch } from './primitives'
import type { NowPlaying } from '@shared/music'
import { ActivityCards, type GameNow } from './ActivityCards'
import { RoomDock, type RoomDockVM } from './RoomDock'
import { VoiceDock } from './VoiceDock'

export type Tab = 'home' | 'chats' | 'watchlist' | 'friends' | 'settings'

const ITEMS: { tab: Tab; label: string; icon: IconName }[] = [
  { tab: 'home', label: 'Home', icon: 'home' },
  { tab: 'chats', label: 'Chats', icon: 'chat' },
  { tab: 'watchlist', label: 'Watchlist', icon: 'bookmark' },
  { tab: 'friends', label: 'Friends', icon: 'friends' },
  { tab: 'settings', label: 'Settings', icon: 'settings' }
]

export interface NavProps {
  current: Tab
  onNavigate: (tab: Tab) => void
  badges?: Partial<Record<Tab, number>>
  me?: {
    uid: string
    name: string
    username: string
    photoUrl?: string | null
    status?: 'online' | 'dnd' | 'invisible'
    activity?: string | null
    /** What friends see, in full ("Playing VALORANT", "Listening to Sitaare · Spotify"). */
    activityLines?: string[]
    shareActivity?: boolean
    game?: GameNow | null
    nowPlaying?: NowPlaying | null
  }
  /** "Edit profile" in your profile card. */
  onEditProfile?: () => void
  extension?: { connected: boolean; detail: string }
  onStatus?: (status: 'online' | 'dnd' | 'invisible') => void
  onShareActivity?: (on: boolean) => void
  /** "Voice connected" above your card, on every screen (like Discord). */
  voice?: VoiceConnectionVM | null
  voiceActions?: { open: () => void; toggleMute: () => void; toggleDeafen: () => void; leave: () => void }
  /** "In a room · Back to room · Leave" while this PC is in a room and its screen isn't open. */
  room?: RoomDockVM | null
  roomActions?: { open: () => void; leave: () => void }
}

/**
 * The tabs, with one highlight that slides to the current tab instead of each button lighting up on
 * its own (2026-12 redesign): you see where you came from and where you went.
 */
function NavItems({ current, onNavigate, badges, rail = false }: { current: Tab; onNavigate: (tab: Tab) => void; badges: Partial<Record<Tab, number>>; rail?: boolean }): JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [spot, setSpot] = useState<{ y: number; h: number } | null>(null)
  // The first placement doesn't slide in from the top.
  const [placed, setPlaced] = useState(false)
  useLayoutEffect(() => {
    const measure = (): void => {
      const el = box.current?.querySelector<HTMLElement>('[aria-current="page"]')
      setSpot(el ? { y: el.offsetTop, h: el.offsetHeight } : null)
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (box.current) ro.observe(box.current)
    return () => ro.disconnect()
  }, [current, rail])
  useEffect(() => {
    if (!spot || placed) return
    const f = requestAnimationFrame(() => setPlaced(true))
    return () => cancelAnimationFrame(f)
  }, [spot, placed])
  return (
    <div ref={box} className="nav-items">
      {spot ? (
        <span
          className="nav-indicator"
          aria-hidden="true"
          style={{ transform: `translateY(${spot.y}px)`, height: spot.h, transition: placed ? undefined : 'none' }}
        />
      ) : null}
      {ITEMS.map((it) => (
        <button
          key={it.tab}
          type="button"
          className={rail ? 'rail-item pressable' : 'nav-item pressable'}
          aria-label={rail ? it.label : undefined}
          title={rail ? it.label : undefined}
          aria-current={current === it.tab ? 'page' : undefined}
          onClick={() => onNavigate(it.tab)}
        >
          <Icon name={it.icon} />
          {rail ? null : <span className="label">{it.label}</span>}
          <Badge count={badges[it.tab] ?? 0} />
        </button>
      ))}
    </div>
  )
}

const STATUS_LABEL = { online: 'Online', dnd: 'Do not disturb', invisible: 'Invisible' } as const

/** Wide sidebar with labels: the Home layout in the design. */
export function SideNav({ current, onNavigate, badges = {}, me, extension, onStatus, onShareActivity, onEditProfile, voice, voiceActions, room, roomActions }: NavProps): JSX.Element {
  return (
    <nav aria-label="Main" className="nav nav--wide glass glass--strong rise" style={{ borderRadius: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 8px 24px' }}>
        <div className="logo-tile">
          <LogoMark />
        </div>
        <span className="wordmark">{BRAND.name}</span>
      </div>
      <NavItems current={current} onNavigate={onNavigate} badges={badges} />
      <div style={{ flex: 1, minHeight: 24 }} />
      {extension ? (
        <div
          style={{
            padding: 16,
            borderRadius: 16,
            background: extension.connected ? 'var(--raised)' : 'rgba(var(--ink), 0.06)',
            border: `1px solid ${extension.connected ? 'rgba(var(--ink), 0.08)' : 'rgba(var(--ink), 0.12)'}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 4
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 13 }}>
            {extension.connected ? <LiveDot /> : null}
            {extension.connected ? 'Extension connected' : 'Browser extension not added'}
          </span>
          <span className="subtle">{extension.detail}</span>
        </div>
      ) : null}
      {room && roomActions ? <RoomDock room={room} onOpen={roomActions.open} onLeave={roomActions.leave} /> : null}
      {voice && voiceActions ? (
        <VoiceDock
          voice={voice}
          onOpen={voiceActions.open}
          onToggleMute={voiceActions.toggleMute}
          onToggleDeafen={voiceActions.toggleDeafen}
          onLeave={voiceActions.leave}
        />
      ) : null}
      {me ? <AccountCard me={me} onStatus={onStatus} onShareActivity={onShareActivity} onEditProfile={onEditProfile} /> : null}
    </nav>
  )
}

/**
 * The top of your status menu, like Discord's profile pop-out: your picture and name, the game and
 * the Spotify song on this PC, and one line saying exactly what friends see.
 */
function ProfileHead({ me, status }: { me: NonNullable<NavProps['me']>; status: 'online' | 'dnd' | 'invisible' }): JSX.Element {
  const lines = me.activityLines ?? (me.activity ? [me.activity] : [])
  const plain = status === 'dnd' ? 'Do not disturb' : 'Online'
  const seen =
    status === 'invisible'
      ? 'Friends see you offline'
      : me.shareActivity === false
        ? `Friends see "${plain}": your activity is hidden`
        : lines.length > 0
          ? `Friends see "${lines.join(' · ')}"`
          : `Friends see "${plain}"`
  return (
    <div className="me-card">
      <div className="me-card__band" aria-hidden="true" />
      <div className="me-card__who">
        <Avatar name={me.name} id={me.uid} photoUrl={me.photoUrl} size={64} online={status !== 'invisible'} dnd={status === 'dnd'} />
        <span className="me-card__name truncate">{me.name}</span>
        <span className="me-card__user truncate">@{me.username}</span>
      </div>
      <ActivityCards game={me.game ?? null} song={me.nowPlaying ?? null} />
      <p className="me-card__seen">{seen}</p>
    </div>
  )
}

/** Your card at the bottom of the sidebar: status dot, what you're doing, and the status menu. */
function AccountCard({
  me,
  onStatus,
  onShareActivity,
  onEditProfile,
  compact = false
}: {
  me: NonNullable<NavProps['me']>
  onStatus?: NavProps['onStatus']
  onShareActivity?: NavProps['onShareActivity']
  onEditProfile?: NavProps['onEditProfile']
  /** The icon rail: just the picture; the menu opens to the right. */
  compact?: boolean
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const status = me.status ?? 'online'
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent): void => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [open])
  const line = me.activity ?? STATUS_LABEL[status]
  return (
    <div ref={box} style={{ position: 'relative', marginTop: compact ? 0 : 12 }}>
      {open && onStatus ? (
        <div className={compact ? 'status-menu status-menu--side' : 'status-menu'} role="menu" aria-label="Your status">
          <ProfileHead me={me} status={status} />
          {onEditProfile ? (
            <button
              type="button"
              role="menuitem"
              className="status-menu__item"
              onClick={() => {
                onEditProfile()
                setOpen(false)
              }}
            >
              <Icon name="edit" size={16} />
              <span style={{ fontWeight: 600 }}>Edit profile</span>
            </button>
          ) : null}
          {(['online', 'dnd', 'invisible'] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="menuitemradio"
              aria-checked={status === s}
              className="status-menu__item"
              onClick={() => {
                onStatus(s)
                setOpen(false)
              }}
            >
              <span className={`status-dot status-dot--${s}`} />
              <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontWeight: 600 }}>{STATUS_LABEL[s]}</span>
                <span className="subtle small">
                  {s === 'online' ? 'Friends see you and what you do' : s === 'dnd' ? 'No pop-ups; friends see a red dot' : "You'll look offline to friends"}
                </span>
              </span>
            </button>
          ))}
          {onShareActivity ? (
            <div className="status-menu__share">
              <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontWeight: 600 }}>Share my activity</span>
                <span className="subtle small">What you watch and play</span>
              </span>
              <Switch checked={me.shareActivity !== false} onChange={onShareActivity} label="Share my activity" />
            </div>
          ) : null}
        </div>
      ) : null}
      {compact ? (
        <button
          type="button"
          className="rail-item pressable"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`${me.name}, ${STATUS_LABEL[status]}. Change status`}
          title={`${me.name} · ${line}`}
          onClick={() => setOpen((v) => !v)}
          disabled={!onStatus}
        >
          <Avatar name={me.name} id={me.uid} photoUrl={me.photoUrl} size={36} online={status !== 'invisible'} dnd={status === 'dnd'} />
        </button>
      ) : (
      <button
        type="button"
        className="nav-account pressable"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${me.name}, ${STATUS_LABEL[status]}. Change status`}
        onClick={() => setOpen((v) => !v)}
        disabled={!onStatus}
        style={{
          boxSizing: 'border-box',
          width: '100%',
          font: 'inherit',
          color: 'inherit',
          textAlign: 'left',
          cursor: onStatus ? 'pointer' : 'default',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: 12,
          borderRadius: 16,
          background: 'var(--raised)',
          border: '1px solid rgba(var(--ink), 0.08)',
          // The sidebar drags the window; the card must stay clickable.
          WebkitAppRegion: 'no-drag'
        } as CSSProperties}
      >
        <Avatar name={me.name} id={me.uid} photoUrl={me.photoUrl} size={38} online={status !== 'invisible'} dnd={status === 'dnd'} />
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <span className="truncate" style={{ fontWeight: 600, fontSize: 13 }}>
            {me.name}
          </span>
          <span className="subtle truncate" title={line}>
            {me.activity && me.shareActivity === false ? `${line} (hidden)` : line}
          </span>
        </span>
      </button>
      )}
    </div>
  )
}

/** Slim icon rail: chats, rooms and settings screens in the design. */
export function RailNav({ current, onNavigate, badges = {}, me, onStatus, onShareActivity, onEditProfile, voice, voiceActions, room, roomActions }: NavProps): JSX.Element {
  return (
    <nav aria-label="Main" className="nav nav--rail glass glass--strong rise">
      <button type="button" className="logo-tile pressable" aria-label={`${BRAND.name} home`} onClick={() => onNavigate('home')} style={{ border: 'none' }}>
        <LogoMark />
      </button>
      <NavItems current={current} onNavigate={onNavigate} badges={badges} rail />
      <div style={{ flex: 1 }} />
      {room && roomActions ? <RoomDock room={room} onOpen={roomActions.open} onLeave={roomActions.leave} compact /> : null}
      {voice && voiceActions ? (
        <VoiceDock
          voice={voice}
          onOpen={voiceActions.open}
          onToggleMute={voiceActions.toggleMute}
          onToggleDeafen={voiceActions.toggleDeafen}
          onLeave={voiceActions.leave}
          compact
        />
      ) : null}
      {me ? <AccountCard me={me} onStatus={onStatus} onShareActivity={onShareActivity} onEditProfile={onEditProfile} compact /> : null}
    </nav>
  )
}
