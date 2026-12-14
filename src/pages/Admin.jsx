import { Component, useEffect, useMemo, useRef, useState } from 'react'
import { getBackend, useAuth, useMenu, useAdmins, useOrders, useSettings, isDemo } from '../store'
import { showOrderNotification } from '../notifications'
import {
  FLOW, STATUS_LABEL, TYPES, money, orderCode, nextStatus, nextLabel, timeAgo, clock, startOfDay,
  parseVariantList, normalizeFlavorList,
} from '../util'
import hashfoodLogo from '../../images/hashfood-logo.png'

const DEMO_EMAIL = 'admin@hashfood.demo'
const DEMO_PASSWORD = 'admin123'

class AdminErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Admin panel runtime error:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="site login-page">
          <div className="card" style={{ width: 'min(520px, 100%)' }}>
            <h1 className="h2">Admin panel error</h1>
            <p className="muted">The page stopped unexpectedly. Please reload and try again.</p>
            <button className="btn block" onClick={() => window.location.reload()} style={{ marginTop: 16 }}>Reload panel</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

const showAdminAlert = (message) => {
  if (typeof window !== 'undefined') {
    try { window.alert(message) } catch (e) { /* ignore */ }
  }
}

export default function Admin() {
  return (
    <AdminErrorBoundary>
      <AdminContent />
    </AdminErrorBoundary>
  )
}

function AdminContent() {
  const [user, ready] = useAuth()
  const [s] = useSettings()

  if (!ready) return <div className="site"><p className="muted pad wrap">Load ho raha hai...</p></div>
  if (!user) return <Login s={s} />
  return <Panel s={s} user={user} />
}

function Login({ s }) {
  const [email, setEmail] = useState(isDemo ? DEMO_EMAIL : '')
  const [pw, setPw] = useState(isDemo ? DEMO_PASSWORD : '')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      const b = await getBackend()
      await b.login(email, pw)
    } catch (x) {
      setErr(x.message || 'Unable to log in.')
    }
    setBusy(false)
  }

  return (
    <div className="site login-page">
      <form className="login card" onSubmit={submit}>
        <a href="#" className="brand"><span className="mark">#</span><span className="brand-name">{s.name}</span></a>
        <h1 className="h2">Admin login</h1>
        {isDemo && <p className="notice">Demo mode: the email and password are already filled in. On the live site, use your Firebase admin account.</p>}
        <label htmlFor="a-email">Email</label>
        <input id="a-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        <label htmlFor="a-pw">Password</label>
        <input id="a-pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn block" disabled={busy}>{busy ? 'Please wait...' : 'Login'}</button>
        <a className="muted small center" href="#">Back to website</a>
      </form>
    </div>
  )
}

const TABS = [
  ['orders', 'Orders'],
  ['menu', 'Menu'],
  ['sales', 'Sales'],
  ['banner', 'Banner'],
  ['admins', 'Admins'],
  ['settings', 'Settings'],
]

function Panel({ s, user }) {
  const [tab, setTab] = useState('orders')
  const [navOpen, setNavOpen] = useState(false)
  const [ordersRaw] = useOrders()
  const [menuRaw, menuReady] = useMenu()
  const [adminsRaw, adminsReady] = useAdmins()
  const orders = Array.isArray(ordersRaw) ? ordersRaw : []
  const menu = Array.isArray(menuRaw) ? menuRaw : []
  const admins = Array.isArray(adminsRaw) ? adminsRaw : []
  const [receipt, setReceipt] = useState(null)
  const newCount = orders.filter((o) => o.status === 'new').length

  // Beep when a new order arrives.
  const seen = useRef(null)
  useEffect(() => {
    const ids = new Set(orders.filter((o) => o.status === 'new').map((o) => o.id))
    if (seen.current) {
      let fresh = false
      ids.forEach((id) => { if (!seen.current.has(id)) fresh = true })
      if (fresh) {
        beep()
        const incoming = orders.filter((o) => o.status === 'new' && !seen.current.has(o.id))
        incoming.forEach((order) => showOrderNotification(order))
      }
    }
    seen.current = ids
  }, [orders])

  const toggleOpen = async () => {
    try {
      const b = await getBackend()
      await b.saveSettings({ open: !s.open })
      showAdminAlert('Restaurant status updated.')
    } catch (e) {
      showAdminAlert(e?.message || 'Could not update restaurant status.')
    }
  }

  return (
    <div className="site admin">
      <header className="topbar">
        <div className="wrap topbar-in">
          <a href="#" className="brand">
            <img src={hashfoodLogo} alt={s.name} className="brand-logo" />
            <span className="brand-name">{s.name} <small>Admin</small></span>
          </a>
          <button className="nav-toggle" onClick={() => setNavOpen((v) => !v)} aria-expanded={navOpen} aria-label="Toggle admin menu">
            Menu
          </button>
          <div className={'top-actions' + (navOpen ? ' open' : '')}>
            <div className="user-badge" title={`Logged in as ${user?.email || 'unknown'}`}>
              <span className="muted small">Logged in as</span>
              <strong>{user?.email || 'Unknown admin'}</strong>
            </div>
            <button className={'pill btn-pill ' + (s.open ? 'ok' : 'bad')} onClick={toggleOpen} title="Restaurant open or closed">
              {s.open ? 'Open' : 'Closed'}
            </button>
            <a className="link-btn" href="#" onClick={() => setNavOpen(false)}>Website</a>
            <button className="link-btn" onClick={async () => { setNavOpen(false); await (await getBackend()).logout() }}>Logout</button>
          </div>
        </div>
      </header>

      <div className="wrap">
        {isDemo && (
          <div className="notice">
            Demo mode: orders and menu data are stored only in this browser. Open the customer page in another tab to place an order and it will appear here instantly.
          </div>
        )}
        <nav className="tabs" aria-label="Admin sections">
          {TABS.map(([k, label]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setNavOpen(false); window.scrollTo(0, 0) }}>
              {label}{k === 'orders' && newCount > 0 ? <b className="count">{newCount}</b> : null}
            </button>
          ))}
        </nav>

        {tab === 'orders' && <Orders orders={orders} s={s} onReceipt={setReceipt} />}
        {tab === 'menu' && <MenuTab menu={menu} ready={menuReady} s={s} />}
        {tab === 'sales' && <Sales orders={orders} s={s} />}
        {tab === 'banner' && <BannerTab s={s} />}
        {tab === 'admins' && <AdminsTab s={s} user={user} admins={admins} ready={adminsReady} />}
        {tab === 'settings' && <SettingsTab s={s} />}
      </div>

      {receipt && <Receipt o={receipt} s={s} onClose={() => setReceipt(null)} />}
    </div>
  )
}

