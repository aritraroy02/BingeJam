import { useRef, useState, type CSSProperties, type JSX, type PointerEvent as ReactPointerEvent } from 'react'
import { Icon } from '@/ui/Icon'
import { Avatar, Button, Segmented, SyncDots } from '@/ui/primitives'
import { FriendList } from '@/ui/FriendList'
import { PosterGrid } from '@/ui/Posters'
import type { FriendVM, HomeVM, TrendingVM } from '@/ui/models'

export type TrendingKind = 'movies' | 'series'

export interface HomeProps {
  data: HomeVM
  trendingKind: TrendingKind
  onTrendingKind: (kind: TrendingKind) => void
  onNewRoom: () => void
  onJoinLiveRoom: () => void
  onResume: () => void
  onInvite: () => void
  onOpenTitle: (item: TrendingVM) => void
  onFriendAction: (friend: FriendVM) => void
  /** Saved titles' keys ("movie_123"); with onToggleSave, posters get a bookmark (2026-11-12). */
  saved?: ReadonlySet<string>
  onToggleSave?: (item: TrendingVM, saved: boolean) => void
}

export function Home(p: HomeProps): JSX.Element {
  const [query, setQuery] = useState('')
  return (
    <div className="screen" style={{ flexDirection: 'column' }}>
      <header className="glass glass--bar rise" style={{ '--i': 0, display: 'flex', alignItems: 'center', gap: 12, padding: 12 } as CSSProperties}>
        <div className="field-wrap" style={{ flex: '1 1 300px' }}>
          <Icon name="search" size={18} />
          <label htmlFor="search" className="sr-only">
            Search titles, friends and rooms
          </label>
          <input
            id="search"
            type="search"
            className="field"
            placeholder="Search titles, friends and rooms"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {p.data.liveRoom ? (
          <Button variant="live" onClick={p.onJoinLiveRoom}>
            <SyncDots />
            {p.data.liveRoom.chatName} room is live · Join
          </Button>
        ) : null}
        <Button variant="primary" onClick={p.onNewRoom}>
          <Icon name="plus" size={18} />
          New room
        </Button>
      </header>

      <div className="scroll" style={{ display: 'flex', flexDirection: 'column', gap: 20, flex: 1, margin: '-8px', padding: '8px' }}>
        {p.data.continueWatching ? <ContinueCard {...p} /> : null}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
          <section
            aria-labelledby="h-trend"
            className="glass rise"
            style={{ '--i': 2, flex: '999 1 480px', minWidth: 0, padding: 24, display: 'flex', flexDirection: 'column', gap: 16 } as CSSProperties}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <h2 id="h-trend" className="h2" style={{ flex: 1 }}>
                Trending now
              </h2>
              <Segmented
                label="Type"
                value={p.trendingKind}
                onChange={p.onTrendingKind}
                options={[
                  { value: 'movies', label: 'Movies' },
                  { value: 'series', label: 'Web series' }
                ]}
              />
            </div>
            <PosterGrid items={p.data.trending} empty="Nothing trending right now." saved={p.saved} onOpen={p.onOpenTitle} onToggleSave={p.onToggleSave} />
          </section>

          <aside
            aria-labelledby="h-friends"
            className="glass rise"
            style={{ '--i': 3, flex: '1 1 300px', minWidth: 0, padding: 24, display: 'flex', flexDirection: 'column', gap: 12 } as CSSProperties}
          >
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
              <h2 id="h-friends" className="h2" style={{ flex: 1 }}>
                Friends
              </h2>
              <span className="muted small">{p.data.onlineCount} online</span>
            </div>
            <FriendList friends={p.data.friends} onAction={p.onFriendAction} />
          </aside>
        </div>
      </div>
    </div>
  )
}

/**
 * What you're watching together, staged like a cinema (2026-12 redesign): the artwork blurred huge
 * behind the copy as the screen's light, the title arriving word by word, the poster standing in
 * that light and turning a little toward the pointer, and who's watching with you beside it.
 */
function ContinueCard(p: HomeProps): JSX.Element {
  const c = p.data.continueWatching!
  const poster = useRef<HTMLDivElement>(null)
  const art = c.posterUrl ? `url("${c.posterUrl}")` : c.gradient
  // Tilt toward the pointer: written straight to the poster (no re-render), eased by its transition.
  function onMove(e: ReactPointerEvent<HTMLElement>): void {
    if (e.pointerType !== 'mouse' || !poster.current) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    poster.current.style.setProperty('--ry', `${(-8 + x * 14).toFixed(2)}deg`)
    poster.current.style.setProperty('--rx', `${(3 - y * 10).toFixed(2)}deg`)
  }
  function onLeave(): void {
    poster.current?.style.removeProperty('--ry')
    poster.current?.style.removeProperty('--rx')
  }
  return (
    <section key={c.title} aria-labelledby="h-continue" className="feature" onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="feature__art" aria-hidden="true" style={{ background: c.posterUrl ? undefined : c.gradient, backgroundImage: c.posterUrl ? art : undefined }} />
      <div className="feature__copy">
        <span className="feature__kicker">
          <SyncDots />
          Continue together
        </span>
        <h1 id="h-continue" className="feature__title">
          {/* Spaces between the words (not inside them) so the title can still wrap. */}
          {c.title.split(' ').flatMap((word, i) => [
            i > 0 ? ' ' : null,
            <span key={i} style={{ '--w': i } as CSSProperties}>
              {word}
            </span>
          ])}
        </h1>
        <p className="feature__sub">{c.subtitle}</p>
        <div className="feature__progress">
          <div className="feature__track" role="progressbar" aria-label="Watched" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(c.progress * 100)}>
            <div className="feature__fill" style={{ width: `${Math.round(c.progress * 100)}%` }} />
          </div>
          <span className="small" style={{ color: 'rgba(239, 233, 222, 0.7)' }}>
            {c.leftLabel}
          </span>
        </div>
        <div className="feature__actions">
          <Button variant="primary" size="lg" onClick={p.onResume}>
            <Icon name="play" size={16} />
            Resume together
          </Button>
          <Button size="lg" style={{ padding: '0 20px' }} onClick={p.onInvite}>
            Invite friends
          </Button>
        </div>
      </div>
      <div className="feature__side">
        <div ref={poster} className="feature__poster" style={{ background: c.posterUrl ? `center/cover ${art}` : c.gradient }}>
          {c.posterUrl ? null : c.title}
        </div>
        {c.people.length > 0 ? (
          <div className="feature__people" aria-label="Watching with you">
            {c.people.map((person, i) => (
              <div key={person.id} className="feature__person" style={{ '--i': i } as CSSProperties}>
                <Avatar name={person.name} id={person.id} photoUrl={person.photoUrl} size={26} />
                <span>{person.name.split(' ')[0]}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}
