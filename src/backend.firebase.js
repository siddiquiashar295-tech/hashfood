import { initializeApp } from 'firebase/app'
import {
  getFirestore, collection, doc, onSnapshot, addDoc, setDoc, updateDoc, deleteDoc, query, orderBy, getDocs, limit,
} from 'firebase/firestore'
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  createUserWithEmailAndPassword, updateProfile,
} from 'firebase/auth'
import { getMessaging, getToken, onMessage } from 'firebase/messaging'
import { DEFAULT_SETTINGS, SEED_MENU } from './seed.js'

const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
})
const db = getFirestore(app)
const auth = getAuth(app)
const messaging = typeof window !== 'undefined' ? getMessaging(app) : null
const DEFAULT_OWNER_EMAIL = 'hashfoodweb@gmail.com'

const withId = (d) => ({ id: d.id, ...d.data() })

const ensureOwnerRecord = async (email) => {
  const normalized = String(email || '').trim().toLowerCase()
  if (!normalized) return null
  const record = {
    id: normalized,
    name: normalized.split('@')[0] || 'Owner',
    email: normalized,
    role: 'owner',
    createdAt: Date.now(),
  }
  await setDoc(doc(db, 'admins', normalized), record, { merge: true })
  return record
}

export const backend = {
  mode: 'firebase',

  subscribeMenu(cb) {
    return onSnapshot(collection(db, 'menu'), (snap) => cb(snap.docs.map(withId)), () => cb([]))
  },
  subscribeSettings(cb) {
    return onSnapshot(
      doc(db, 'settings', 'main'),
      (snap) => cb({ ...DEFAULT_SETTINGS, ...(snap.exists() ? snap.data() : {}) }),
      () => cb(DEFAULT_SETTINGS),
    )
  },
  subscribeAdmins(cb) {
    return onSnapshot(collection(db, 'admins'), async (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      if (!list.length) {
        try {
          await ensureOwnerRecord(DEFAULT_OWNER_EMAIL)
        } catch (e) { /* ignore */ }
      }
      cb(list.length ? list : [{ id: DEFAULT_OWNER_EMAIL, email: DEFAULT_OWNER_EMAIL, name: 'Owner', role: 'owner' }])
    }, () => cb([{ id: DEFAULT_OWNER_EMAIL, email: DEFAULT_OWNER_EMAIL, name: 'Owner', role: 'owner' }]))
  },
  subscribeOrders(cb) {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(300))
    return onSnapshot(q, (snap) => cb(snap.docs.map(withId)), () => cb([]))
  },
  subscribeOrder(id, cb) {
    return onSnapshot(doc(db, 'orders', id), (snap) => cb(snap.exists() ? withId(snap) : null), () => cb(null))
  },
  async createOrder(order) {
    const ref = await addDoc(collection(db, 'orders'), { ...order, createdAt: Date.now() })
    return ref.id
  },
  async updateOrder(id, patch) {
    await updateDoc(doc(db, 'orders', id), patch)
  },
  async deleteOrder(id) {
    await deleteDoc(doc(db, 'orders', id))
  },
  async saveMenuItem(item) {
    const { id, ...data } = item
    if (id) await setDoc(doc(db, 'menu', id), data, { merge: true })
    else await addDoc(collection(db, 'menu'), data)
  },
  async deleteMenuItem(id) {
    await deleteDoc(doc(db, 'menu', id))
  },
  async saveSettings(s) {
    await setDoc(doc(db, 'settings', 'main'), s, { merge: true })
  },
  async createAdminUser({ name, email, password, role }) {
    if (!email || !password) throw new Error('Email and password are required.')
    const normalized = String(email).trim().toLowerCase()
    const userCred = await createUserWithEmailAndPassword(auth, normalized, password)
    const finalName = (name || normalized.split('@')[0]).trim() || 'Admin'
    await updateProfile(userCred.user, { displayName: finalName })
    const record = {
      id: userCred.user.uid,
      name: finalName,
      email: normalized,
      role: role === 'owner' ? 'owner' : 'admin',
      createdAt: Date.now(),
      createdBy: auth.currentUser?.email || null,
    }
    await setDoc(doc(db, 'admins', userCred.user.uid), record, { merge: true })
    return record
  },
  // Admin only: fills an empty menu with the sample items.
  async seedIfEmpty() {
    const snap = await getDocs(collection(db, 'menu'))
    if (!snap.empty) return false
    for (const m of SEED_MENU) await addDoc(collection(db, 'menu'), { available: true, image: '', ...m })
    await setDoc(doc(db, 'settings', 'main'), DEFAULT_SETTINGS, { merge: true })
    return true
  },
  onAuth(cb) {
    return onAuthStateChanged(auth, async (u) => {
      try {
        if (u?.email) await ensureOwnerRecord(u.email)
      } catch (e) {
        // Keep auth state flowing even if the owner bootstrap write is rejected.
      }
      cb(u ? { email: u.email } : null)
    })
  },
  async requestPushToken(vapidKey) {
    if (!messaging || typeof window === 'undefined' || !('Notification' in window)) return null
    if (Notification.permission !== 'granted') return null

    const token = await getToken(messaging, {
      vapidKey: vapidKey || import.meta.env.VITE_FIREBASE_VAPID_KEY || undefined,
    })

    if (!token) return null

    try {
      await setDoc(doc(db, 'pushTokens', token), {
        token,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        platform: navigator.userAgent || 'unknown',
        enabled: true,
      }, { merge: true })
    } catch (e) {
      // Token registration is best effort; do not block the UI if Firestore is unavailable.
    }

    return token
  },
  onForegroundMessage(cb) {
    if (!messaging || typeof window === 'undefined') return () => {}
    return onMessage(messaging, cb)
  },
  async login(email, password) {
    try {
      await signInWithEmailAndPassword(auth, email, password)
    } catch (e) {
      throw new Error('Email ya password ghalat hai.')
    }
  },
  async logout() {
    await signOut(auth)
  },
}
