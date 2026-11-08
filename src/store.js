import { useEffect, useState } from 'react'
import { DEFAULT_SETTINGS } from './seed.js'
import { backend as local } from './backend.local'

// __DEMO__ is true only in `npm run build:demo`; without Firebase keys the site also falls back to demo mode.
const wantFirebase = !__DEMO__ && !!import.meta.env.VITE_FIREBASE_API_KEY

let backendPromise = null
export const getBackend = () => {
  if (!backendPromise) {
    backendPromise = wantFirebase ? import('./backend.firebase').then((m) => m.backend) : Promise.resolve(local)
  }
  return backendPromise
}

// Subscribes to one live value from the backend.
export function useLive(pick, deps = [], initial = null) {
  const [value, setValue] = useState(initial)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let off = () => {}
    let dead = false
    setReady(false)
    getBackend().then((b) => {
      if (dead) return
      off = pick(b, (v) => {
        setValue(v)
        setReady(true)
      })
    })
    return () => {
      dead = true
      off()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return [value, ready]
}

export const useMenu = () => useLive((b, cb) => b.subscribeMenu(cb), [], [])
export const useSettings = () => {
  const [s, ready] = useLive((b, cb) => b.subscribeSettings(cb), [], DEFAULT_SETTINGS)
  return [{ ...DEFAULT_SETTINGS, ...s }, ready]
}
export const useAdmins = () => useLive((b, cb) => (b.subscribeAdmins ? b.subscribeAdmins(cb) : cb([])), [], [])
export const useOrders = () => useLive((b, cb) => b.subscribeOrders(cb), [], [])
export const useOrder = (id) => useLive((b, cb) => b.subscribeOrder(id, cb), [id], null)
export const useAuth = () => {
  const [user, ready] = useLive((b, cb) => b.onAuth(cb), [], null)
  return [user, ready]
}
export const isDemo = !wantFirebase
