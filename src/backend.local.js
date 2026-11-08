// Demo backend: keeps everything in the browser (localStorage, or memory if blocked).
import { DEFAULT_SETTINGS, SEED_MENU } from './seed.js'

const KEY = 'hashfood-demo-v1'
const mem = {}
const listeners = new Set()

export const DEMO_EMAIL = 'admin@hashfood.demo'
export const DEMO_PASSWORD = 'admin123'

const read = () => {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch (e) { /* storage blocked */ }
  return mem.state || null
}

const fresh = () => ({
  settings: DEFAULT_SETTINGS,
  menu: SEED_MENU.map((m, i) => ({ id: 'm' + (i + 1), available: true, image: '', ...m })),
  orders: [],
  admins: [{
    id: 'demo-owner',
    name: 'Owner',
    email: DEMO_EMAIL,
    role: 'owner',
    createdAt: Date.now(),
  }],
})

let state = read() || fresh()

const save = () => {
  mem.state = state
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) { /* ignore */ }
  listeners.forEach((fn) => fn())
}

// Other browser tabs on the same computer.
try {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      state = read() || state
      listeners.forEach((fn) => fn())
    }
  })
} catch (e) { /* ignore */ }

const watch = (pick, cb) => {
  const run = () => cb(pick(state))
  listeners.add(run)
  run()
  return () => listeners.delete(run)
}

let user = null
const authListeners = new Set()
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export const backend = {
  mode: 'demo',
  subscribeMenu: (cb) => watch((s) => s.menu, cb),
  subscribeSettings: (cb) => watch((s) => s.settings, cb),
  subscribeAdmins: (cb) => watch((s) => [...s.admins].sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email)), cb),
  subscribeOrders: (cb) => watch((s) => [...s.orders].sort((a, b) => b.createdAt - a.createdAt), cb),
  subscribeOrder: (id, cb) => watch((s) => s.orders.find((o) => o.id === id) || null, cb),
  async createOrder(order) {
    const id = uid()
    state = { ...state, orders: [...state.orders, { ...order, id, createdAt: Date.now() }] }
    save()
    return id
  },
  async updateOrder(id, patch) {
    state = { ...state, orders: state.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)) }
    save()
  },
  async deleteOrder(id) {
    state = { ...state, orders: state.orders.filter((o) => o.id !== id) }
    save()
  },
  async saveMenuItem(item) {
    if (item.id) {
      state = { ...state, menu: state.menu.map((m) => (m.id === item.id ? { ...m, ...item } : m)) }
    } else {
      state = { ...state, menu: [...state.menu, { ...item, id: uid() }] }
    }
    save()
  },
  async deleteMenuItem(id) {
    state = { ...state, menu: state.menu.filter((m) => m.id !== id) }
    save()
  },
  async saveSettings(s) {
    state = { ...state, settings: { ...state.settings, ...s } }
    save()
  },
  async createAdminUser({ name, email, password, role }) {
    if (!email || !password) throw new Error('Email and password are required.')
    const normalized = String(email).trim().toLowerCase()
    const record = {
      id: uid(),
      name: (name || normalized.split('@')[0]).trim() || 'Admin',
      email: normalized,
      role: role === 'owner' ? 'owner' : 'admin',
      createdAt: Date.now(),
    }
    state = {
      ...state,
      admins: [...(state.admins || []).filter((a) => a.email.toLowerCase() !== normalized), record],
    }
    save()
    return record
  },
  async resetDemo() {
    state = fresh()
    save()
  },
  onAuth(cb) {
    authListeners.add(cb)
    cb(user)
    return () => authListeners.delete(cb)
  },
  async login(email, password) {
    if (email.trim().toLowerCase() !== DEMO_EMAIL || password !== DEMO_PASSWORD) {
      throw new Error('Email ya password ghalat hai.')
    }
    user = { email: DEMO_EMAIL }
    authListeners.forEach((fn) => fn(user))
  },
  async logout() {
    user = null
    authListeners.forEach((fn) => fn(user))
  },
}
