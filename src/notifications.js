import { buildOrderNotification } from './util.js'

export const notificationPermissionState = () => {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  return Notification.permission
}

export const ensureNotificationPermission = async () => {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  return Notification.requestPermission()
}

export const showOrderNotification = (order = {}) => {
  if (typeof window === 'undefined' || !('Notification' in window)) return false
  if (Notification.permission !== 'granted') return false

  const payload = buildOrderNotification(order)
  const notification = new Notification(payload.title, {
    body: payload.body,
    tag: payload.tag,
    renotify: true,
    icon: '/hashfood-logo.png',
  })

  notification.onclick = () => {
    try {
      window.focus()
      const target = order?.id ? '#track-' + order.id : '#'
      if (window.location.hash !== target) {
        window.location.hash = target
      }
    } catch (e) {
      /* ignore */
    }
  }

  return true
}

export const registerBackgroundNotifications = async () => {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false
  try {
    await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' })
    return true
  } catch (e) {
    return false
  }
}