function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    const ctx = new Ctx()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 880
    g.gain.value = 0.15
    o.connect(g)
    g.connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.25)
  } catch (e) { /* sound blocked */ }
}

/* ---------------------------------------------------------------- Orders */

function Orders({ orders, s, onReceipt }) {
  const safeOrders = Array.isArray(orders) ? orders : []
  const [view, setView] = useState('active')
  const [kind, setKind] = useState('all')
  const active = (o) => o.status !== 'completed' && o.status !== 'cancelled'
  const list = safeOrders
    .filter((o) => (view === 'active' ? active(o) : !active(o)))
    .filter((o) => kind === 'all' || o.type === kind)
    .sort((a, b) => (view === 'active' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt))

  return (
    <section>
      <div className="bar">
        <div className="seg small">
          <button className={view === 'active' ? 'on' : ''} onClick={() => setView('active')}>
            Active ({safeOrders.filter(active).length})
          </button>
          <button className={view === 'done' ? 'on' : ''} onClick={() => setView('done')}>History</button>
        </div>
        <div className="seg small">
          <button className={kind === 'all' ? 'on' : ''} onClick={() => setKind('all')}>All</button>
          {Object.entries(TYPES).map(([k, v]) => (
            <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{v.label}</button>
          ))}
        </div>
      </div>

      {list.length === 0 && (
        <div className="empty">
          <h3>{view === 'active' ? 'No active orders' : 'No order history yet'}</h3>
          <p>{view === 'active' ? 'New orders will appear here as soon as they come in.' : 'Completed or cancelled orders will appear here.'}</p>
        </div>
      )}

      <div className="orders">
        {list.map((o) => <OrderCard key={o.id} o={o} s={s} onReceipt={onReceipt} />)}
      </div>
    </section>
  )
}

