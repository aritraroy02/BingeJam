import { useEffect, useMemo, useRef, useState, type JSX } from 'react'
import { flushSync } from 'react-dom'
import type { User } from 'firebase/auth'
import { BRAND } from '@shared/brand'
import { signOut, useAuth } from '@/lib/auth'
import { recordStaffDevice, startDevicePresence, useMyBirthDate, useMyProfile, writePrivateProfile, type Profile } from '@/data'
import { useLiveShell } from '@/live/useLiveShell'
import { MOVIE_NIGHT, RIYA_DM, ROAD_TRIP } from '@/demo/sample'
import { useDemo } from '@/demo/useDemo'
import type { ShellData } from '@/shell'
import { Backdrop, useArtTint, type BackdropPreset } from '@/ui/Backdrop'
import { Intro } from '@/ui/Intro'
import { LogoMark } from '@/ui/Icon'
import { Button } from '@/ui/primitives'
import { EditProfileDialog, PhotoViewer, ProfileDialog } from '@/ui/ProfileDialogs'
import { RailNav, SideNav, type Tab } from '@/ui/Nav'
import { Home, type TrendingKind } from '@/screens/Home'
import { SignIn } from '@/screens/SignIn'
import { Chats } from '@/screens/Chats'
import { Room } from '@/screens/Room'
import { AddToBrowser } from '@/screens/AddToBrowser'
import { Settings } from '@/screens/Settings'
import { Friends } from '@/screens/Friends'
import { Watchlist } from '@/screens/Watchlist'
import { AppReports } from '@/screens/AppReports'
import { useStaffRole } from '@/data/appReports'
import { setCrashScreen } from '@/data/crashReports'
import { ProfileSetup } from '@/screens/ProfileSetup'
import { MiniRoom } from '@/screens/MiniRoom'
import { Alerts, ConnectionBanner } from '@/ui/Alerts'
import { UpdateBar } from '@/ui/UpdateBar'

const params = new URLSearchParams(window.location.search)
const DEMO = params.get('demo') === '1'

/**
 * Where the app opens (`?screen=`, set by BJ_SCREEN for snapshots): home, chats (1:1 with Riya in
 * demo mode), group (Movie Night), channel (its #off-topic), voice (its Gaming voice channel; stream = watching
 * Riya's share there, golive = the share picker open),
 * solo (a group with just you), room, roomchat (in the room, its chat open), watchlist, browser (Add to browser), settings, friends.
 */
type View =
  | { tab: 'home' }
  | { tab: 'chats'; room: boolean }
  | { tab: 'watchlist' }
  | { tab: 'friends' }
  | { tab: 'settings'; browser: boolean; reports?: boolean }

function initialView(): { view: View; chatId: string | null; joinRoom: boolean; channelId?: string } {
  const screen = params.get('screen')
  switch (screen) {
    case 'chats':
      return { view: { tab: 'chats', room: false }, chatId: DEMO ? RIYA_DM : null, joinRoom: false }
    case 'group':
      return { view: { tab: 'chats', room: false }, chatId: DEMO ? MOVIE_NIGHT : null, joinRoom: false }
    case 'channel':
    case 'voice':
    case 'stream':
    case 'golive':
      return { view: { tab: 'chats', room: false }, chatId: DEMO ? MOVIE_NIGHT : null, joinRoom: false, channelId: screen === 'channel' ? 'off-topic' : 'gaming' }
    case 'solo':
      return { view: { tab: 'chats', room: false }, chatId: DEMO ? ROAD_TRIP : null, joinRoom: false }
    case 'room':
      return { view: { tab: 'chats', room: true }, chatId: DEMO ? MOVIE_NIGHT : null, joinRoom: true }
    case 'roomchat':
      return { view: { tab: 'chats', room: false }, chatId: DEMO ? MOVIE_NIGHT : null, joinRoom: true }
    case 'friends':
    case 'watchlist':
      return { view: { tab: screen }, chatId: null, joinRoom: false }
    case 'settings':
    case 'browser':
      return { view: { tab: 'settings', browser: screen === 'browser' }, chatId: null, joinRoom: false }
    default:
      return { view: { tab: 'home' }, chatId: null, joinRoom: false }
  }
}

