export const money = (n, cur = 'Rs.') => `${cur} ${Math.round(Number(n) || 0).toLocaleString('en-US')}`

export const orderCode = (id) => 'HF-' + String(id || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 5).toUpperCase()

export const TYPES = {
  delivery: { label: 'Delivery', hint: 'To your door' },
  takeaway: { label: 'Takeaway', hint: 'Pick up yourself' },
  dinein: { label: 'Dine-in', hint: 'At the restaurant' },
}

export const FLOW = {
  delivery: ['new', 'accepted', 'preparing', 'ready', 'out', 'completed'],
  takeaway: ['new', 'accepted', 'preparing', 'ready', 'completed'],
  dinein: ['new', 'accepted', 'preparing', 'ready', 'completed'],
}

export const STATUS_LABEL = {
  new: 'Received',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  out: 'On the way',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const nextStatus = (order) => {
  const flow = FLOW[order.type] || FLOW.takeaway
  const i = flow.indexOf(order.status)
  return i >= 0 && i < flow.length - 1 ? flow[i + 1] : null
}

export const nextLabel = (order) => {
  const n = nextStatus(order)
  if (!n) return null
  return {
    accepted: 'Accept order',
    preparing: 'Start preparing',
    ready: order.type === 'dinein' ? 'Ready to serve' : order.type === 'takeaway' ? 'Ready for pickup' : 'Ready',
    out: 'Out for delivery',
    completed: order.type === 'delivery' ? 'Mark delivered' : 'Mark completed',
  }[n]
}

export const timeAgo = (ms) => {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000))
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} hour ago`
  return new Date(ms).toLocaleDateString('en-GB')
}

export const clock = (ms) =>
  new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

export const startOfDay = (ms = Date.now()) => {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export const totals = (items, type, s) => {
  const subtotal = items.reduce((a, i) => a + i.price * i.qty, 0)
  const free = s.freeDeliveryAbove > 0 && subtotal >= s.freeDeliveryAbove
  const deliveryFee = type === 'delivery' && !free ? Number(s.deliveryFee) || 0 : 0
  const tax = Math.round((subtotal * (Number(s.taxPct) || 0)) / 100)
  return { subtotal, deliveryFee, tax, total: subtotal + deliveryFee + tax }
}