function OrderCard({ o, s, onReceipt }) {
  const [askCancel, setAskCancel] = useState(false)
  const [askDelete, setAskDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const next = nextStatus(o)
  const done = o.status === 'completed' || o.status === 'cancelled'

  const move = async (status) => {
    setBusy(true)
    try {
      await (await getBackend()).updateOrder(o.id, { status })
      showAdminAlert(`Order status updated to ${STATUS_LABEL[status] || status}.`)
    } catch (e) {
      showAdminAlert(e?.message || 'Could not update order status.')
    }
    setBusy(false)
    setAskCancel(false)
  }

  const del = async () => {
    setBusy(true)
    try {
      await (await getBackend()).deleteOrder(o.id)
      showAdminAlert('Order deleted from history.')
    } catch (e) {
      showAdminAlert(e?.message || 'Could not delete the order.')
    }
    setBusy(false)
    setAskDelete(false)
  }

  return (
    <article className={'order st-' + o.status}>
      <div className="order-head">
        <div>
          <b className="code">{orderCode(o.id)}</b>
          <span className={'tag t-' + o.type}>{TYPES[o.type]?.label}{o.type === 'dinein' ? ` · T${o.table}` : ''}</span>
        </div>
        <div className="right">
          <span className={'status s-' + o.status}>{STATUS_LABEL[o.status]}</span>
          <span className="muted small">{clock(o.createdAt)} · {timeAgo(o.createdAt)}</span>
        </div>
      </div>

      <ul className="lines flat">
        {(Array.isArray(o?.items) ? o.items : []).map((l, index) => (
          <div className="r-row" key={l?.id || `bill-${index}`}><span>{Number(l?.qty) || 1} x {l?.name || 'Item'}</span><span>{money((Number(l?.price) || 0) * (Number(l?.qty) || 1), s.currency)}</span></div>
        ))}
      </ul>
      {o.note && <p className="note">Note: {o.note}</p>}

      <p className="who">
        {o.name} · <a href={`tel:${o.phone}`}>{o.phone}</a>
        {o.type === 'delivery' && <span className="addr">{o.address}</span>}
      </p>
      <div className="order-foot">
        <b>{money(o.total, s.currency)}</b>
        <span className="muted small">{o.payment}</span>
        <div className="actions">
          <button className="btn ghost sm" onClick={() => onReceipt(o)}>Receipt</button>
          {!done && !askCancel && <button className="btn ghost sm danger" onClick={() => setAskCancel(true)}>Cancel</button>}
          {askCancel && (
            <>
              <button className="btn sm danger-fill" disabled={busy} onClick={() => move('cancelled')}>Yes, cancel it</button>
              <button className="btn ghost sm" onClick={() => setAskCancel(false)}>No</button>
            </>
          )}
          {done && !askDelete && <button className="btn ghost sm danger" onClick={() => setAskDelete(true)}>Delete</button>}
          {askDelete && (
            <>
              <button className="btn sm danger-fill" disabled={busy} onClick={del}>Yes, delete it</button>
              <button className="btn ghost sm" onClick={() => setAskDelete(false)}>No</button>
            </>
          )}
          {!done && next && !askCancel && (
            <button className="btn sm" disabled={busy} onClick={() => move(next)}>{nextLabel(o)}</button>
          )}
        </div>
      </div>
    </article>
  )
}

function Receipt({ o, s, onClose }) {
  const [mode, setMode] = useState('bill')

  return (
    <div className="scrim receipt-scrim" onClick={onClose}>
      <div className="receipt-wrap" onClick={(e) => e.stopPropagation()}>
        <div className="receipt-tabs" role="tablist" aria-label="Receipt type">
          <button type="button" className={mode === 'bill' ? 'btn' : 'btn ghost'} onClick={() => setMode('bill')}>Bill Receipt</button>
          <button type="button" className={mode === 'order' ? 'btn' : 'btn ghost'} onClick={() => setMode('order')}>Order Receipt</button>
        </div>

        <div className={`receipt ${mode === 'bill' ? '' : 'hidden-for-print'}`} id="receipt">
          <header className="receipt-head">
            <div className="receipt-brand">{s.name}</div>
            <div className="receipt-label">Customer Bill</div>
          </header>

          <p className="receipt-inline">{s.tagline}</p>
          <p className="receipt-inline">{s.address}</p>
          <p className="receipt-inline">{s.phone}</p>

          <div className="receipt-meta">
            <span>Order: {orderCode(o.id)}</span>
            <span>{TYPES[o.type]?.label}</span>
          </div>
          <div className="receipt-meta">
            <span>{new Date(o.createdAt).toLocaleString('en-GB')}</span>
            {o.type === 'dinein' && <span>Table {o.table}</span>}
          </div>
          <p className="receipt-inline">{o.name} · {o.phone}</p>
          {o.type === 'delivery' && <p className="receipt-inline">{o.address}</p>}

          <hr />
          {(Array.isArray(o?.items) ? o.items : []).map((l, index) => (
            <div className="r-row" key={l?.id || `bill-${index}`}><span>{Number(l?.qty) || 1} x {l?.name || 'Item'}</span><span>{money((Number(l?.price) || 0) * (Number(l?.qty) || 1), s.currency)}</span></div>
          ))}
          <hr />
          <div className="r-row"><span>Subtotal</span><span>{money(o.subtotal, s.currency)}</span></div>
          {o.deliveryFee > 0 && <div className="r-row"><span>Delivery</span><span>{money(o.deliveryFee, s.currency)}</span></div>}
          {o.tax > 0 && <div className="r-row"><span>Discount</span><span>-{money(o.tax, s.currency)}</span></div>}
          <div className="r-row r-total"><span>Total</span><span>{money(o.total, s.currency)}</span></div>
          <p className="center">Payment: {o.payment}</p>
          <p className="center">Thank you! See you again.</p>
        </div>

        <div className={`receipt receipt-order ${mode === 'order' ? '' : 'hidden-for-print'}`} id="order-receipt">
          <header className="receipt-head receipt-head-order">
            <div className="receipt-brand">{s.name}</div>
            <div className="receipt-label">Kitchen Copy</div>
          </header>

          <div className="receipt-meta">
            <span>Order: {orderCode(o.id)}</span>
            <span>{TYPES[o.type]?.label}</span>
          </div>
          <div className="receipt-meta">
            <span>{new Date(o.createdAt).toLocaleString('en-GB')}</span>
            {o.type === 'dinein' && <span>Table {o.table}</span>}
          </div>
          <p className="receipt-inline">Customer: {o.name}</p>
          <p className="receipt-inline">Phone: {o.phone}</p>
          {o.type === 'delivery' && <p className="receipt-inline">Address: {o.address}</p>}
          {o.note && <p className="receipt-inline">Note: {o.note}</p>}

          <hr />
          {(Array.isArray(o?.items) ? o.items : []).map((l, index) => (
            <div className="r-row" key={l?.id || `kitchen-${index}`}><span>{Number(l?.qty) || 1} x {l?.name || 'Item'}</span><span>{money((Number(l?.price) || 0) * (Number(l?.qty) || 1), s.currency)}</span></div>
          ))}
          <hr />
          <div className="r-row"><span>Subtotal</span><span>{money(o.subtotal, s.currency)}</span></div>
          {o.deliveryFee > 0 && <div className="r-row"><span>Delivery</span><span>{money(o.deliveryFee, s.currency)}</span></div>}
          <div className="r-row r-total"><span>Order Total</span><span>{money(o.total, s.currency)}</span></div>
        </div>

        <div className="receipt-actions">
          <button className="btn" onClick={() => window.print()}>Print {mode === 'bill' ? 'Bill Receipt' : 'Order Receipt'}</button>
          <button className="btn ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Menu */

const EMPTY_ITEM = { name: '', desc: '', price: '', category: '', image: '', available: true, popular: false, variantsText: '', flavoursText: '' }

function MenuTab({ menu, ready, s }) {
  const [edit, setEdit] = useState(null)
  const [delId, setDelId] = useState('')
  const [msg, setMsg] = useState('')
  const [search, setSearch] = useState('')

  const groups = useMemo(() => {
    const g = {}
    menu.forEach((m) => { (g[m.category || 'Other'] ||= []).push(m) })
    return Object.entries(g)
  }, [menu])
  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return groups
    return groups
      .map(([catName, items]) => [catName, items.filter((m) => {
        const text = `${m.name || ''} ${m.desc || ''} ${(m.category || 'Other')} ${(Array.isArray(m.flavours) ? m.flavours.join(' ') : '')} ${(Array.isArray(m.variants) ? m.variants.map((v) => v.label || v.name || '').join(' ') : '')}`.toLowerCase()
        return text.includes(q)
      })])
      .filter(([, items]) => items.length > 0)
  }, [groups, search])
  const cats = Array.from(new Set([...(Array.isArray(s.categories) ? s.categories : []), ...groups.map(([c]) => c)]))

  const quick = async (m, patch) => (await getBackend()).saveMenuItem({ id: m.id, ...patch })
  const remove = async (id) => {
    await (await getBackend()).deleteMenuItem(id)
    setDelId('')
  }
  const seed = async () => {
    const b = await getBackend()
    const did = await b.seedIfEmpty()
    setMsg(did ? 'Sample menu added.' : 'The menu already exists.')
  }

  return (
    <section>
      <div className="bar">
        <h2 className="h2">Menu ({menu.length} items)</h2>
        <button className="btn sm" onClick={() => setEdit({ ...EMPTY_ITEM })}>New item</button>
      </div>
      {msg && <p className="notice">{msg}</p>}

      {ready && menu.length === 0 && (
        <div className="empty">
          <h3>The menu is empty</h3>
          <p>Add a new item{!isDemo ? ' or load a sample menu.' : '.'}</p>
          {!isDemo && <button className="btn" onClick={seed}>Load sample menu</button>}
        </div>
      )}

      <div style={{ marginBottom: '1rem' }}>
        <label className="muted small" htmlFor="admin-menu-search">Search menu</label>
        <input
          id="admin-menu-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by item, category, flavour or size..."
          style={{ width: '100%', marginTop: '0.4rem' }}
        />
      </div>

      {filteredGroups.map(([c, items]) => (
        <div key={c} className="mgroup">
          <h3 className="mcat">{c}</h3>
          <ul className="mlist">
            {items.map((m) => (
              <li key={m.id} className={m.available === false ? 'off' : ''}>
                <div className="mname">
                  <b>{m.name}</b>
                  <span className="muted small">{m.desc}</span>
                  {(Array.isArray(m.variants) && m.variants.length > 0 || Array.isArray(m.flavours) && m.flavours.length > 0) && (
                    <span className="muted small">{Array.isArray(m.variants) && m.variants.length > 0 ? `Sizes: ${m.variants.map((v) => v.label || v.name || 'Option').join(', ')}` : ''}{Array.isArray(m.flavours) && m.flavours.length > 0 ? `${Array.isArray(m.variants) && m.variants.length > 0 ? ' • ' : ''}Flavours: ${m.flavours.join(', ')}` : ''}</span>
                  )}
                </div>
                <span className="price">{money(m.price, s.currency)}</span>
                <div className="actions">
                  <button className={'btn ghost sm' + (m.available === false ? '' : ' okish')} onClick={() => quick(m, { available: m.available === false })}>
                    {m.available === false ? 'Sold out' : 'Available'}
                  </button>
                  <button className="btn ghost sm" onClick={() => setEdit({
                    ...EMPTY_ITEM,
                    ...m,
                    variantsText: Array.isArray(m.variants) ? m.variants.map((v) => `${v.label || v.name || 'Option'}:${v.price}`).join('\n') : '',
                    flavoursText: Array.isArray(m.flavours) ? m.flavours.join(', ') : '',
                  })}>Edit</button>
                  {delId === m.id ? (
                    <>
                      <button className="btn sm danger-fill" onClick={() => remove(m.id)}>Yes, delete</button>
                      <button className="btn ghost sm" onClick={() => setDelId('')}>No</button>
                    </>
                  ) : (
                    <button className="btn ghost sm danger" onClick={() => setDelId(m.id)}>Delete</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {edit && <ItemForm item={edit} cats={cats} onClose={() => setEdit(null)} />}
    </section>
  )
}

function ItemForm({ item, cats, onClose }) {
  const [f, setF] = useState(item)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const save = async (e) => {
    e.preventDefault()
    if (!f.name.trim()) return setErr('Please enter the item name.')
    const basePrice = Number(f.price)
    if (!(basePrice >= 0) || f.price === '') return setErr('Please enter a valid price.')
    setBusy(true)
    setErr('')
    try {
      const variants = parseVariantList(f.variantsText || (Array.isArray(f.variants) ? f.variants : []))
      const flavours = normalizeFlavorList(f.flavoursText || (Array.isArray(f.flavours) ? f.flavours : []))
      const out = {
        name: f.name.trim(),
        desc: (f.desc || '').trim(),
        price: basePrice,
        category: (f.category || '').trim() || 'Other',
        image: (f.image || '').trim(),
        available: !!f.available,
        popular: !!f.popular,
        variants: variants.length ? variants : [],
        flavours: flavours,
      }
      if (f.id) out.id = f.id
      await (await getBackend()).saveMenuItem(out)
      showAdminAlert('Menu item saved successfully.')
      onClose()
    } catch (x) {
      const msg = x?.message || 'Could not save. Please check your login and internet connection.'
      setErr(msg)
      showAdminAlert(msg)
      setBusy(false)
    }
  }

  return (
    <div className="scrim" onClick={onClose}>
      <form className="modal card" onSubmit={save} onClick={(e) => e.stopPropagation()}>
        <h2 className="h2">{f.id ? 'Edit item' : 'New item'}</h2>
        <label htmlFor="i-name">Name</label>
        <input id="i-name" value={f.name} onChange={set('name')} />
        <label htmlFor="i-desc">Description</label>
        <textarea id="i-desc" rows={2} value={f.desc} onChange={set('desc')} />
        <div className="two">
          <div>
            <label htmlFor="i-price">Base price</label>
            <input id="i-price" inputMode="numeric" value={f.price} onChange={set('price')} />
          </div>
          <div>
            <label htmlFor="i-cat">Category</label>
            <input id="i-cat" list="cats" value={f.category} onChange={set('category')} />
            <datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
        </div>
        <label htmlFor="i-variants">Variant prices (optional)</label>
        <textarea id="i-variants" rows={3} value={f.variantsText ?? ''} onChange={set('variantsText')} placeholder={'Small:700\nMedium:1100\nLarge:1500'} />
        <label htmlFor="i-flavours">Flavours (optional)</label>
        <textarea id="i-flavours" rows={2} value={f.flavoursText ?? ''} onChange={set('flavoursText')} placeholder={'Cheese, Tikka, Fajita'} />
        <label htmlFor="i-img">Image URL (optional)</label>
        <input id="i-img" value={f.image} onChange={set('image')} placeholder="https://..." />
        <label className="check"><input type="checkbox" checked={!!f.available} onChange={set('available')} /> Available</label>
        <label className="check"><input type="checkbox" checked={!!f.popular} onChange={set('popular')} /> Mark as popular</label>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="actions end">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </div>
  )
}

/* ----------------------------------------------------------------- Banner */

function AdminsTab({ s, user, admins, ready }) {
  const ownerEmail = String(s.ownerEmail || 'hashfoodweb@gmail.com').trim().toLowerCase()
  const isOwner = !!user?.email && (
    user.email.trim().toLowerCase() === ownerEmail ||
    user.email.trim().toLowerCase() === DEMO_EMAIL ||
    user.email.trim().toLowerCase() === 'hashfoodweb@gmail.com'
  )
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'admin' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!isOwner) {
      setMsg('Only the owner can create a new admin.')
      return
    }
    if (!form.name.trim() || !form.email.trim() || !form.password.trim()) {
      setMsg('Please fill in the name, email and password.')
      return
    }
    setBusy(true)
    setMsg('')
    try {
      const b = await getBackend()
      const result = await b.createAdminUser({
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
      })
      if (form.role === 'owner' || !ownerEmail) {
        await b.saveSettings({ ownerEmail: result.email })
      }
      setMsg(`Admin ${result.name} created successfully.`)
      showAdminAlert(`Admin ${result.name} created successfully.`)
      setForm({ name: '', email: '', password: '', role: 'admin' })
    } catch (x) {
      const error = x?.message || 'Could not create the admin account.'
      setMsg(error)
      showAdminAlert(error)
    }
    setBusy(false)
  }

  return (
    <section>
      <div className="bar">
        <h2 className="h2">Admin accounts</h2>
        <span className="muted small">{ready ? `${admins.length} members` : 'Loading...'}</span>
      </div>

      <div className="card form-wide">
        <h3 className="h3">Current admins</h3>
        {admins.length === 0 ? (
          <p className="muted">No admins yet.</p>
        ) : (
          <div className="stack-list">
            {admins.map((admin) => (
              <div key={admin.id} className="list-row">
                <div>
                  <b>{admin.name || admin.email || 'Admin'}</b>
                  <div className="muted small">{admin.email}</div>
                </div>
                <span className={'tag ' + (admin.role === 'owner' ? 'ok' : 'ghost')}>{admin.role || 'admin'}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <form className="card form-wide" onSubmit={submit}>
        <h3 className="h3">Add new admin</h3>
        {!isOwner && <p className="notice">Only the owner can add new admin accounts.</p>}
        <div className="two">
          <div>
            <label htmlFor="admin-name">Full name</label>
            <input id="admin-name" value={form.name} onChange={(e) => setForm((x) => ({ ...x, name: e.target.value }))} disabled={!isOwner} />
          </div>
          <div>
            <label htmlFor="admin-role">Role</label>
            <select id="admin-role" value={form.role} onChange={(e) => setForm((x) => ({ ...x, role: e.target.value }))} disabled={!isOwner}>
              <option value="admin">Admin</option>
              <option value="owner">Owner</option>
            </select>
          </div>
          <div>
            <label htmlFor="admin-email">Email</label>
            <input id="admin-email" type="email" value={form.email} onChange={(e) => setForm((x) => ({ ...x, email: e.target.value }))} disabled={!isOwner} />
          </div>
          <div>
            <label htmlFor="admin-pass">Password</label>
            <input id="admin-pass" type="password" value={form.password} onChange={(e) => setForm((x) => ({ ...x, password: e.target.value }))} disabled={!isOwner} />
          </div>
        </div>
        {msg && <p className="notice">{msg}</p>}
        <div className="actions end">
          <button type="submit" className="btn" disabled={busy || !isOwner}>{busy ? 'Creating...' : 'Create admin'}</button>
        </div>
      </form>
    </section>
  )
}

function BannerTab({ s }) {
  const makeSlide = (slide = {}) => ({
    text: slide.text || '',
    cta: slide.cta || 'Order now',
    link: slide.link || '#menu',
    image: slide.image || '',
    alt: slide.alt || '',
    color: slide.color || '#d97706',
  })

  const [f, setF] = useState({
    ...s,
    bannerEnabled: !!s.bannerEnabled,
    bannerText: s.bannerText || '',
    bannerCta: s.bannerCta || 'Order now',
    bannerLink: s.bannerLink || '#menu',
    bannerImage: s.bannerImage || '',
    bannerImageAlt: s.bannerImageAlt || '',
    bannerColor: s.bannerColor || '#d97706',
    bannerAutoRotate: s.bannerAutoRotate !== false,
    bannerInterval: s.bannerInterval || 5,
    bannerSlides: Array.isArray(s.bannerSlides) && s.bannerSlides.length ? s.bannerSlides.map(makeSlide) : [makeSlide({
      text: s.bannerText || 'Free delivery on orders above Rs. 2500',
      cta: s.bannerCta || 'Order now',
      link: s.bannerLink || '#menu',
      image: s.bannerImage || '',
      alt: s.bannerImageAlt || '',
      color: s.bannerColor || '#d97706',
    })],
  })
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const slides = Array.isArray(s.bannerSlides) && s.bannerSlides.length
      ? s.bannerSlides.map(makeSlide)
      : [makeSlide({
        text: s.bannerText || '',
        cta: s.bannerCta || 'Order now',
        link: s.bannerLink || '#menu',
        image: s.bannerImage || '',
        alt: s.bannerImageAlt || '',
        color: s.bannerColor || '#d97706',
      })]
    setF((x) => ({
      ...x,
      ...s,
      bannerEnabled: !!s.bannerEnabled,
      bannerText: s.bannerText || '',
      bannerCta: s.bannerCta || 'Order now',
      bannerLink: s.bannerLink || '#menu',
      bannerImage: s.bannerImage || '',
      bannerImageAlt: s.bannerImageAlt || '',
      bannerColor: s.bannerColor || '#d97706',
      bannerAutoRotate: s.bannerAutoRotate !== false,
      bannerInterval: s.bannerInterval || 5,
      bannerSlides: slides,
    }))
  }, [s])

  const updateSlide = (index, key, value) => setF((x) => ({
    ...x,
    bannerSlides: x.bannerSlides.map((slide, i) => (i === index ? { ...slide, [key]: value } : slide)),
  }))

  const addSlide = () => setF((x) => ({
    ...x,
    bannerSlides: [...x.bannerSlides, makeSlide({
      text: '', cta: 'Learn more', link: '#menu', image: '', alt: '', color: x.bannerColor || '#d97706',
    })],
  }))

  const removeSlide = (index) => setF((x) => ({
    ...x,
    bannerSlides: x.bannerSlides.filter((_, i) => i !== index),
  }))

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    setSaved('')
    try {
      const slides = (f.bannerSlides || []).map((slide) => ({
        text: (slide.text || '').trim(),
        cta: (slide.cta || '').trim() || 'Order now',
        link: (slide.link || '').trim() || '#menu',
        image: (slide.image || '').trim(),
        alt: (slide.alt || '').trim(),
        color: (slide.color || '').trim() || '#d97706',
      })).filter((slide) => slide.text || slide.image || slide.cta || slide.link)

      const first = slides[0] || {
        text: (f.bannerText || '').trim(),
        cta: (f.bannerCta || '').trim() || 'Order now',
        link: (f.bannerLink || '').trim() || '#menu',
        image: (f.bannerImage || '').trim(),
        alt: (f.bannerImageAlt || '').trim(),
        color: (f.bannerColor || '').trim() || '#d97706',
      }

      await (await getBackend()).saveSettings({
        bannerEnabled: !!f.bannerEnabled,
        bannerText: first.text,
        bannerCta: first.cta,
        bannerLink: first.link,
        bannerImage: first.image,
        bannerImageAlt: first.alt,
        bannerColor: first.color,
        bannerAutoRotate: !!f.bannerAutoRotate,
        bannerInterval: Math.max(2, Number(f.bannerInterval) || 5),
        bannerSlides: slides.length ? slides : [first],
      })
      const success = 'Banner settings saved successfully.'
      setSaved(success)
      showAdminAlert(success)
    } catch (x) {
      const msg = x?.message || 'Could not save banner. Check your connection and try again.'
      setSaved(msg)
      showAdminAlert(msg)
    }
    setBusy(false)
  }

  return (
    <section>
      <form className="card form-wide" onSubmit={save}>
        <h2 className="h2">Multi-slide banner</h2>
        <label className="check"><input type="checkbox" checked={!!f.bannerEnabled} onChange={(e) => setF((x) => ({ ...x, bannerEnabled: e.target.checked }))} /> Enable banner</label>

        <div className="two">
          <div>
            <label htmlFor="b-auto">Auto rotate</label>
            <label className="check small-check"><input id="b-auto" type="checkbox" checked={!!f.bannerAutoRotate} onChange={(e) => setF((x) => ({ ...x, bannerAutoRotate: e.target.checked }))} /> Rotate slides automatically</label>
          </div>
          <div>
            <label htmlFor="b-interval">Slide duration (seconds)</label>
            <input id="b-interval" type="number" min="2" step="1" value={f.bannerInterval || 5} onChange={(e) => setF((x) => ({ ...x, bannerInterval: e.target.value }))} />
          </div>
        </div>

        {(f.bannerSlides || []).map((slide, index) => (
          <div key={index} className="card form-subcard">
            <div className="actions end">
              <h3 className="h3">Slide {index + 1}</h3>
              {f.bannerSlides.length > 1 && <button type="button" className="btn ghost sm danger" onClick={() => removeSlide(index)}>Remove</button>}
            </div>

            <div className="two">
              <div>
                <label>Text</label>
                <input value={slide.text} onChange={(e) => updateSlide(index, 'text', e.target.value)} />
              </div>
              <div>
                <label>Button text</label>
                <input value={slide.cta} onChange={(e) => updateSlide(index, 'cta', e.target.value)} />
              </div>
              <div>
                <label>Button link</label>
                <input value={slide.link} onChange={(e) => updateSlide(index, 'link', e.target.value)} placeholder="#menu or https://..." />
              </div>
              <div>
                <label>Accent color</label>
                <input type="color" value={slide.color || '#d97706'} onChange={(e) => updateSlide(index, 'color', e.target.value)} />
              </div>
            </div>

            <label>Image URL</label>
            <input value={slide.image} onChange={(e) => updateSlide(index, 'image', e.target.value)} placeholder="https://example.com/banner.jpg" />

            <label>Image alt text</label>
            <input value={slide.alt} onChange={(e) => updateSlide(index, 'alt', e.target.value)} placeholder="Special food banner" />
          </div>
        ))}

        <button type="button" className="btn ghost" onClick={addSlide}>Add slide</button>

        <div className="card form-subcard">
          <h3 className="h3">Preview</h3>
          <div className="promo-banner preview" style={{ '--banner-accent': (f.bannerSlides?.[0]?.color || '#d97706'), backgroundImage: f.bannerSlides?.[0]?.image ? `url(${f.bannerSlides[0].image})` : 'none' }}>
            <div className="promo-banner-inner">
              <span>{(f.bannerSlides?.[0]?.text || 'Your banner text appears here')}</span>
              {(f.bannerSlides?.[0]?.link || '#menu') && <a href={f.bannerSlides?.[0]?.link || '#menu'}>{f.bannerSlides?.[0]?.cta || 'Learn more'}</a>}
            </div>
          </div>
        </div>

        <div className="actions end">
          {saved && <span className="muted small">{saved}</span>}
          <button className="btn" disabled={busy}>{busy ? 'Saving...' : 'Save banner'}</button>
        </div>
      </form>
    </section>
  )
}

/* ----------------------------------------------------------------- Sales */

function Sales({ orders, s }) {
  const safeOrders = Array.isArray(orders) ? orders : []
  const [range, setRange] = useState('today')
  const [confirmReset, setConfirmReset] = useState(false)
  const from = range === 'today' ? startOfDay() : range === '7' ? startOfDay() - 6 * 864e5 : range === '30' ? startOfDay() - 29 * 864e5 : 0
  const inRange = safeOrders.filter((o) => (Number(o?.createdAt) || 0) >= from)
  const sold = inRange.filter((o) => o.status === 'completed')
  const pending = inRange.filter((o) => o.status !== 'completed' && o.status !== 'cancelled')
  const cancelled = inRange.filter((o) => o.status === 'cancelled')
  const revenue = sold.reduce((a, o) => a + (Number(o?.total) || 0), 0)

  const resetSales = async () => {
    try {
      const backend = await getBackend()
      const remaining = safeOrders.filter((o) => o.status !== 'completed')
      const completedIds = safeOrders.filter((o) => o.status === 'completed').map((o) => o.id)
      for (const id of completedIds) {
        await backend.updateOrder(id, { status: 'cancelled' })
      }
      await Promise.all(remaining.map((o) => backend.updateOrder(o.id, { status: o.status })))
      setConfirmReset(false)
      showAdminAlert('Sales reset successfully.')
    } catch (x) {
      showAdminAlert(x?.message || 'Could not reset sales.')
    }
  }

  const byType = Object.keys(TYPES).map((k) => {
    const list = sold.filter((o) => o.type === k)
    return { k, n: list.length, sum: list.reduce((a, o) => a + o.total, 0) }
  })
  const maxType = Math.max(1, ...byType.map((t) => t.sum))

  const top = useMemo(() => {
    const m = {}
    sold.forEach((o) => (Array.isArray(o.items) ? o.items : []).forEach((l) => {
      const name = l.name || 'Item'
      const qty = Number(l.qty) || 1
      const price = Number(l.price) || 0
      const x = (m[name] ||= { name, qty: 0, sum: 0 })
      x.qty += qty
      x.sum += qty * price
    }))
    return Object.values(m).sort((a, b) => b.qty - a.qty).slice(0, 8)
  }, [sold])

  const days = Array.from({ length: 7 }, (_, i) => {
    const d0 = startOfDay() - (6 - i) * 864e5
    const sum = orders.filter((o) => o.status === 'completed' && o.createdAt >= d0 && o.createdAt < d0 + 864e5).reduce((a, o) => a + o.total, 0)
    return { d0, sum }
  })
  const maxDay = Math.max(1, ...days.map((d) => d.sum))

  return (
    <section>
      <div className="bar">
        <h2 className="h2">Sales</h2>
        <div className="seg small">
          {[['today', 'Today'], ['7', '7 days'], ['30', '30 days'], ['all', 'All']].map(([k, l]) => (
            <button key={k} className={range === k ? 'on' : ''} onClick={() => setRange(k)}>{l}</button>
          ))}
        </div>
        <button className="btn ghost danger sm" onClick={() => setConfirmReset(true)}>Reset sales</button>
      </div>

      <div className="stats">
        <div className="stat"><span>Sales (completed orders)</span><b>{money(revenue, s.currency)}</b></div>
        <div className="stat"><span>Completed orders</span><b>{sold.length}</b></div>
        <div className="stat"><span>Average order</span><b>{money(sold.length ? revenue / sold.length : 0, s.currency)}</b></div>
        <div className="stat"><span>Open / cancelled</span><b>{pending.length} / {cancelled.length}</b></div>
      </div>

      <div className="two-col">
        <div className="card">
          <h3 className="h3">By order type</h3>
          {byType.map((t) => (
            <div className="hbar" key={t.k}>
              <span>{TYPES[t.k].label} <small>({t.n})</small></span>
              <div className="track"><div style={{ width: (t.sum / maxType) * 100 + '%' }} /></div>
              <b>{money(t.sum, s.currency)}</b>
            </div>
          ))}
        </div>
        <div className="card">
          <h3 className="h3">Last 7 days</h3>
          <div className="vbars">
            {days.map((d) => (
              <div key={d.d0} className="vbar">
                <b>{d.sum ? Math.round(d.sum / 1000 * 10) / 10 + 'k' : ''}</b>
                <div className="col"><div style={{ height: (d.sum / maxDay) * 100 + '%' }} /></div>
                <span>{new Date(d.d0).toLocaleDateString('en-GB', { weekday: 'short' })}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="h3">Best-selling dishes</h3>
        {top.length === 0 ? <p className="muted">No completed orders in this period.</p> : (
          <table className="tbl">
            <thead><tr><th>Dish</th><th className="r">Qty</th><th className="r">Sale</th></tr></thead>
            <tbody>
              {top.map((t) => (
                <tr key={t.name}><td>{t.name}</td><td className="r">{t.qty}</td><td className="r">{money(t.sum, s.currency)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {confirmReset && (
        <div className="scrim" onClick={() => setConfirmReset(false)}>
          <div className="modal card" onClick={(e) => e.stopPropagation()}>
            <h2 className="h2">Reset sales</h2>
            <p className="muted">Are you sure you want to reset your sales? This action will clear the completed sales history.</p>
            <div className="actions end">
              <button type="button" className="btn ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
              <button type="button" className="btn danger-fill" onClick={resetSales}>Yes, reset</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

/* -------------------------------------------------------------- Settings */

function SettingsTab({ s }) {
  const [f, setF] = useState({
    ...s,
    categoriesText: (s.categories || []).join(', '),
    socialLinks: Array.isArray(s.socialLinks) ? s.socialLinks.map((link) => ({ name: link?.name || '', url: link?.url || '' })) : [],
  })
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  useEffect(() => {
    setF((x) => ({
      ...x,
      ...s,
      categoriesText: (s.categories || []).join(', '),
      socialLinks: Array.isArray(s.socialLinks) ? s.socialLinks.map((link) => ({ name: link?.name || '', url: link?.url || '' })) : [],
    }))
  }, [s])

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    setSaved('')
    try {
      const num = (k) => Math.max(0, Number(f[k]) || 0)
      const categories = Array.from(new Set((f.categoriesText || '')
        .split(/[\n,]+/)
        .map((x) => x.trim())
        .filter(Boolean)))
      const socialLinks = (f.socialLinks || [])
        .map((link) => ({ name: String(link?.name || '').trim(), url: String(link?.url || '').trim() }))
        .filter((link) => link.name && link.url)
      await (await getBackend()).saveSettings({
        name: f.name.trim() || 'HashFood',
        tagline: f.tagline.trim(),
        phone: f.phone.trim(),
        address: f.address.trim(),
        hours: f.hours.trim(),
        ownerEmail: (f.ownerEmail || '').trim().toLowerCase(),
        currency: f.currency.trim() || 'Rs.',
        deliveryFee: num('deliveryFee'),
        freeDeliveryAbove: num('freeDeliveryAbove'),
        minOrder: num('minOrder'),
        taxPct: num('taxPct'),
        tables: Math.round(num('tables')),
        bannerEnabled: !!f.bannerEnabled,
        bannerText: f.bannerText.trim(),
        bannerCta: f.bannerCta.trim(),
        bannerLink: f.bannerLink.trim(),
        bannerColor: f.bannerColor.trim() || '#d97706',
        categories,
        socialLinks,
      })
      const success = 'Saved successfully.'
      setSaved(success)
      showAdminAlert(success)
    } catch (x) {
      const msg = x?.message || 'Could not save. Please check your login and internet connection.'
      setSaved(msg)
      showAdminAlert(msg)
    }
    setBusy(false)
  }

  return (
    <section>
      <form className="card form-wide" onSubmit={save}>
        <h2 className="h2">Restaurant settings</h2>
        <div className="two">
          <div><label htmlFor="s-name">Name</label><input id="s-name" value={f.name} onChange={set('name')} /></div>
          <div><label htmlFor="s-tag">Tagline</label><input id="s-tag" value={f.tagline} onChange={set('tagline')} /></div>
          <div><label htmlFor="s-phone">Phone</label><input id="s-phone" value={f.phone} onChange={set('phone')} /></div>
          <div><label htmlFor="s-hours">Hours</label><input id="s-hours" value={f.hours} onChange={set('hours')} /></div>
        </div>
        <label htmlFor="s-addr">Address</label>
        <input id="s-addr" value={f.address} onChange={set('address')} />

        <div className="card form-subcard">
          <h3 className="h3">Custom categories</h3>
          <textarea rows={4} value={f.categoriesText} onChange={(e) => setF((x) => ({ ...x, categoriesText: e.target.value }))} placeholder="Burgers, Shawarma, Rolls, Mains" />
          <p className="muted small">Separate categories with commas or new lines. The customer page will filter items by these categories.</p>
        </div>

        <div className="card form-subcard">
          <h3 className="h3">Social media links</h3>
          {(f.socialLinks || []).map((link, index) => (
            <div key={index} className="two">
              <div>
                <label>Label</label>
                <input value={link.name} onChange={(e) => setF((x) => ({
                  ...x,
                  socialLinks: (x.socialLinks || []).map((item, i) => i === index ? { ...item, name: e.target.value } : item),
                }))} placeholder="Instagram" />
              </div>
              <div>
                <label>URL</label>
                <input value={link.url} onChange={(e) => setF((x) => ({
                  ...x,
                  socialLinks: (x.socialLinks || []).map((item, i) => i === index ? { ...item, url: e.target.value } : item),
                }))} placeholder="https://instagram.com/yourpage" />
              </div>
            </div>
          ))}
          <button type="button" className="btn ghost" onClick={() => setF((x) => ({ ...x, socialLinks: [...(x.socialLinks || []), { name: '', url: '' }] }))}>Add social link</button>
        </div>

        <div className="two">
          <div><label htmlFor="s-owner">Owner email</label><input id="s-owner" type="email" value={f.ownerEmail || ''} onChange={set('ownerEmail')} /></div>
          <div><label htmlFor="s-cur">Currency</label><input id="s-cur" value={f.currency} onChange={set('currency')} /></div>
          <div><label htmlFor="s-fee">Delivery fee</label><input id="s-fee" inputMode="numeric" value={f.deliveryFee} onChange={set('deliveryFee')} /></div>
          <div><label htmlFor="s-free">Free delivery above</label><input id="s-free" inputMode="numeric" value={f.freeDeliveryAbove} onChange={set('freeDeliveryAbove')} /></div>
          <div><label htmlFor="s-min">Minimum order</label><input id="s-min" inputMode="numeric" value={f.minOrder} onChange={set('minOrder')} /></div>
          <div><label htmlFor="s-tax">Discount (%)</label><input id="s-tax" inputMode="decimal" value={f.taxPct} onChange={set('taxPct')} /></div>
          <div><label htmlFor="s-tables">Number of tables</label><input id="s-tables" inputMode="numeric" value={f.tables} onChange={set('tables')} /></div>
          <div></div>
        </div>
        <div className="actions end">
          {saved && <span className="muted small">{saved}</span>}
          <button className="btn" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>
        </div>
      </form>

      {isDemo && (
        <div className="card">
          <h3 className="h3">Demo data</h3>
          <p className="muted small">Reset everything back to the original demo data when needed.</p>
          <button className="btn ghost" onClick={async () => { await (await getBackend()).resetDemo(); window.location.reload() }}>Reset demo data</button>
        </div>
      )}
    </section>
  )
}
