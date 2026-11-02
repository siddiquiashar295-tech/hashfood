import { useEffect, useState } from 'react'
import Customer from './pages/Customer'
import Track from './pages/Track'
import Admin from './pages/Admin'
import { useSettings } from './store'

// Routes support both the hash format and direct deployment paths: /admin, /admin/hashfood, /track/<id>.
const readRoute = () => {
  const path = (window.location.pathname || '/').replace(/\/+$/, '') || '/'
  const hash = (window.location.hash || '').replace(/^#\/?/, '')
  const segs = path.split('/').filter(Boolean)

  if (hash === 'admin' || hash.startsWith('admin/')) return { page: 'admin' }
  if (hash.startsWith('track-')) return { page: 'track', id: hash.slice(6) }
  if (segs[0] === 'admin') return { page: 'admin' }
  if (segs[0] === 'track' && segs[1]) return { page: 'track', id: segs[1] }
  return { page: 'home' }
}

export default function App() {
  const [route, setRoute] = useState(readRoute)
  const [s] = useSettings()

  useEffect(() => {
    const on = () => {
      setRoute(readRoute())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    window.addEventListener('popstate', on)
    return () => {
      window.removeEventListener('hashchange', on)
      window.removeEventListener('popstate', on)
    }
  }, [])

  useEffect(() => {
    document.title = route.page === 'admin' ? `${s.name} Admin` : s.name
  }, [route.page, s.name])

  if (route.page === 'admin') return <Admin />
  if (route.page === 'track') return <Track id={route.id} />
  return <Customer />
}
