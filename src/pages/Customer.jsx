import { useEffect, useMemo, useState } from 'react'
import { getBackend, useMenu, useSettings, isDemo } from '../store'
import { money, TYPES, totals } from '../util'
import hashfoodLogo from '../../images/hashfood-logo.png'

const loadLastOrder = () => {
  try { return localStorage.getItem('hashfood-last-order') || '' } catch (e) { return '' }
}
const saveLastOrder = (id) => {
  try { localStorage.setItem('hashfood-last-order', id) } catch (e) { /* ignore */ }
}
const normalizeSocialLinks = (links) => {
  if (!Array.isArray(links)) return []
  return links
    .map((link) => {
      if (!link || typeof link !== 'object') return null
      const name = String(link.name || link.label || '').trim()
      const url = String(link.url || '').trim()
      if (!name || !url) return null
      return { name, url }
    })
    .filter(Boolean)
}

export default function Customer() {
  const [menu, menuReady] = useMenu()
  const [s] = useSettings()
  const [cart, setCart] = useState({})
  const [cat, setCat] = useState('All')
  const [open, setOpen] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const [type, setType] = useState('delivery')
  const [slideIndex, setSlideIndex] = useState(0)
  const lastOrder = loadLastOrder()

  const bannerSlides = useMemo(() => {
    if (Array.isArray(s.bannerSlides) && s.bannerSlides.length) return s.bannerSlides
    return [{
      text: s.bannerText || s.tagline,
      cta: s.bannerCta || 'Order now',
      link: s.bannerLink || '#menu',
      image: s.bannerImage || '',
      alt: s.bannerImageAlt || s.name,
      color: s.bannerColor || '#d97706',
    }]
  }, [s])
  const socialLinks = useMemo(() => normalizeSocialLinks(s.socialLinks), [s.socialLinks])

  useEffect(() => {
    if (!s.bannerEnabled || bannerSlides.length < 2 || s.bannerAutoRotate === false) return undefined
    const seconds = Number(s.bannerInterval) > 0 ? Number(s.bannerInterval) : 5
    const id = window.setInterval(() => setSlideIndex((i) => (i + 1) % bannerSlides.length), seconds * 1000)
    return () => window.clearInterval(id)
  }, [s.bannerEnabled, s.bannerAutoRotate, s.bannerInterval, bannerSlides.length])

  const activeSlide = bannerSlides[slideIndex] || bannerSlides[0]

  const cats = useMemo(() => {
    const custom = Array.isArray(s.categories) ? s.categories.filter(Boolean) : []
    const derived = menu.map((m) => m.category || 'Other')
    return ['All', ...Array.from(new Set([...custom, ...derived]))]
  }, [menu, s.categories])
  const shown = useMemo(() => menu.filter((m) => cat === 'All' || (m.category || 'Other') === cat), [menu, cat])

  const lines = useMemo(
    () => menu.filter((m) => cart[m.id] > 0 && m.available !== false).map((m) => ({ id: m.id, name: m.name, price: Number(m.price) || 0, qty: cart[m.id] })),
    [menu, cart],
  )
  const count = lines.reduce((a, l) => a + l.qty, 0)
  const sub = lines.reduce((a, l) => a + l.price * l.qty, 0)

  const setQty = (id, q) => setCart((c) => {
    const n = { ...c }
    if (q <= 0) delete n[id]
    else n[id] = Math.min(q, 30)
    return n
  })

  const pickType = (t) => {
    setType(t)
    document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="site">
      <header className="topbar">
        <div className="wrap topbar-in">
          <a href="#" className="brand" aria-label={s.name}>
            <img src={hashfoodLogo} alt={s.name} className="brand-logo" />
            <span className="brand-name">{s.name}</span>
          </a>

          <button className="nav-toggle" onClick={() => setNavOpen((v) => !v)} aria-expanded={navOpen} aria-label="Toggle menu">
            Menu
          </button>

          <div className={'top-actions' + (navOpen ? ' open' : '')}>
            {lastOrder && <a className="link-btn" href={`#track-${lastOrder}`} onClick={() => setNavOpen(false)}>My order</a>}
            <a className="link-btn" href="#menu" onClick={(e) => { e.preventDefault(); document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' }); setNavOpen(false) }}>Menu</a>
            <span className={'pill ' + (s.open ? 'ok' : 'bad')}>{s.open ? 'Open' : 'Closed'}</span>
            <button className="cart-btn" onClick={() => { setOpen(true); setNavOpen(false) }} aria-label="Open cart">
              Cart <b>{count}</b>
            </button>
          </div>
        </div>
      </header>

      <section
        className="hero"
        style={s.bannerEnabled ? {
          backgroundColor: activeSlide?.color || s.bannerColor || '#d97706',
          backgroundImage: activeSlide?.image ? `linear-gradient(90deg, rgba(16, 12, 9, 0.66), rgba(16, 12, 9, 0.38)), url(${activeSlide.image})` : 'linear-gradient(135deg, rgba(255,255,255,0.18), rgba(217,119,6,0.15))',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        } : undefined}
      >
        <div className="wrap hero-in">
          <div className="hero-copy">
            <p className="eyebrow">{s.hours}</p>
            <h1 className="hero-title">{s.name}</h1>
            <p className="hero-tag">{activeSlide?.text || s.tagline}</p>
            <p className="hero-text">
              Fresh food, delivered right to you. Order for delivery, pickup, or dine in and we’ll get started right away.
            </p>
            <div className="hero-actions">
              <a className="btn" href={activeSlide?.link || '#menu'} onClick={(e) => {
                if ((activeSlide?.link || '#menu').startsWith('#')) {
                  e.preventDefault();
                  const id = (activeSlide?.link || '#menu').replace('#', '');
                  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
                }
              }}>
                {activeSlide?.cta || s.bannerCta || 'Order now'}
              </a>
              <a className="btn ghost light" href="#menu" onClick={(e) => { e.preventDefault(); document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' }) }}>
                View menu
              </a>
            </div>
          </div>
          <div className="hero-types" role="group" aria-label="Order type">
            {Object.entries(TYPES).map(([k, v]) => (
              <button key={k} className={'type-card' + (type === k ? ' on' : '')} onClick={() => pickType(k)}>
                <span className="type-name">{v.label}</span>
                <span className="type-hint">{k === 'delivery' ? `${money(s.deliveryFee, s.currency)} delivery` : v.hint}</span>
              </button>
            ))}
          </div>
        </div>
        {bannerSlides.length > 1 && (
          <div className="hero-dots wrap" aria-label="Banner slides">
            {bannerSlides.map((_, i) => (
              <button key={i} className={'dot' + (i === slideIndex ? ' on' : '')} onClick={() => setSlideIndex(i)} aria-label={`Show slide ${i + 1}`} />
            ))}
          </div>
        )}
      </section>

      {!s.open && (
        <div className="wrap">
          <div className="notice bad">The restaurant is currently closed. You can still browse the menu and place an order when we reopen. Hours: {s.hours}</div>
        </div>
      )}

      <nav className="cats" aria-label="Menu categories" id="menu">
        <div className="wrap cats-in">
          {cats.map((c) => (
            <button key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
      </nav>

      <main className="wrap">
        {!menuReady && <p className="muted pad">Menu load ho raha hai...</p>}
        {menuReady && menu.length === 0 && (
          <div className="empty">
            <h3>The menu is empty</h3>
            <p>Add items from the admin panel: <a href="#admin">#admin</a></p>
          </div>
        )}
        <div className="items">
          {shown.map((m) => {
            const q = cart[m.id] || 0
            const out = m.available === false
            return (
              <article key={m.id} className={'item' + (out ? ' out' : '')}>
                {m.image ? <img className="item-img" src={m.image} alt="" loading="lazy" /> : null}
                <div className="item-body">
                  <div className="item-top">
                    <h3>{m.name}</h3>
                    {m.popular && !out && <span className="badge">Popular</span>}
                    {out && <span className="badge dim">Sold out</span>}
                  </div>
                  <p className="item-desc">{m.desc}</p>
                  <div className="item-foot">
                    <span className="price">{money(m.price, s.currency)}</span>
                    {out ? null : q === 0 ? (
                      <button className="add" onClick={() => setQty(m.id, 1)}>Add</button>
                    ) : (
                      <Stepper q={q} onChange={(n) => setQty(m.id, n)} />
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </main>

      <footer className="foot">
        <div className="wrap foot-in">
          <div>
            <b className="foot-brand">{s.name}</b>
            <p className="muted">{s.tagline}</p>
          </div>
          <div>
            <p>{s.address}</p>
            <p>Phone: {s.phone}</p>
            <p>Timing: {s.hours}</p>
          </div>
          <div>
            {socialLinks.length > 0 && (
              <div className="social-links">
                {socialLinks.map((link) => (
                  <a key={link.name + link.url} href={link.url} target="_blank" rel="noreferrer" className="social-link">
                    {link.name}
                  </a>
                ))}
              </div>
            )}
            {isDemo && <p className="muted small">Demo mode: data is stored only in this browser.</p>}
          </div>
        </div>
      </footer>

      {count > 0 && !open && (
        <button className="sticky-cart" onClick={() => setOpen(true)}>
          <span>View cart ({count})</span>
          <b>{money(sub, s.currency)}</b>
        </button>
      )}

      {open && (
        <Drawer
          s={s}
          lines={lines}
          type={type}
          setType={setType}
          setQty={setQty}
          onClose={() => setOpen(false)}
          onPlaced={(id) => {
            saveLastOrder(id)
            sessionStorage.setItem('hashfood-status-toast', 'Your order has been placed successfully.')
            setCart({})
            setOpen(false)
            window.location.hash = 'track-' + id
          }}
        />
      )}
    </div>
  )
}

function Stepper({ q, onChange }) {
  return (
    <div className="stepper">
      <button aria-label="Decrease quantity" onClick={() => onChange(q - 1)}>-</button>
      <span>{q}</span>
      <button aria-label="Increase quantity" onClick={() => onChange(q + 1)}>+</button>
    </div>
  )
}

function Drawer({ s, lines, type, setType, setQty, onClose, onPlaced }) {
  const [f, setF] = useState({ name: '', phone: '', address: '', table: '', note: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const t = totals(lines, type, s)

  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  const place = async () => {
    setErr('')
    const digits = f.phone.replace(/\D/g, '')
    if (!s.open) return setErr('The restaurant is currently closed.')
    if (lines.length === 0) return setErr('Your cart is empty.')
    if (t.subtotal < s.minOrder) return setErr(`The minimum order must be ${money(s.minOrder, s.currency)}.`)
    if (!f.name.trim()) return setErr('Please enter your name.')
    if (digits.length < 10 || digits.length > 13) return setErr('Please enter a valid phone number (for example, 0300 1234567).')
    if (type === 'delivery' && f.address.trim().length < 8) return setErr('Please enter a complete delivery address.')
    if (type === 'dinein' && !f.table) return setErr('Please select your table number.')
    setBusy(true)
    try {
      const b = await getBackend()
      const id = await b.createOrder({
        type,
        status: 'new',
        payment: 'Cash',
        name: f.name.trim(),
        phone: f.phone.trim(),
        address: type === 'delivery' ? f.address.trim() : '',
        table: type === 'dinein' ? Number(f.table) : 0,
        note: f.note.trim().slice(0, 300),
        items: lines,
        ...t,
      })
      onPlaced(id)
    } catch (e) {
      setErr('The order could not be placed. Please check your internet connection and try again.')
      setBusy(false)
    }
  }

  return (
    <div className="scrim" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-label="Your order" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2>Your order</h2>
          <button className="x" onClick={onClose} aria-label="Close">Close</button>
        </div>

        <div className="drawer-body">
          {lines.length === 0 ? (
            <div className="empty small">
              <p>Your cart is empty. Add items from the menu.</p>
              <button className="btn" onClick={onClose}>Back to menu</button>
            </div>
          ) : (
            <>
              <ul className="lines">
                {lines.map((l) => (
                  <li key={l.id}>
                    <div className="line-name">
                      <b>{l.name}</b>
                      <span className="muted">{money(l.price, s.currency)}</span>
                    </div>
                    <Stepper q={l.qty} onChange={(n) => setQty(l.id, n)} />
                    <span className="line-total">{money(l.price * l.qty, s.currency)}</span>
                  </li>
                ))}
              </ul>

              <div className="seg" role="group" aria-label="Order type">
                {Object.entries(TYPES).map(([k, v]) => (
                  <button key={k} className={type === k ? 'on' : ''} onClick={() => setType(k)}>{v.label}</button>
                ))}
              </div>

              <div className="form">
                <label htmlFor="c-name">Name</label>
                <input id="c-name" value={f.name} onChange={set('name')} autoComplete="name" />
                <label htmlFor="c-phone">Phone</label>
                <input id="c-phone" value={f.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" placeholder="03XX XXXXXXX" />
                {type === 'delivery' && (
                  <>
                    <label htmlFor="c-addr">Delivery address</label>
                    <textarea id="c-addr" rows={2} value={f.address} onChange={set('address')} placeholder="Ghar number, gali, area, landmark" />
                  </>
                )}
                {type === 'dinein' && (
                  <>
                    <label htmlFor="c-table">Table number</label>
                    <select id="c-table" value={f.table} onChange={set('table')}>
                      <option value="">Table chunein</option>
                      {Array.from({ length: Number(s.tables) || 0 }, (_, i) => (
                        <option key={i + 1} value={i + 1}>Table {i + 1}</option>
                      ))}
                    </select>
                  </>
                )}
                {type === 'takeaway' && <p className="muted small">When the order is ready, pick it up from {s.name}.</p>}
                <label htmlFor="c-note">Note (optional)</label>
                <input id="c-note" value={f.note} onChange={set('note')} placeholder="Example: less spice, sauce on side" />
              </div>

              <dl className="sum">
                <div><dt>Subtotal</dt><dd>{money(t.subtotal, s.currency)}</dd></div>
                {type === 'delivery' && (
                  <div><dt>Delivery</dt><dd>{t.deliveryFee ? money(t.deliveryFee, s.currency) : 'Free'}</dd></div>
                )}
                {t.tax > 0 && <div><dt>Tax ({s.taxPct}%)</dt><dd>{money(t.tax, s.currency)}</dd></div>}
                <div className="grand"><dt>Total</dt><dd>{money(t.total, s.currency)}</dd></div>
              </dl>
              <p className="muted small">Payment: cash {type === 'delivery' ? 'on delivery' : type === 'takeaway' ? 'at pickup' : 'at the table'}.</p>
              {type === 'delivery' && s.freeDeliveryAbove > 0 && t.subtotal < s.freeDeliveryAbove && (
                <p className="muted small">Order {money(s.freeDeliveryAbove - t.subtotal, s.currency)} more for free delivery.</p>
              )}
            </>
          )}
        </div>

        {lines.length > 0 && (
          <div className="drawer-foot">
            {err && <p className="err" role="alert">{err}</p>}
            <button className="btn block" disabled={busy || !s.open} onClick={place}>
              {busy ? 'Placing order...' : s.open ? `Place order - ${money(t.total, s.currency)}` : 'Restaurant closed'}
            </button>
          </div>
        )}
      </aside>
    </div>
  )
}