const START = initialView()

/** First-time "Start a room with …" hint: shown until dismissed once (per PC). */
const TIP_KEY = 'bj.tip.startRoom.dismissed'
function tipDismissed(): boolean {
  if (DEMO) return false
  try {
    return localStorage.getItem(TIP_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * The launch intro plays over the app while it loads underneath. Not in the mini player, snapshots
 * (`intro=0`) or demo deep links (`screen=`), which want the screen at once.
 */
const SHOW_INTRO = params.get('intro') !== '0' && !params.get('screen')

export function App(): JSX.Element {
  const [intro, setIntro] = useState(SHOW_INTRO)
  if (params.get('mini') === '1') return <MiniRoom />
  return (
    <>
      <MainApp />
      {intro ? <Intro onDone={() => setIntro(false)} /> : null}
    </>
  )
}

/**
 * Runs [change] as a View Transition (the screen fades out and the next one rises in; motion.css).
 * Only for pointer navigation: shortcuts switch at once, and so does reduced motion.
 */
function withScreenTransition(change: () => void): void {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
  if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    change()
    return
  }
  doc.startViewTransition(() => flushSync(change))
}

function MainApp(): JSX.Element {
  const auth = useAuth()
  if (DEMO && params.get('screen') === 'setup') return <ProfileSetup needProfile needBirthDate suggestedName="Aritra" onSignOut={() => undefined} />
  if (DEMO) return <DemoShell />
  if (auth.state === 'loading') return <Splash />
  if (auth.state === 'signedOut') return <SignIn />
  return <ProfileGate user={auth.user} />
}

/** Which channel is open in each group (#general until another is picked), for this window's life. */
function useChannelPick(chatId: string | null): [string | null, (id: string, forChat?: string) => void] {
  const [picks, setPicks] = useState<Record<string, string>>(() => (START.channelId && START.chatId ? { [START.chatId]: START.channelId } : {}))
  return [
    chatId ? picks[chatId] ?? 'general' : null,
    (id, forChat) => {
      const chat = forChat ?? chatId
      if (chat) setPicks((m) => ({ ...m, [chat]: id }))
    }
  ]
}

function DemoShell(): JSX.Element {
  const [chatId, setChatId] = useState<string | null>(START.chatId)
  const [channelId, setChannelId] = useChannelPick(chatId)
  const [trendingKind, setTrendingKind] = useState<TrendingKind>('movies')
  const [profileUid, setProfileUid] = useState<string | null>(null)
  return (
    <Shell
      data={useDemo(profileUid)}
      chatId={chatId}
      onChatId={setChatId}
      channelId={channelId}
      onChannelId={setChannelId}
      trendingKind={trendingKind}
      onTrendingKind={setTrendingKind}
      profileUid={profileUid}
      onProfileUid={setProfileUid}
    />
  )
}

/**
 * Signed in: this PC shows online to friends (presence/{uid}/devices, PLAN.md), and the account
 * needs a username and a date of birth (18+, like the phone since 0.7.0) before the main screens.
 */
function ProfileGate({ user }: { user: User }): JSX.Element {
  const profile = useMyProfile()
  const birthDate = useMyBirthDate()
  const stopPresence = useRef<() => Promise<void>>(async () => undefined)

  useEffect(() => {
    const stop = startDevicePresence(user.uid)
    stopPresence.current = stop
    // Android writes users_private on every sign-in (email, provider); best effort.
    void writePrivateProfile()
    // This PC in App reports' device list (owner and developers only).
    void recordStaffDevice(user.uid)
    return () => void stop()
  }, [user.uid])

  const signOutNow = (): void =>
    void (async () => {
      await stopPresence.current()
      await signOut()
    })()

  if (profile.state === 'loading' || (profile.state === 'ready' && birthDate.state === 'loading')) return <Splash />
  if (profile.state === 'error') return <ProfileError onSignOut={signOutNow} />
  if (profile.state === 'missing' || birthDate.state === 'missing')
    return (
      <ProfileSetup
        needProfile={profile.state === 'missing'}
        needBirthDate={birthDate.state !== 'set'}
        suggestedName={user.displayName ?? ''}
        onSignOut={signOutNow}
      />
    )
  return <LiveShell profile={profile.profile} stopPresence={() => stopPresence.current()} />
}

function LiveShell({ profile, stopPresence }: { profile: Profile; stopPresence: () => Promise<void> }): JSX.Element {
  const [version, setVersion] = useState('')
  const [chatId, setChatId] = useState<string | null>(START.chatId)
  const [channelId, setChannelId] = useChannelPick(chatId)
  const [trendingKind, setTrendingKind] = useState<TrendingKind>('movies')
  const [profileUid, setProfileUid] = useState<string | null>(null)
  useEffect(() => {
    void window.bingejam.version().then(setVersion)
  }, [])
  const data = useLiveShell({ profile, chatId, channelId, trendingKind, version, stopPresence, profileUid })
  return (
    <Shell
      data={data}
      chatId={chatId}
      onChatId={setChatId}
      channelId={channelId}
      onChannelId={setChannelId}
      trendingKind={trendingKind}
      onTrendingKind={setTrendingKind}
      profileUid={profileUid}
      onProfileUid={setProfileUid}
    />
  )
}

function ProfileError({ onSignOut }: { onSignOut: () => void }): JSX.Element {
  return (
    <div className="loading-screen" style={{ flexDirection: 'column', gap: 14 }}>
      <Backdrop preset="calm" />
      <div className="drag-strip" />
      <p style={{ position: 'relative', zIndex: 1, margin: 0, fontSize: 15 }}>Couldn&apos;t load your profile. Check your connection.</p>
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', gap: 10 }}>
        <Button variant="primary" onClick={() => window.location.reload()}>
          Try again
        </Button>
        <Button variant="ghost" onClick={onSignOut}>
          Sign out
        </Button>
      </div>
    </div>
  )
}

interface ShellProps {
  data: ShellData
  chatId: string | null
  onChatId: (id: string | null) => void
  /** The open group's channel ("general" = the group chat); null when no chat is open. */
  channelId: string | null
  /** Picks [id] in the open chat, or in [forChat]. */
  onChannelId: (id: string, forChat?: string) => void
  trendingKind: TrendingKind
  onTrendingKind: (kind: TrendingKind) => void
  /** Whose profile dialog is open (null = none). */
  profileUid: string | null
  onProfileUid: (uid: string | null) => void
}

function Shell({
  data,
  chatId,
  onChatId: setChatId,
  channelId,
  onChannelId: setChannelId,
  trendingKind,
  onTrendingKind: setTrendingKind,
  profileUid,
  onProfileUid
}: ShellProps): JSX.Element {
  const [view, setView] = useState<View>(START.view)
  const [tipOff, setTipOff] = useState(tipDismissed)
  const [editing, setEditing] = useState(false)
  const [viewingMyPhoto, setViewingMyPhoto] = useState(false)
  const act = data.act

  // `?screen=room`: join the demo room once on start.
  useEffect(() => {
    if (START.joinRoom && START.chatId) act.joinRoom(START.chatId)
  }, [])

  const tab: Tab = view.tab
  const wideNav = useWideNav()
  const staffRole = useStaffRole()
  const savedKeys = useMemo(() => new Set((data.watchlist ?? []).map((w) => w.key)), [data.watchlist])
  const header = chatId ? data.header(chatId) : null
  const inRoom = view.tab === 'chats' && view.room

  // Crash reports say which screen was open.
  useEffect(() => setCrashScreen(view.tab === 'chats' && view.room ? 'room' : view.tab), [view])

  // Read receipts: which chat is on screen.
  useEffect(() => {
    act.viewing?.(view.tab === 'chats' && !view.room ? chatId : null)
  }, [view, chatId])

  // A room that failed to open, or ended, closes back to its chat (real accounts only).
  useEffect(() => {
    if (inRoom && data.roomStarting === false && !data.room) setView({ tab: 'chats', room: false })
  }, [inRoom, data.roomStarting, data.room])

  // Notification clicks and invite links ask for a screen.
  useEffect(() => {
    const r = data.navRequest
    if (!r) return
    if (r.to === 'room') {
      if (r.chatId) setChatId(r.chatId)
      setView({ tab: 'chats', room: true })
    } else if (r.to === 'chat') {
      if (r.chatId) setChatId(r.chatId)
      setView({ tab: 'chats', room: false })
    } else setView({ tab: r.to })
  }, [data.navRequest?.id])

  // In-app shortcuts: Ctrl+K search, Ctrl+N new room, Ctrl+1…5 tabs, Ctrl+, Settings.
  useEffect(() => {
    const TABS: Tab[] = ['home', 'chats', 'watchlist', 'friends', 'settings']
    const onKey = (e: KeyboardEvent): void => {
      if (!e.ctrlKey || e.altKey || e.metaKey) return
      const key = e.key.toLowerCase()
      if (key === 'k' && !e.shiftKey) {
        e.preventDefault()
        setView({ tab: 'home' })
        // After Home renders.
        setTimeout(() => document.getElementById('search')?.focus(), 0)
      } else if (key === 'n' && !e.shiftKey) {
        e.preventDefault()
        setView({ tab: 'chats', room: false })
      } else if (key === ',') {
        e.preventDefault()
        setView({ tab: 'settings', browser: false })
      } else if (!e.shiftKey && /^[1-5]$/.test(key)) {
        e.preventDefault()
        navigate(TABS[Number(key) - 1])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Toasts go away by themselves.
  useEffect(() => {
    if (!data.notice) return
    const t = setTimeout(() => act.dismissNotice?.(), 4_000)
    return () => clearTimeout(t)
  }, [data.notice])

  function navigate(next: Tab): void {
    // The rail's current tab takes you back up one level (room → its chat, Add to browser → Settings).
    if (next === 'chats') setView({ tab: 'chats', room: false })
    else if (next === 'settings') setView({ tab: 'settings', browser: false })
    else setView({ tab: next })
  }
  function openChat(id: string): void {
    setChatId(id)
    setView({ tab: 'chats', room: false })
  }
  function openRoom(id: string, start: boolean): void {
    if (start) act.startRoom(id)
    else act.joinRoom(id)
    setChatId(id)
    setView({ tab: 'chats', room: true })
  }

  const backdrop: BackdropPreset =
    view.tab === 'home'
      ? 'home'
      : view.tab === 'chats'
        ? view.room
          ? 'room'
          : header?.kind === 'group'
            ? 'group'
            : 'chat'
        : view.tab === 'settings' && view.browser
          ? 'browser'
          : 'calm'

  // The open group's channels; a text channel other than #general has its own messages.
  const channels = chatId && header?.kind === 'group' ? data.channels?.(chatId) ?? null : null
  const inChannel = channels !== null && channelId !== null && channelId !== 'general' && channels.text.some((c) => c.id === channelId)

  /** The sidebar's voice panel: back to the voice channel (or room) we're talking in. */
  function openVoice(): void {
    const t = data.voice?.target
    if (!t) return
    if (t.kind === 'channel') {
      setChatId(t.chatId)
      setChannelId(t.channelId, t.chatId)
      setView({ tab: 'chats', room: false })
    } else if (t.chatId) {
      setChatId(t.chatId)
      setView({ tab: 'chats', room: true })
    } else setView({ tab: 'chats', room: true })
  }

  /** The sidebar's room card: back to the room this PC is in. */
  function openCurrentRoom(): void {
    const id = data.room?.chatId
    if (id && !id.startsWith('room:')) setChatId(id)
    setView({ tab: 'chats', room: true })
  }
  const roomDock =
    data.room && !inRoom
      ? {
          name: data.chats?.find((c) => c.chatId === data.room?.chatId)?.name ?? data.room.context.replace(/^Room with /, '').split(' · ')[0],
          title: data.room.title,
          alone: !data.room.members.some((m) => !m.isMe && m.online !== false)
        }
      : null

  // The light in the room: Home is lit by the artwork you're watching together; a room by its title.
  const cont = data.home.continueWatching
  const artTint = useArtTint(view.tab === 'home' ? cont?.posterUrl : null, view.tab === 'home' ? cont?.gradient : null)

  const nav = {
    current: tab,
    onNavigate: (next: Tab) => withScreenTransition(() => navigate(next)),
    badges: data.badges,
    me: data.me,
    extension: data.settings.extension,
    onStatus: act.status?.set,
    onShareActivity: act.status?.shareActivity,
    voice: data.voice ?? null,
    voiceActions: act.voice
      ? { open: openVoice, toggleMute: act.voice.toggleMute, toggleDeafen: act.voice.toggleDeafen, leave: act.voice.leave }
      : undefined,
    room: roomDock,
    roomActions: { open: openCurrentRoom, leave: () => act.leaveRoom() },
    onEditProfile: () => setEditing(true)
  }

  let screen: JSX.Element
  switch (view.tab) {
    case 'home':
      screen = (
        <Home
          data={data.home}
          trendingKind={trendingKind}
          onTrendingKind={setTrendingKind}
          onNewRoom={() => navigate('chats')}
          onJoinLiveRoom={() => data.home.liveRoom && openRoom(data.home.liveRoom.chatId, false)}
          onResume={() => navigate('chats')}
          onInvite={() => navigate('friends')}
          onOpenTitle={(item) => (act.openTitle ? act.openTitle(item) : navigate('chats'))}
          onFriendAction={(f) => (act.friendAction ? act.friendAction(f) : navigate('chats'))}
          saved={savedKeys}
          onToggleSave={act.toggleWatchlist}
        />
      )
      break
    case 'watchlist':
      screen = (
        <Watchlist
          items={data.watchlist}
          onOpen={(item) => (act.openTitle ? act.openTitle(item) : undefined)}
          onToggleSave={act.toggleWatchlist}
        />
      )
      break
    case 'chats':
      screen = inRoom ? (
        <Room
          room={data.room}
          chatName={header?.name ?? 'Room'}
          messages={data.roomChat}
          onSendChat={act.room.send}
          onTogglePlay={act.room.togglePlay}
          onSeekBy={act.room.seekBy}
          onSeekTo={act.room.seekTo}
          onSubtitles={act.room.subtitles}
          onWaitForBuffering={act.room.waitForBuffering}
          onSyncAllToMe={act.room.syncAllToMe}
          onInvite={act.room.invite}
          onShowPlayer={() => {
            // Not linked to a browser yet: the button says "Add to browser".
            if (!data.settings.extension.connected && data.roomStarting !== undefined) setView({ tab: 'settings', browser: true })
            else act.room.showPlayer()
          }}
          onPing={(uid) => data.room?.chatId && act.ping(data.room.chatId, uid)}
          onToggleMute={act.room.toggleMute}
          onJoinVoice={act.room.joinVoice}
          onToggleMini={act.room.toggleMini}
          miniOpen={data.miniOpen === true}
          onReact={act.room.react}
          onOpenTitle={act.room.openTitle}
          onLeave={() => {
            act.leaveRoom()
            setView({ tab: 'chats', room: false })
          }}
        />
      ) : (
        <Chats
          chats={data.chats}
          selectedChatId={chatId}
          header={header}
          messages={chatId ? (inChannel && channelId ? data.channelMessages?.(chatId, channelId) ?? null : data.messages(chatId)) : null}
          members={chatId ? data.members(chatId) : null}
          friends={data.friendPeople}
          showStartRoomTip={!tipOff}
          onSelectChat={setChatId}
          onSend={(text) => {
            if (!chatId) return
            if (inChannel && channelId && act.channels) act.channels.send(chatId, channelId, text)
            else act.send(chatId, text)
          }}
          onTyping={(typing) => chatId && !inChannel && act.typing(chatId, typing)}
          channels={channels}
          channelId={channelId}
          voice={data.voice ?? null}
          onSelectChannel={setChannelId}
          onCloseChat={() => setChatId(null)}
          onCreateChannel={(name, kind) => chatId && act.channels?.create(chatId, name, kind)}
          onRenameChannel={(id, name, kind) => chatId && act.channels?.rename(chatId, id, name, kind)}
          onDeleteChannel={(id) => {
            if (!chatId) return
            act.channels?.remove(chatId, id)
            if (id === channelId) setChannelId('general')
          }}
          onSetChannelStatus={(id, text) => chatId && act.channels?.setStatus(chatId, id, text)}
          onJoinVoice={(id) => chatId && act.voice?.joinChannel(chatId, id)}
          onLeaveVoice={() => act.voice?.leave()}
          onToggleMute={() => act.voice?.toggleMute()}
          onToggleDeafen={() => act.voice?.toggleDeafen()}
          voiceMedia={data.voiceMedia}
          share={
            act.voice?.listSources && act.voice.startShare && act.voice.stopShare && act.voice.watch && act.voice.stopWatching
              ? {
                  listSources: act.voice.listSources,
                  start: act.voice.startShare,
                  stop: act.voice.stopShare,
                  watch: act.voice.watch,
                  stopWatching: act.voice.stopWatching
                }
              : undefined
          }
          onAttach={() => undefined}
          onStartRoom={() => chatId && openRoom(chatId, true)}
          onJoinRoom={() => chatId && openRoom(chatId, false)}
          onLeaveRoom={() => act.leaveRoom()}
          onPing={(uid) => chatId && act.ping(chatId, uid)}
          onRename={(name) => chatId && act.rename(chatId, name)}
          onNewGroup={(name, ids) => {
            void Promise.resolve(act.newGroup(name, ids)).then((id) => id && setChatId(id))
          }}
          onAddPeople={(ids) => chatId && act.addPeople(chatId, ids)}
          onDeleteChat={() => {
            if (!chatId) return
            act.deleteChat(chatId)
            setChatId(null)
          }}
          onBlock={() => {
            if (!chatId) return
            act.safety.block(chatId)
            setChatId(null)
          }}
          onBlockGroup={() => {
            if (!chatId) return
            act.safety.blockGroup(chatId)
            setChatId(null)
          }}
          onReport={(reason, details, block) => {
            if (!chatId) return
            act.safety.report(chatId, reason, details, block)
            if (block) setChatId(null)
          }}
          onOpenProfile={onProfileUid}
          onSetAdmin={(uid, admin) => chatId && act.groups.setAdmin(chatId, uid, admin)}
          onRemoveMember={(uid) => chatId && act.groups.remove(chatId, uid)}
          onGroupSettings={(send, editInfo) => chatId && act.groups.settings(chatId, send, editInfo)}
          invited={data.invited}
          onForward={act.messages.forward}
          onDeleteForMe={(id) => chatId && act.messages.deleteForMe(chatId, id)}
          onDeleteForEveryone={(id) => chatId && act.messages.deleteForEveryone(chatId, id)}
          onDismissStartRoomTip={() => {
            setTipOff(true)
            try {
              localStorage.setItem(TIP_KEY, '1')
            } catch {
              // Private storage off: the hint just shows again next time.
            }
          }}
        />
      )
      break
    case 'friends':
      screen = (
        <Friends
          data={data.friends}
          invite={data.invite}
          onCopyInvite={act.invite.copy}
          onResetInvite={act.invite.reset}
          onFriendAction={(f) => (act.friendAction ? act.friendAction(f) : navigate('chats'))}
          onMessage={(f) => {
            const chat = data.chats?.find((c) => c.kind === 'dm' && c.people[0]?.id === f.id)
            if (chat) openChat(chat.chatId)
            else if (act.dmWith) openChat(act.dmWith(f.id))
            else navigate('chats')
          }}
          onAddFriend={act.friends.add}
          onAccept={act.friends.accept}
          onDecline={act.friends.decline}
          onCancelRequest={act.friends.cancel}
          onUnblockUser={act.safety.unblockUser}
          onUnblockGroup={act.safety.unblockGroup}
          onOpenProfile={onProfileUid}
        />
      )
      break
    case 'settings':
      screen = view.reports ? (
        <AppReports onBack={() => setView({ tab: 'settings', browser: false })} onNotice={(t) => act.showNotice?.(t)} />
      ) : view.browser ? (
        <AddToBrowser setup={data.browser} onAddTo={act.addToBrowser} onBack={() => setView({ tab: 'settings', browser: false })} />
      ) : (
        <Settings
          settings={data.settings}
          onSignOut={act.settings.signOut}
          onOpenBrowserSetup={() => setView({ tab: 'settings', browser: true })}
          onInputDevice={act.settings.inputDevice}
          onOutputDevice={act.settings.outputDevice}
          onPushToTalkKey={act.settings.pushToTalkKey}
          onStartWithWindows={act.settings.startWithWindows}
          onEditProfile={() => setEditing(true)}
          onOpenAppReports={staffRole ? () => setView({ tab: 'settings', browser: false, reports: true }) : undefined}
          onViewPhoto={() => setViewingMyPhoto(true)}
          prefs={data.prefs}
          preferences={act.preferences}
          update={data.update}
          onCheckUpdate={act.update?.check}
          onInstallUpdate={act.update?.install}
        />
      )
      break
  }

  return (
    <div className="app">
      <Backdrop preset={backdrop} tint={view.tab === 'home' ? artTint : null} />
      <div className="drag-strip" />
      {wideNav ? <SideNav {...nav} /> : <RailNav {...nav} />}
      {screen}
      <ProfileDialog
        profile={profileUid ? data.profile : null}
        onClose={() => onProfileUid(null)}
        onMessage={(uid) => {
          onProfileUid(null)
          const chat = data.chats?.find((c) => c.kind === 'dm' && c.people[0]?.id === uid)
          if (chat) openChat(chat.chatId)
          else if (act.dmWith) openChat(act.dmWith(uid))
        }}
        onAdd={act.profile.add}
        onAccept={act.profile.accept}
        onCancelRequest={act.profile.cancel}
        onUnblock={act.profile.unblock}
        onUnfriend={act.profile.unfriend}
        onBlock={act.profile.block}
        onReport={act.profile.report}
      />
      <EditProfileDialog
        open={editing}
        initial={{ name: data.me.name, username: data.me.username, bio: data.settings.account.bio ?? '', birthDate: data.myBirthDate ?? '' }}
        photoUrl={data.me.photoUrl}
        busy={data.profileBusy === true}
        onClose={() => setEditing(false)}
        onSave={(values) => void act.editProfile.save(values).then((ok) => ok && setEditing(false))}
        onPickPhoto={act.editProfile.pickPhoto}
        onRemovePhoto={act.editProfile.removePhoto}
      />
      <PhotoViewer photoUrl={viewingMyPhoto ? data.me.photoUrl : null} name={data.me.name} onClose={() => setViewingMyPhoto(false)} />
      {data.alerts && act.alerts ? (
        <Alerts
          invites={data.alerts.invites}
          joins={data.alerts.joins}
          onJoin={act.alerts.join}
          onDeclineInvite={act.alerts.declineInvite}
          onLetIn={act.alerts.letIn}
          onDeclineJoin={act.alerts.declineJoin}
        />
      ) : null}
      <ConnectionBanner state={data.connection ?? 'online'} />
      {data.update && act.update ? <UpdateBar state={data.update} onInstall={act.update.install} /> : null}
      {data.notice ? (
        <div role="status" className="glass glass--strong toast" onClick={() => act.dismissNotice?.()}>
          {data.notice}
        </div>
      ) : null}
    </div>
  )
}

function Splash(): JSX.Element {
  return (
    <div className="loading-screen">
      <Backdrop preset="home" />
      <div className="drag-strip" />
      <div className="logo-tile rise" style={{ width: 72, height: 72, borderRadius: 22, position: 'relative', zIndex: 1 }} aria-label={BRAND.name}>
        <LogoMark size={44} />
      </div>
    </div>
  )
}

/** The full sidebar on every screen when there's room for it; the icon rail on narrow windows. */
function useWideNav(): boolean {
  const query = '(min-width: 1280px)'
  const [wide, setWide] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = (): void => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide
}
