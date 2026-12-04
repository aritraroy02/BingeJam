import { initializeApp } from 'firebase/app'
import { indexedDBLocalPersistence, initializeAuth } from 'firebase/auth'
import { forceWebSockets, getDatabase } from 'firebase/database'
// Firebase Web app "BingeJam Desktop" in the existing project syncit-watchparty (registered
// 2026-11-08). Git-ignored like google-services.json; recreate with `npm run firebase-config`.
import config from '../firebase-config.json'

// Same project, same users and the same Realtime Database as the Android app: a phone and a PC
// with the same account are the same uid.
export const firebaseApp = initializeApp(config)

// Signed in stays signed in across restarts (IndexedDB in the app's own profile folder).
export const auth = initializeAuth(firebaseApp, { persistence: indexedDBLocalPersistence })

// WebSockets only (2026-12-04): after one failed WebSocket attempt Firebase saves
// "firebase:previous_websocket_failure" and falls back to long polling, which loads <script> tags from
// the database host. Our Content-Security-Policy (script-src 'self') blocks those, so the app retried
// forever and sat on the logo. With polling off it keeps retrying the WebSocket, and a healthy
// connection clears the saved failure. Must run before the first ref or listener.
forceWebSockets()

export const db = getDatabase(firebaseApp, config.databaseURL)
