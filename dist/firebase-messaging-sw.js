self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data && event.data.json ? event.data.json() : {}
  } catch (e) {
    payload = {}
  }

  const notification = payload.notification || payload
  const title = notification.title || 'HashFood update'
  const body = notification.body || 'A new order or status update is waiting for you.'

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag: notification.tag || 'hashfood-order-update',
      icon: '/hashfood-logo.png',
      badge: '/hashfood-logo.png',
      renotify: true,
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = '/#admin'
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      const existing = windowClients.find((client) => client.url.includes('/#admin') || client.url.includes('/admin'))
      if (existing) {
        return existing.focus()
      }
      return clients.openWindow(url)
    })
  )
})
