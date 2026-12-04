# CLAUDE.md: Sync it

Android watch-party app: each person plays the same movie in the official Netflix or JioHotstar
app on their own phone, and Sync it keeps play/pause/position in sync through Android
MediaSession. Only control events are synced, never video or audio.

**PC app 0.1.0 released 2026-11-22 (user's go-ahead):** first Windows installer, `npm run dist:win` in desktop/
(electron-builder NSIS, per user, unsigned, installs into `%LOCALAPPDATA%\Programs\BingeJam` via build/installer.nsh),
published as GitHub release `pc-v0.1.0` on aritraroy02/sync-it-releases (not "latest"; the relay's phone update
check only reads `v` tags). Website (deployed): "Download for Windows" on Home (first on Windows, a quiet link on
Android) and on /join pages, `web/download.js` `PC_VERSION`. No auto-update in the PC app yet (electron-updater
was approved 2026-11-14 but isn't built): new PC versions need a new release + `PC_VERSION` bump + hosting deploy.

**Unreleased (2026-11-22): Go Live (screen share) in PC voice channels.** Peer to peer (WebRTC), set-up through the
voice relay (`signal`, `live`, `GET /ice` with optional Cloudflare TURN secrets `TURN_KEY_ID`/`TURN_KEY_API_TOKEN`),
rule `groupVoice/…/live`. Picker of screens/app windows (Netflix/Prime/JioHotstar windows blocked), quality
720p30…4K60, share sound without the call (`restrictOwnAudio`, checked in Electron). See PLAN.md "Screen share in
voice channels". Relay tests 12, rules emulator 59, desktop tests 195. **Rules and relay deployed 2026-11-23**
(user's go-ahead; relay version c1e49904; TURN secrets not set yet). **PC 0.1.1 released 2026-11-23** (`pc-v0.1.1`,
not latest; the website `PC_VERSION` bump was handed to the session that owns web/). Two-PC test: V9-V16.
**Bug found right after (2026-11-23): every chat showed the first opened chat's messages** (0.1.0 and 0.1.1):
`useLiveMany` keyed listeners by name ("msgs") only, so a new chat with the same names kept the old listener.
Fixed in `data/live.ts` + `data/liveDiff.ts` (listener = key + path; values filtered to the current path; 5 tests).
**PC 0.1.2 published 2026-11-23** (`pc-v0.1.2`, not latest, user's go-ahead) and installed on the main PC. The
website (web/download.js `PC_VERSION` + fallback hrefs) now points at **0.1.4** (PC 0.1.4 = the pulled channels/voice/Go Live
polish, published 2026-11-23, reaches 0.1.3 installs as an in-app update; not installed on the main PC by the user's wish); **hosting deployed 2026-11-23** (user's
go-ahead) together with the website session's unslop pass (one main action per device: PC button on computers,
store badge on Android).

**Unreleased (2026-11-25, PC):** Streams tab removed (screen share lives in voice channels); sidebar "In a room ·
Back to room · Leave" card + the chat's room card says "You're in the room" with Open room / Leave (End room when
alone); **Spotify activity**: `src/main/music.ts` keeps a PowerShell helper (`musicScript.ts`) reading Windows media
sessions every 3 s, Spotify's only, → devices/{id}/activity app `spotify` (no rules change); a running game hides the
song; friends get no Jam button for PC music (`onComputer` in parse.ts / phone `Activity.onComputer`, phone code
unreleased). web/privacy.html has a PC section (hosting not deployed).

**Unreleased (2026-11-25, phone parity with the PC, user's ask "everything, channels too"):** group chats have a
"# general ▾" switcher + channel sheet (`ui/channels/ChannelsSheet.kt`; admins add/rename/delete), text channels via
`GroupChannels` (core) / `FirebaseGroupChannels` (same paths as the PC), voice channels (`VoiceChannelScreen.kt`,
`GroupVoicePresence` writes groupVoice entries; voice engine joins `g/<gid>/<cid>`, reads hello server/edge, pings,
LIVE flags, screen-share signals), a "Voice connected · <city> · N ms" bar, **watching a PC's Go Live** with WebRTC
(`voice/ScreenShareViewer.kt`, dependency `io.github.webrtc-sdk:android:144.7559.15` approved by the user; APK now
ARM-only via abiFilters). Profile: status Online / Do not disturb / Invisible (DND = this phone's
presence/devices/{id} entry with status dnd + silent pop-ups) and "What friends see" from our own presence. App
reports: `staffDevices/{uid}/{deviceId}` {kind, name, os, app, at} written by phones and PCs, readable by owner and
developers (developers now get the Users tab without emails); emulator: 14 + 59 cases pass. **Deployed 2026-11-25
(user's go-ahead): database rules, hosting (privacy + PC 0.1.7 links). PC 0.1.7 published** (`pc-v0.1.7`, not latest;
profile card, Spotify, room card, device record; not installed on the main PC by the user's wish). Phone 0.7.2
(versionCode 21) built and saved to the Desktop as BingeJam-0.7.2.apk; not uploaded to Indus. Manual checks: RUN_ON_MY_MACHINE.md P1-P10.

**Unreleased (2026-11-25, phone redesign, user's "do it" on design/phone-app + design/phone-chat):** tab labels; in-room
bar shows title + position; Chats: Watching now strip, All/Unread/Groups/Live chips, inline invites, "New chat" button,
group search; DM: pinned activity with Ask to join, Watch together button by the box, "Seen" (rule: a friend may read
dmReads/{uid}/{friend}, emulator 8 cases), quote + 3-button message sheet; group channel strip; room = one screen
(hero, people strip with offsets, chat; People and sync sheet); full-screen countdown; Home: live room hero, Friends
watching, title search (relay GET /search, TMDB multi + IN providers, KV search:v1:<q>); friend profile Ask to join +
Watched together; Watchlist filters. **Database rules and relay (search, version 64740717) deployed 2026-11-25**
(wrangler signed in again on the main machine). Phone 0.7.3 (versionCode 22)
built and saved to the Desktop as BingeJam-0.7.3.apk; not uploaded to Indus.

**Unreleased (2026-12-04, PC redesign, user's ask "redesign the desktop app … with animation … and a cool startup
sound"):** "house lights down" look in `styles/motion.css` (imported last): the backdrop is lit by the artwork in focus
(`ui/Backdrop.tsx` `useArtTint` reads the poster's main colour) plus film grain; one sliding nav highlight
(`NavItems` in `ui/Nav.tsx`); screen changes as View Transitions (pointer only, `withScreenTransition` in App.tsx);
Home's Continue card is a cinematic feature (blurred artwork light, title word by word, poster tilting to the pointer);
poster pointer light; the room is a projector-lit screen (beam breathes while playing, play/pause pop, reactions float
up); voice tiles step in. **Launch intro "Movie night"** (the user's illustrated canvas splash, ported to
`ui/introScene.ts`: viewer walks in, sits, clicks the remote, TV glows red, camera pushes into our real logo; Inter;
room drawn past its edges for any window shape) played by `ui/Intro.tsx` (full ~6.5 s once a day, quick ~1 s after
from t=5.2; click/key skips; waits while the window is hidden in the tray; skipped for `screen=`/snapshots via
`intro=0`; reduced motion = still last frame) with a **synthesised startup sound** `ui/startupSound.ts` on the same
beats (footsteps, cushion, remote click, TV on, two notes into unison, swell; Settings → Appearance → Startup sound,
with Play). Reduced motion keeps fades only. **Voice join/leave sounds** `ui/voiceCues.ts` (join =
rising G-major bells, leave = falling fifth "bye-bye"; ours on connect/hang-up, quieter for friends joining/leaving our
call, none while deafened, a reconnect within 1.5 s is quiet; through the chosen speakers; Settings → Voice → Join and
leave sounds, with previews), wired in `live/useVoice.ts`. Version 0.1.8 in package.json (released without the Movie night intro). **PC 0.1.9** (package.json) = the Movie night intro + its sound; build and publish `pc-v0.1.9` on the main PC; 0.1.8 installs get it through the in-app updater; the website stays on 0.1.8 (user: the intro is for the desktop app only, not the website). **PC 0.1.10** (package.json; user: "I can't see the person walking", even on a first launch): the full scene now plays on every launch (no once-a-day quick version; 0.1.8's `bj.introDay` mark had made 0.1.9 skip it), the scene clock advances only with painted frames (≤ 1/20 s per frame, so a busy start pauses instead of skipping the walk; the sound starts on the first painted frame), and reduced motion (Windows Animation effects off) plays the walk/sit/TV without the camera push (`createIntroScene(el, { push: false })`, ends at 5.2 s). Typecheck, 214 tests, build
pass; run in real Electron 45 under xvfb (intro, screens, sounds recorded), not yet on Windows. **PC 0.1.8 release:
build on the main PC** (needs the real firebase-config.json and desktop/build/, which aren't in git). Website (web/download.js
`PC_VERSION` + fallback hrefs in index/join/add.html) already points at 0.1.8: **deploy hosting only after the pc-v0.1.8
release exists**, or the Download button 404s.

**PC 0.1.11 published 2026-12-04 (user's go-ahead), installed on the main PC:** fixes the app sticking on the logo
after a network blip. Firebase saves `firebase:previous_websocket_failure` after one failed WebSocket and then long-polls
with <script> tags, which our CSP (script-src 'self') blocks, so it never connected; `forceWebSockets()` in
`lib/firebase.ts` keeps it on WebSockets (checked in Electron with the marker planted: fixed build connects and clears
it, unfixed build hangs). Users already stuck can't see the update bar (Splash): they install 0.1.11 by hand, or clear
the marker. **Website points at 0.1.11, hosting deployed 2026-12-04** (user's yes; the live site had been on 0.1.10
from an uncommitted deploy, otherwise identical to web/). This PC's git can't always reach GitHub (route drops); `git fetch --ipv4`
or a retry works.

**PC in-app updates (2026-11-23, published as PC 0.1.3, `pc-v0.1.3`, user's go-ahead):** `src/main/updater.ts` checks the releases
repo 15 s after start, every hour and on window focus after 15 min (was 6 h in 0.1.3/0.1.4) (GitHub API, newest `pc-vX.Y.Z` with `BingeJam-Setup-X.Y.Z.exe`; phone `v` tags
ignored; `src/shared/update.ts` + tests), downloads the installer in the background with `net.fetch` to
%TEMP%\BingeJam-update, checks size + SHA-256 (GitHub asset digest, else the "SHA-256:" line in the notes), then a
"A new version of BingeJam is available X · N% · Update · Later" bar from the moment it's found (**PC 0.1.5**, published
2026-11-23, user's ask; website points at 0.1.5; 0.1.3/0.1.4 show it only once downloaded, as "is ready · Restart to update"); Update installs at once or as
soon as the download is checked; Settings → About the same. The installer runs with `/S --force-run`: silent,
per user, no browser, no SmartScreen (no download mark), the app reopens. Tested end to end on the main PC: installed
0.1.3 + a local feed (`BJ_UPDATE_FEED` = JSON file, `BJ_UPDATE_DOWNLOADS` = allowed download prefix) updated itself to
a test 0.1.4 and reopened; 0.1.3 was put back. Releases must keep the tag/asset names and the SHA-256 line.
**People on 0.1.0-0.1.2 have no updater: they download 0.1.3 once by hand.**

**2026-11-22, shipped in PC 0.1.0: Discord-style channels + voice on the PC.** Every group gets a channel column on the PC
(it takes the chat list's place while the group is open; back arrow returns): text channels (#general = the old
group chat, which phones keep showing; more in `groupChannelMessages/{gid}/{cid}`) and voice channels (built-in
"General" = id `lounge`, more in `groups/{gid}/channels/{cid}` with kind voice; admins add/rename/delete). Who's in a
voice channel: `groupVoice/{gid}/{cid}/{uid}` (onDisconnect), call timer from the first one still in, "Set a channel
status" (`groupVoiceStatus`), unread marks (`groupChannelReads`). **PC voice engine** (`desktop/src/renderer/src/voice/`):
WebCodecs Opus 48 kHz mono, same wire format and relay as the phones, so PC↔phone works; also powers room voice on
the PC (was "comes soon"). "Voice connected" panel above the account card on every screen shows the voice server's
city and ping ("Mumbai · 28 ms"): the relay now sends `server` (the Durable Object's colo, from
cloudflare.com/cdn-cgi/trace) and `edge` in hello, answers text "ping" with "pong" (auto-response, doesn't wake
the DO), accepts the ID token as WebSocket subprotocol (`bingejam-voice`, browsers can't set headers) and serves
`/voice/g/<gid>/<cid>` (16 people; rooms stay 8). Rules checked in the emulator (55 cases), relay voice in a Node
harness (9), Opus/track reader/setSinkId checked inside Electron 45. **Database rules and relay deployed 2026-11-22**
(user's go-ahead; relay version 75cff3c4; wrangler is now signed in on the main machine). Next: a two-PC (and PC +
phone room voice) test, RUN_ON_MY_MACHINE.md V1-V8; the PC app with this code isn't installed or released yet.
Unslop skill installed at `~/.claude/skills/unslop`.

**Unreleased on main (2026-11-02):** "Play in JioHotstar" opens the host's exact title by its content ID;
WhatsApp-style in-room bar (timer, mute, Exit) over every other screen; DM long-press Copy / Forward / Delete
(for me / for everyone); "Watched X together" cards in DMs; **bottom tab bar** (Home, Chats, Add friends,
Settings; icons only, floating glass) with a new **Chats** list (newest first); Home lost the wordmark, the
"Watch party or jam" card (Start / Join with code) and the top-bar Friends/Settings icons (rooms now start from a
friend's sheet or an invite; trending movies on Home are planned). See PLAN.md "JioHotstar exact title",
"In-room bar", "DM message actions + watched together", "Bottom tabs + Chats". **Rules and relay for these were
deployed 2026-11-02** (user's go-ahead). Not yet tested on two phones; the user asked not to release yet.
Later the same day (also unreleased, relay deployed): Home = "Trending now" (TMDB via relay `/trending`: Movies /
Web series, genre and language chips, shimmer loader; see PLAN.md "Trending on Home"); tap a poster → sheet with
**Watch with friends** (room with the title's link, opens on Invite friends; host gets "Play in <app>") or **Watch
alone**. Exact links via relay `/watch-link` (Watchmode by TMDB ID), checked on the OPPO 2026-11-02: Netflix and
JioHotstar open and start the exact title; Prime Video opens the title's page (`app.primevideo.com/detail?gti=…`;
Prime has no public play link). Titles Watchmode doesn't know fall back to Netflix search / the app. Friends list
removed from Home; Chats has a friend search; bottom sheets hide the tab bar and close with a swipe down. Both test
phones (OPPO, Motorola) run this build (still labelled 0.6.6).

**Unreleased (2026-11-10): room cleanup, invite links, report/block.** The last one to leave a room deletes it
(`FirebaseSyncTransport.leaveRoom`: removes offline members, then `rooms/`, `previews/`, `chats/`, `reactions/` for
the code; `ChatRoomLinks` drops an empty dmRooms/groupRooms link); the relay cron `sweepRooms` deletes rooms with
nobody online for 15 min plus orphans (never DMs or group messages). Personal invite links
`https://WEB_HOST/add/<username>/<token>` (`core/config/FriendLinks.kt`, token in `users_private/{uid}/inviteToken`,
request field `via`): the relay's `acceptInvited` makes the friendship at once, `SocialSession` accepts as a fallback;
Invite screen with QR (zxing core) from Chats +, Friends and Profile, plus a one-time "Bring a friend" step after
setup; web/add.html. Report (reports/{uid}/{id}, write-once, console only, up to 5 messages of evidence) and block
from the DM menu and Group info; blocked groups in `blockedGroups/{uid}/{gid}` (rules stop re-adds and invites),
listed in Friends. Rules checked in the local emulator (30 cases) and the relay against it; scripts were in the
session scratchpad. **Needs deploying, with the user's go-ahead: database rules, relay (`npx wrangler deploy`),
hosting (add.html, privacy/delete-account pages).**

**Unreleased (2026-11-10): App reports.** Crash reports from every phone, no opt-in (disclosed in web/privacy.html):
`app/reports/CrashCatcher.kt` (uncaught crashes with cleaned stack + scrubbed own logcat lines; Android 11+ freezes
and native crashes from ApplicationExitInfo) → pending files → `CrashUploader` after sign-in. **End-to-end
encrypted** (`ReportCrypto`): AES-256-GCM per report, key wrapped with RSA-OAEP for every staff phone's Keystore key
(`staffKeys/{emailKey}/{keyId}`; private key needs fingerprint/face/screen lock, 5 min). The DB only sees `crashes/{id}`
= {v, iv, box, keys, at, uid}; nothing is uploaded until a staff key exists. Roles from the verified email: owner
hardcoded in the rules and relay (`OWNER_EMAIL` in wrangler.toml) = aritraditya.roy@gmail.com; developers in
`staff/{emailKey}`, added by the owner in the app. Settings → App reports (owner/devs only, unlock first): Crashes
(grouped by signature), Users (owner: everyone incl. email, device), Notify (relay POST /broadcast: everyone via FCM
topic `all`, or up to 20 picked people, owner only), Team (owner). Relay cron deletes crashes after 7 days.
Rules tested locally (36 cases), relay broadcast/retention tested against the emulator. **Needs deploying with the
user's go-ahead: rules, relay, hosting (privacy policy).**

**Desktop parity (2026-11-12, unreleased; desktop/ README has the run steps).** The PC app got the phone's
features: last-one-out room clean-up (`data/chatRooms.ts`), report/block people and groups (`data/safety.ts`,
chat menu, Friends lists), profile dialogs + photo viewer + Edit profile incl. photo upload through a main-process
pass-through (`relay:avatar` in `src/main/relayProxy.ts`), group admins/settings/Invited, message copy/forward/delete,
invite link + QR (`qrcode-generator`), Watchlist (sidebar + poster bookmarks) and owner App reports (Users, Notify,
Team; crash bodies stay phone-only). **Watchlist now lives in the account** (`watchlists/{uid}/{type_tmdbId}`,
owner-only; phone `FirebaseWatchlistStore` + AppContainer merge, cleared on sign-out). **PC crash reports** go into
`crashes/` with `v: 2` (RSA-OAEP SHA-1, Web Crypto) which the phone's `ReportCrypto` opens since this change, so they
are readable after the next phone release. Rules for watchlists and v2 need deploying. This laptop's Windows
Application Control blocks electron.exe, so the desktop app was typechecked/tested/built here but not run.

**Indus only (2026-11-04):** updates come only from the Indus (PhonePe) Appstore. Every build defaults to `-Pstore=indus` (no GitHub updater; `-Pstore=github` restores it). Listing: https://indusapp.store/qcsredto. Website buttons open that link (web/download.js) and computers see web/indus-qr.svg. `release.sh` uploads to Indus only (`GITHUB_RELEASE=1` adds a GitHub release). API (base `https://developer-api.phonepeappstore.com` per the docs; the old `developer-api.indusappstore.com` still answers; header `Authorization: O-Bearer <token>`; console is now developer.phonepeappstore.com → Tools & Resources): POST `/devtools/apk/upgrade/<pkg>` (multipart `file`, `releaseNotes`; what indus-upload.sh uses), POST `/devtools/apks/upgrade/<pkg>`, POST `/devtools/aab/upgrade/<pkg>`, PUT `/devtools/app/metadata/<pkg>` (title and description only: screenshots can only be changed in the console, Edit Details), GET `/devtools/app/stats/<pkg>`, GET `/devtools/app/details/<pkg>` (listing text, screenshots), GET `/devtools/app/versions/<pkg>` (live versions only), GET `/devtools/app/app-versions/<pkg>` (every listing submission with its id and status: inreview/active/cancelled/onhold; the in-review id is what review/cancel takes), POST `/devtools/review/cancel/<pkg>` (`{"id": "<review id>"}`; use when an upload gets 409 "under review/draft", it discards the pending submission). 0.6.7 uploaded 2026-11-04 after cancelling a pending review; GitHub 0.6.6 installs were left as they are.

**Indus Appstore (2026-11-02):** listed by the user; first upload (0.6.0) was put **on hold** because the in-app
GitHub updater links outside the store and asked for an update right after install. Fixed with a separate Indus
build (`-Pstore=indus`, no updater) at 0.6.6; the user re-uploads `dist/sync-it-indus.apk` and resubmits.
Details: `store/indus/HOLD-FIX-2026-11-02.md`. Always give Indus the `-Pstore=indus` build, never the GitHub APK.

**Status (2026-10-29):** **v0.6.6 released** (versionCode 16): social UI refresh from broly2605 (live activity cards, friend-sharing prompts, motion/haptics, reduced-motion, accessibility, higher-contrast sunset theme, clearer Google sign-in errors).
Before that, **v0.6.5 released** (versionCode 15): **voice chat in rooms** (new `:voice`
module, our own relay `push-relay/src/voice.js` Durable Object, deployed; `members/{uid}/voice` rule deployed):
Mute, Deafen, mic + per-person volume, HD/SD, Settings → Voice chat mic/speaker pickers. See PLAN.md
"Voice chat in rooms". Tested with two people: working.
Before that, **v0.6.4 released** (versionCode 14): friend sheet **Start a room with <friend>**
(invite + "Waiting for … to join" banner in the room; "Not now" is now a visible decline, rules deployed),
HD/SD voice-call plan in PLAN.md. Before that, **v0.6.3** (versionCode 13) from the work laptop (`C:\Users\AritraAditya`;
release key now also there in `~/.syncit/`, keystore.properties set): Instagram-sized UI (14 sp body, 40 dp
buttons/fields/icon buttons, 16 dp panels), Home top bar with small wordmark + plain icons, new **Profile**
screen (tap your picture: friends count, Edit/Share profile, Invisible, sharing now), Settings without the
profile card, version row = "check for updates". No gh CLI on that laptop: the GitHub release was created
through the REST API with git's saved credential (same result as `release.sh`). Installed on the OPPO.

Earlier, **v0.6.2** (versionCode 12): one tap on "Play in Netflix" works with
Netflix closed (Netflix started cold drops the link and bounces back; `NetflixRetry` in `ui/room/TitleLinks.kt`
resends it once). Tested on the Motorola: one tap works with Netflix swiped away. Released from the Asus
laptop, installed there. **v0.6.1** (versionCode 11,
released from the Asus laptop as gh `somesh118`; rules + hosting deployed first). New in 0.6.1:
- **Play in Netflix opens the host's exact movie.** Netflix's MediaSession has no ID (5 metadata keys,
  no queue, checked on Netflix 9.89), so members' `RoomViewModel.netflixId` asks the relay's `GET /netflix`
  (title + length -> Watchmode catalogue, region IN) and opens `netflix.com/watch/<id>`, which starts
  playing; the engine then jumps to the room. Not found -> `netflix.com/search/<title>` (Netflix fills the
  search box). Episodes are skipped (Netflix gives only the episode name). See PLAN.md "Netflix exact title".
- **Pop-up notifications for "Ask to join/jam" and room invites** (relay types `join_request`/`invite`,
  channel `requests` = IMPORTANCE_HIGH); a tap opens Home, where the request banner is.
- **New-version notifications:** relay cron (every 30 min) checks the releases repo and sends one data-only
  FCM message to topic `updates`; the app shows it only if newer than the installed version. Installs
  subscribe from 0.6.1 on, so the first one anyone sees is for 0.6.2.
- **"In a watch party with Somesh"**: presence `activity/watchingWith` (online room members' names).
- **Sync fixes found on a Motorola Edge 60 Pro (Android 17):** Netflix's first reading after opening a title
  is CONNECTING with position -1, which turned timeline sync off for that attach (now -1 only counts while
  PLAYING/PAUSED); Netflix lands seeks on the keyframe up to 5 s early and autoplays after a seek, which made
  late-join realign ~25 times in 4 s (now at most `maxSettleRealigns` = 2, then once after the window);
  Netflix reports PLAYING ~1 s before the picture moves, so seeks into a playing room aim
  `NETFLIX_SEEK_LEAD_MS` = 1 s ahead (`RoomSyncCoordinator`). Status text: "Netflix closed on this phone"
  instead of "Session not found".
- 528 unit tests (core 16, sync-engine 86, media 188, data-firebase 76, app 162), lint clean.

Earlier: **v0.6.0**: WhatsApp-style message times + day pills (DM and room chat) and a DM typing indicator
(`typing/{dmId}/{uid}`, rules 439/439); checklist C1-C6. **v0.5.1**: "Quit BingeJam" action in the sync
notification (stops sync, bubble, presence/activity and unbinds the notification listener until the app
is opened again) and no more leftover "Not in a room" notification. **v0.5.0**: renamed **BingeJam**,
in-app account deletion, Terms/Privacy/delete-account pages (DPDP Act + IT Rules 2021 grievance officer, 18+).
v0.3.0 was the v2 "Vyro" social restructure (Google/email-link accounts, unique usernames, friends,
DMs, per-app activity sharing, ask-to-join/invites, Prime Video). New in 0.4.0:
- Push notifications for new DMs and friend requests: FCM, sent by `push-relay/` (Cloudflare
  Worker, free) because Cloud Functions need Blaze. Tested on the user's OPPO with a test bot.
- Profile pictures (photo or GIF ≤ 1 MB) stored in the same Worker's KV namespace `AVATARS`;
  shown with Coil. Photo upload tested on the phone; GIF not yet confirmed.
- "News & updates" channel so Firebase-console announcements also show while the app is open.
- **Jams** (synced listening) for Spotify, YouTube Music, Amazon Music, YouTube: friend asks to
  jam / is invited, the same track starts on their phone (playFromUri/playFromSearch, or the room
  screen opens the app on the exact item), play/pause/seek sync, members follow the host's track
  changes. See PLAN.md "Jams". **Not yet tried on two phones** (RUN_ON_MY_MACHINE.md J1–J13).
- Sync engine: scrubs through BUFFERING are broadcast (were dropped), stalls aren't seeks; host
  switching app/episode is a leader item change; room kind (watch party vs jam) locks once someone joins.
- Live in production: Worker (notify + avatars), RTDB rules (pushTokens, photoUrl, jam services,
  playableRef; deployed 2026-10-28, emulator 332/332), hosting (privacy policy incl. jams).
  `./gradlew assembleDebug lint test`: 433 tests, 0 failures, lint clean.
Name: **BingeJam** (user's choice 2026-10-29; was Vyro, before that Sync it) in `core/config/Brand.kt`,
`app_name`, web/. Package stays `com.syncit.app`; release asset stays `sync-it.apk`. Legal pages: web/privacy,
web/terms, web/delete-account; checklist + trademark filing pack: `legal/LEGAL_CHECKLIST.md`.

## Next steps (as of 2026-10-29)
0. **Update notification for 0.6.2 is pending a KV seed:** at 03:25 on 2026-10-29 the relay's cron had not
   run yet (KV `release:announced` missing), and its first run only records the current version, so 0.6.2
   would be recorded without announcing. Seeding `0.6.1` first makes the next run announce 0.6.2 (Claude's
   attempt was blocked by the permission check; the user runs it or approves):
   `npx wrangler kv key put "release:announced" "0.6.1" --namespace-id e2762004f519436e8bb63d669365b86e --remote`
   in `push-relay/`. Check: `npx wrangler kv key get "release:announced" --namespace-id … --remote`, and
   `npx wrangler tail` shows "announced X" when it sends. If it was missed, nothing breaks (the in-app banner
   still offers the update); announcements work normally from 0.6.3.
1. Two-phone check of 0.6.1/0.6.2 (RUN_ON_MY_MACHINE.md 8a, 15a/15b): host vs member offset with the 1 s
   Netflix lead (tune `NETFLIX_SEEK_LEAD_MS`), join-request pop-up on the host's phone, "watching with" on a
   friend's Home. Member-side logs: `adb logcat -G 16M`, then `adb logcat -s SyncItDiag SyncItLookup`.
2. Two-phone jam test (RUN_ON_MY_MACHINE.md J1-J13): what Spotify/YouTube/YT Music/Amazon Music
   publish as MEDIA_ID (`ref=` in SyncItDiag), whether they honour playFromUri/playFromSearch, track
   changes, and the watch-party regressions J8-J12. Thresholds may need tuning.
3. **Watchmode:** the user should rotate the API key (it was pasted in chat): new key ->
   `npx wrangler secret put WATCHMODE_API_KEY` in `push-relay/`. The free plan is non-commercial with
   attribution (the room shows "Movie found with Watchmode"), 2,500 credits/month, up to 3 countries (IN
   enabled); commercial use needs a paid plan ($349/month) or another source. Usage: `GET /v1/status/`.
4. Test phones: OPPO CPH2607 (Wi-Fi debugging) and Motorola Edge 60 Pro ZA22382JM2 (USB on the Asus laptop;
   has Netflix, JioHotstar, YouTube, YT Music; runs the 0.6.1 release). Friends need a store listing
   (Indus): Play Protect blocks sideloaded apps with Notification Access in India.
5. Confirm a GIF profile picture animates (Edit profile -> Change).
6. Known open items: Google sign-in on a non-release build failed with "[16] Account reauth failed" while the
   phone's mobile data was unvalidated (works in releases; `SyncItAuth` logs Google's reason now);
   no cleanup job for old rooms/chats; rooms/previews/chats still allow anonymous v1 users;
   if the host is in a Netflix room and accepts a Spotify jam request, the friend joins that room;
   the relay's `/netflix` has no per-user rate limit (only the KV cache bounds Watchmode credits).
7. The work laptop's debug signing fingerprints (SHA-1 `CB:AC:27:...`, SHA-256 `C1:6B:F2:...`) were added
   to the Firebase Android app for testing; remove them in Project settings if no longer needed. The Asus
   laptop's debug key (SHA-1 `7E:ED:35:BA:...:6D:6C`) is **not** registered, so Google sign-in fails in its
   debug builds (email link works).
8. Legal: the user files the BingeJam trademark and runs the official IP India search
   (`legal/LEGAL_CHECKLIST.md`), and creates the Indus developer account (PAN; done, app listed 2026-11).
9. Releases: only from a machine with the release key (never create a new key): the main machine and the
   Asus laptop. Deploy rules/hosting/relay **before** a release that needs them. Then
   `bash scripts/release.sh X.Y.Z "notes"` (GH=path to gh if not on PATH; on the Asus laptop
   `GH=/c/Users/Asus/AppData/Local/Microsoft/WinGet/Links/gh.exe`), then `git push --follow-tags`.

Read these before changing anything:
- `PLAN.md`: architecture, module ownership, sync rules, Firebase data model.
- `REVIEW_LOG.md`: what was checked per phase, fixes made, residual risks.
- `RUN_ON_MY_MACHINE.md`: build/test/install steps and the two-phone manual checklist.
- `PLAY_STORE_READINESS.md`: permission disclosures and privacy-policy points.

## Hard rules (from the original spec)

- MediaSession only: `NotificationListenerService` + `MediaSessionManager.getActiveSessions` +
  `MediaController.transportControls`. **No** AccessibilityService, **no** screen/audio capture,
  **no** private Netflix/JioHotstar APIs, **never** read notification content.
- Timing: local time = `SystemClock.elapsedRealtime()`; room time = server time
  (`ServerValue.TIMESTAMP` + `ServerClock`). Never `System.currentTimeMillis()` for sync decisions
  (one documented exception: `FirebaseServerClock` anchors Firebase's offset). Comment timing math.
- Module boundaries: `:core` has contracts only (no Android, no logic). `:sync-engine`, `:media`
  and `:data-firebase` depend on `:core` only. `:app` is the only module that wires implementations.
- If a streaming app lacks a capability, degrade gracefully through the existing fallback modes
  (`SyncMode`); don't hack around it.
- Ask the user before adding a major dependency or deviating from the spec.
- Verify changes with `./gradlew assembleDebug lint test`. Steps that need a real phone or the
  Firebase console go in `RUN_ON_MY_MACHINE.md`.
- **Production repo:** never commit `google-services.json`, keystores or other secrets. Don't
  deploy Firebase rules or touch the production Firebase project without the user's go-ahead.
- Commits: short message (subject + a line or two), no `Co-Authored-By` trailer.

## Modules

| Module | Key files |
|---|---|
| `:core` | `config/StreamingConfig.kt`, `model/*`, `media/MediaControllerGateway.kt`, `transport/SyncTransport.kt`, `sync/SyncEngine.kt`, `session/SyncSession.kt` |
| `:sync-engine` | `DefaultSyncEngine.kt` (all sync logic), `PositionMath.kt`, `EchoSuppressor.kt`, `CapabilityDetector.kt`, `SyncConfig.kt` (all thresholds); tests in `src/test` with `FakeClock` |
| `:media` | `AndroidMediaControllerGateway.kt`, `MediaListenerService.kt` (also unbind/rebind for Quit), `service/RoomSyncCoordinator.kt` (glues gateway + transport + engine; Netflix seek lead), `service/SyncForegroundService.kt` (sync notification: Stop syncing / Quit), `activity/` (friends' activity) |
| `:data-firebase` | `FirebaseSyncTransport.kt`, `FirebaseServerClock.kt`, `RoomParser.kt`, `firebase/database.rules.json`, `social/PushRelay.kt` + `social/RelayTitleLookup.kt` (relay clients) |
| `:voice` | `AndroidVoiceController.kt`, `VoiceEngine.kt` (capture → Opus → relay WebSocket → decode → mix), `VoiceService.kt` (FGS type microphone), `AudioRouting.kt`, `Opus.kt` (MediaCodec) |
| `:app` | `di/AppContainer.kt` (manual DI), `di/SocialSession.kt` (presence/activity, Quit flag), `ui/nav/Navigation.kt` (simple back stack), screens under `ui/` (`ui/room/TitleLinks.kt`: Netflix links), `push/` (FCM), `overlay/ChatBubbleService.kt` |

When the user reports an error, fix it in the owning module. If the fix changes a `:core`
contract, update every implementation and the tests.

## Left empty / placeholders (must be filled in)

| What | Where | How to fill |
|---|---|---|
| **`google-services.json`** | `app/google-services.json` (git-ignored; see `app/google-services.json.README.md`) | Present on the main dev machine and the Asus laptop (project `syncit-watchparty`). Elsewhere: `firebase apps:sdkconfig ANDROID 1:289263837364:android:627d7a1647f21ad28d77e1 -o app/google-services.json`, or rebuild it from a release APK's string resources (`aapt2 dump resources`). The build fails without it. |
| Push relay | `push-relay/` at `https://vyro-push-relay.aritraroy02.workers.dev` (Cloudflare account aritraditya.roy@gmail.com, subdomain `aritraroy02`); URL in `FirebaseConfig.PUSH_RELAY_URL` | Redeploy with `npx wrangler deploy` in `push-relay/` (`npx wrangler login` first on a new machine). Routes: `POST /` notifications (`dm`, `friend_request`, `join_request`, `invite`, `dm_deleted` = data-only retraction of a deleted DM's notification); `PUT/DELETE /avatar`, `GET /avatar/<uid>` profile pictures in KV `AVATARS` (Firebase Storage needs Blaze); `GET /trending` + `GET /watch-link` (Home's trending rows via TMDB, title links via Watchmode; src/trending.js; KV `trending:v1`, `wlink:*`); `GET /netflix?title=&durationMs=` Netflix ID lookup via Watchmode (signed-in only; cached in KV `nflx:<title>/<minutes>`, 25 days found, 3 days not found); cron `*/30 * * * *` announces new GitHub releases on FCM topic `updates` (KV `release:announced`). Secrets only in Cloudflare, never in git: `FIREBASE_SERVICE_ACCOUNT`, `WATCHMODE_API_KEY`, `TMDB_READ_TOKEN` (TMDB v4 read token; the user pasted it in chat 2026-11-02, so rotate it). Logs: `npx wrangler tail`. |
| JioHotstar link hosts | `core/.../model/StreamingService.kt` → `listOf("hotstar.com", "jiohotstar.com")` | Unverified guess; only used for a soft warning. Check against a real share link. |
| Invite site | `web/` + `firebase.json` hosting; `RoomLinks.WEB_HOST` | `https://syncit-watchparty.web.app/join/CODE` (`firebase deploy --only hosting`, the user runs deploys). APK = `sync-it.apk` attached to GitHub releases of public repo `aritraroy02/sync-it-releases` (Spark plan can't host APKs). Ship a version with `bash scripts/release.sh X.Y.Z "notes"`. |
| Release signing | `keystore.properties` (git-ignored) → `C:/Users/aritr/.syncit/syncit-release.jks` (main machine), `C:/Users/Asus/.syncit/syncit-release.jks` (Asus laptop) | Never commit or send in chat. SHA-256 `E8:89:BE:...:33:5F`, also in `web/.well-known/assetlinks.json`. |
| Indus Appstore API key | `~/.syncit/indus-api.key` (whole header value, `O-Bearer …`), outside the repo; or `$INDUS_API_KEY` | Indus console → Tools & Resources → API token. Used by `scripts/indus-upload.sh` (POST `developer-api.indusappstore.com/devtools/apk/upgrade/com.syncit.app`), which `release.sh` runs after the GitHub release (`INDUS_UPLOAD=0` skips). **Updates only:** the first version is published by hand in the console. Indus gets its own build, `./gradlew assembleRelease -Pstore=indus` → `dist/sync-it-indus.apk` (`BuildConfig.SELF_UPDATE = false`: no GitHub update banner, Settings check or update push; Indus put 0.6.0 on hold for those, 2026-11-02). Verified 2026-11-01 (accepted; bogus token → 401). Never commit; copy to the other laptop like the release key. |
| Privacy policy | `web/privacy.html` → https://syncit-watchparty.web.app/privacy | Contact: aritraditya.roy@gmail.com (user-provided 2026-10-15). Keep in sync with app behaviour. |

Firebase project: **`syncit-watchparty`** (owner aritraditya.roy@gmail.com), Realtime Database
`syncit-watchparty-default-rtdb` in asia-southeast1 (Mumbai isn't offered for RTDB), Anonymous
auth on. `DATABASE_URL` in `FirebaseConfig.kt` is set. `firebase.json`/`.firebaserc` point the
CLI at `data-firebase/firebase/database.rules.json`; publish with `firebase deploy --only database`
(the user runs it, or explicitly approves; `npx firebase-tools@14 login` as the owner first on a new machine). Spark (free) plan: no Cloud Functions, so push
notifications go through `push-relay/` (Cloudflare Worker) instead.

## UI
Liquid glass (user's choice): `ui/theme/Theme.kt` (palettes, Inter font), `ui/glass/Glass.kt`
(GlassScreen backdrop + Haze blur, `Modifier.glass`, buttons, fields, segmented control). Haze is
pinned to 1.6.x: 2.x needs AGP 9 + compileSdk 37. Theme mode (System/Light/Dark) is in Settings.
Don't use `FontFamily.Monospace`: OPPO maps it to a serif font; use `Inter`.

## Unverified / likely to need changes

1. **Dependency versions** in `gradle/libs.versions.toml` resolve and build (AGP 8.11.1, Kotlin 2.2.0,
   Gradle 8.13, JDK 21). They're dated mid-2025; bumping is optional.
2. **Firebase rule for `state.seq`**: verified in the emulator. `ServerValue.increment(1)` passes,
   a stale literal seq is rejected. No change needed.
3. **Real app behaviour:** Netflix is measured (PLAN.md "Netflix behaviour"): FULL mode works, but seeks
   land on keyframes up to 5 s early and the picture starts ~1 s after PLAYING is reported. JioHotstar,
   Prime Video and the jam apps are still mostly unmeasured; `SyncConfig.kt` thresholds and
   `NETFLIX_SEEK_LEAD_MS` may need tuning after two-phone tests.
4. **Foreground service type `mediaPlayback`** may be questioned by Play; `specialUse` is the fallback.
5. **No data cleanup:** rooms, chats and reactions are never deleted. Needs a scheduled cleanup
   before launch.
6. **Known small gaps:**
   - If the system restarts `SyncForegroundService` (`START_REDELIVER_INTENT`) without the UI,
     sync resumes but presence isn't restarted until the room screen is opened.
   - A host leaving doesn't hand over host or delete the room.
   - `RoomViewModel` is reused if the same room is left and re-entered; `enter()` handles that.
7. **Tests:** 528 unit tests (86 in `sync-engine/src/test`), all passing. If one fails after a
   change, check whether the test's expectation or the engine is wrong before changing either.
   Device behaviour is pinned in tests replaying real logs (`FallbackModesTest`
   `positionUnknownWhileConnecting...`, `TimelineSyncTest` `lateJoin_appThatLandsEarlyAndAutoplays...`).
8. **Windows build quirk:** `gradlew clean` can fail with "Unable to delete ... lint-cache" while
   a daemon holds the jars. Run `gradlew --stop` first.
