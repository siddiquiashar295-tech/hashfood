export const money = (n, cur = 'Rs.') => `${cur} ${Math.round(Number(n) || 0).toLocaleString('en-US')}`

export const orderCode = (id) => 'HF-' + String(id || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 5).toUpperCase()

export const buildOrderNotification = (order = {}, ctx = {}) => {
  const id = String(order.id || ctx.id || 'order')
  const code = orderCode(id)
  const typeLabel = TYPES[order.type]?.label?.toLowerCase() || 'order'
  const customer = String(order.name || ctx.name || 'Customer').trim() || 'Customer'
  const total = money(Number(order.total) || 0, 'Rs.')

  switch (order.status) {
    case 'new':
      return {
        title: 'New HashFood order',
        body: `${customer} placed a ${typeLabel} order worth ${total}. Order code: ${code}.`,
        tag: `hashfood-order-${id}`,
      }
    case 'ready':
      return {
        title: 'Your order is ready',
        body: `Order ${code} is ready. Please check the tracker for the latest update.`,
        tag: `hashfood-order-${id}`,
      }
    case 'completed':
      return {
        title: 'Order complete',
        body: `Order ${code} has been completed. Thank you for ordering with HashFood.`,
        tag: `hashfood-order-${id}`,
      }
    case 'cancelled':
      return {
        title: 'Order cancelled',
        body: `Order ${code} was cancelled. Please contact the restaurant for details.`,
        tag: `hashfood-order-${id}`,
      }
    default:
      return {
        title: 'HashFood order update',
        body: `${customer}'s ${typeLabel} order ${code} has a new status: ${STATUS_LABEL[order.status] || 'Updated'}.`,
        tag: `hashfood-order-${id}`,
      }
  }
}

export const normalizeFlavorList = (value) => {
  const items = Array.isArray(value) ? value : String(value ?? '').split(/\n|,/) 
  return [...new Set(items
    .map((entry) => String(entry || '').trim())
    .filter(Boolean)
    .map((entry) => entry.replace(/\s+/g, ' ')))]
}

export const parseVariantList = (value) => {
  if (Array.isArray(value)) {
    return value
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return null
        const label = String(entry.label || entry.name || '').trim()
        const price = Number(entry.price)
        if (!label || !Number.isFinite(price)) return null
        return { label, price }
      })
      .filter(Boolean)
  }

  const raw = typeof value === 'string' ? value.split(/\n|,/) : []
  const result = []

  for (const entry of raw) {
    const text = String(entry || '').trim()
    if (!text) continue

    const match = text.match(/^(.+?)\s*[:\-]\s*(\d+(?:\.\d+)?)$/) || text.match(/^(.+?)\s+(\d+(?:\.\d+)?)$/)
    const label = match ? match[1].trim() : text
    const price = Number(match ? match[2] : text)
    if (!label || !Number.isFinite(price)) continue
    result.push({ label, price })
  }

  return result
}

export const resolveMenuItemPrice = (item, variant, flavour, fallback = Number(item?.price) || 0) => {
  if (!item) return Number(fallback) || 0

  const variants = Array.isArray(item.variants) ? item.variants.map((opt) => ({
    label: String(opt?.label || opt?.name || '').trim(),
    price: Number(opt?.price) || 0,
  })).filter((opt) => opt.label && opt.price >= 0) : []

  if (variants.length > 0) {
    if (variant && typeof variant === 'object') {
      const selected = variants.find((opt) => opt.label.toLowerCase() === String(variant.label || '').trim().toLowerCase())
      if (selected) return selected.price
      return Number(variant.price) || variants[0].price
    }

    if (typeof variant === 'string' && variant.trim()) {
      const selected = variants.find((opt) => opt.label.toLowerCase() === variant.trim().toLowerCase())
      if (selected) return selected.price
    }

    return variants[0].price
  }

  if (typeof flavour === 'string' && flavour.trim() && Array.isArray(item.flavours)) {
    const list = normalizeFlavorList(item.flavours)
    if (list.includes(flavour.trim())) return Number(fallback) || 0
  }

  return Number(fallback) || 0
}

export const getMenuItemTitle = (item, variant, flavour) => {
  if (!item) return ''
  const label = typeof variant === 'string' && variant.trim() ? ` (${variant.trim()})` : ''
  const flavor = typeof flavour === 'string' && flavour.trim() ? ` • ${flavour.trim()}` : ''
  return `${item.name}${label}${flavor}`
}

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
  const discountPct = Number(s.taxPct) || 0
  const discount = Math.min(Math.round((subtotal * discountPct) / 100), subtotal)
  return { subtotal, deliveryFee, tax: discount, total: subtotal + deliveryFee - discount }
}
