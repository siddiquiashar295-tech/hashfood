import { useEffect, useState } from 'react'
import { useOrder, useSettings } from '../store'
import { ensureNotificationPermission, showOrderNotification } from '../notifications'
import { FLOW, STATUS_LABEL, TYPES, money, orderCode, clock } from '../util'

const MESSAGE = {
  new: 'We received your order and the restaurant will confirm it shortly.',
  accepted: 'Your order has been confirmed.',
  preparing: 'Your food is being prepared.',
  ready: {
    delivery: 'Your order is ready and the rider is on the way.',
    takeaway: 'Your order is ready. Please pick it up.',
    dinein: 'Your order is ready and will be served at your table.',
  },
  out: 'The rider is on the way.',
  completed: 'Your order is complete. Thank you!',
  cancelled: 'This order was cancelled. Please contact the restaurant for details.',
}

export default function Track({ id }) {
  const [o, ready] = useOrder(id)
  const [s] = useSettings()
  const [toast, setToast] = useState(() => {
    try { return sessionStorage.getItem('hashfood-status-toast') || '' } catch (e) { return '' }
  })

  useEffect(() => {
    if (!toast) return undefined
    const t = window.setTimeout(() => {
      try { sessionStorage.removeItem('hashfood-status-toast') } catch (e) { /* ignore */ }
      setToast('')
    }, 4000)
    return () => window.clearTimeout(t)
  }, [toast])

  useEffect(() => {
    if (!o || !o.id) return undefined
    ensureNotificationPermission().catch(() => {})
    const seenKey = `hashfood-notify-${o.id}`
    const previous = sessionStorage.getItem(seenKey) || ''
    if (o.status && previous !== o.status) {
      if (['ready', 'completed', 'cancelled', 'new'].includes(o.status)) {
        showOrderNotification(o)
      }
      try { sessionStorage.setItem(seenKey, o.status) } catch (e) { /* ignore */ }
    }
    return undefined
  }, [o])

  const msg = o ? (typeof MESSAGE[o.status] === 'object' ? MESSAGE[o.status][o.type] : MESSAGE[o.status]) : ''
  const flow = o ? FLOW[o.type] || FLOW.takeaway : []
  const at = o ? flow.indexOf(o.status) : -1

  return (
    <div className="site">
      <header className="topbar">
        <div className="wrap topbar-in">
          <a href="#" className="brand"><span className="mark">#</span><span className="brand-name">{s.name}</span></a>
          <a className="link-btn" href="#">Menu</a>
        </div>
      </header>

      <main className="wrap narrow track">
        {toast && <div className="notice ok" role="status">{toast}</div>}
        {!ready && <p className="muted pad">Looking up your order...</p>}
        {ready && !o && (
          <div className="empty">
            <h3>Order not found</h3>
            <p>Please check the link again or place a new order.</p>
            <a className="btn" href="#">Go to menu</a>
          </div>
        )}
        {o && (
          <>
            <p className="eyebrow">Order {orderCode(o.id)} · {TYPES[o.type]?.label} · {clock(o.createdAt)}</p>
            <h1 className="track-title">{STATUS_LABEL[o.status]}</h1>
            <p className="track-msg">{msg}</p>

            {o.status !== 'cancelled' && (
              <ol className="steps">
                {flow.map((st, i) => (
                  <li key={st} className={i < at ? 'done' : i === at ? 'now' : ''}>
                    <span className="dot" />
                    <span>{STATUS_LABEL[st]}</span>
                  </li>
                ))}
              </ol>
            )}

            <section className="card">
              <h2 className="h2">Order details</h2>
              <ul className="lines flat">
                {o.items.map((l) => (
                  <li key={l.id}>
                    <span>{l.qty} x {l.name}</span>
                    <span>{money(l.price * l.qty, s.currency)}</span>
                  </li>
                ))}
              </ul>
              <dl className="sum">
                <div><dt>Subtotal</dt><dd>{money(o.subtotal, s.currency)}</dd></div>
                {o.deliveryFee > 0 && <div><dt>Delivery</dt><dd>{money(o.deliveryFee, s.currency)}</dd></div>}
                {o.tax > 0 && <div><dt>Discount</dt><dd>-{money(o.tax, s.currency)}</dd></div>}
                <div className="grand"><dt>Total ({o.payment})</dt><dd>{money(o.total, s.currency)}</dd></div>
              </dl>
              <p className="muted small">
                {o.name} · {o.phone}
                {o.type === 'delivery' && ` · ${o.address}`}
                {o.type === 'dinein' && ` · Table ${o.table}`}
              </p>
              {o.note && <p className="muted small">Note: {o.note}</p>}
            </section>

            <p className="muted small">Keep this page open to track the latest status. Need help? {s.phone}</p>
            <a className="btn ghost" href="#">Order again</a>
          </>
        )}
      </main>
    </div>
  )
}
