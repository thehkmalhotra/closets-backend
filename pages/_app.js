import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import Head from 'next/head'
import { getNextPage } from '../utils/api'
import { loadNews, loadUser, newUser } from '../utils/user'
import '../styles/globals.css'
import '../styles/admin.css'

const publicPages = ['/', '/login', '/testlogin', '/signup']

export default function App({ Component, pageProps }) {
  const router = useRouter()
  const [user, setUser] = useState(newUser)
  const [ready, setReady] = useState(false)
  const [toast, setToast] = useState({ text: '', open: false, undo: null })
  const timer = useRef(null)

  const isAdmin = router.pathname.startsWith('/admin')
  const loggedIn = user.status.loggedIn && !user.status.missing

  // Get the user from the backend. Pages call this after they save something.
  async function refresh() {
    try {
      const data = await loadUser()
      setUser((old) => ({ ...(data.status.loggedIn ? old : newUser), ...data }))
      return data
    } catch (error) {
      showToast(error.message)
    }
  }

  // Load the user once, when the app opens
  useEffect(() => {
    if (isAdmin) return
    const saved = localStorage.getItem('mia-missions')
    if (saved) setUser((old) => ({ ...old, ...JSON.parse(saved) }))
    refresh().then(() => setReady(true))
  }, [isAdmin])

  // Remember which missions the user skipped
  useEffect(() => {
    if (ready) localStorage.setItem('mia-missions', JSON.stringify({ later: user.later, popups: user.popups }))
  }, [user.later, user.popups, ready])

  // Send people to the right page
  useEffect(() => {
    if (!ready || isAdmin) return
    if (!loggedIn && !publicPages.includes(router.pathname)) router.replace(user.status.loggedIn ? '/signup?step=1' : '/')
    if (loggedIn && router.pathname === '/') router.replace(getNextPage(user.status))
    if (loggedIn && !user.active && ['/discover', '/incognito'].includes(router.pathname)) router.replace('/missions')
  }, [ready, loggedIn, user.active, router.pathname])

  // Ask for new likes, matches and messages every few seconds
  useEffect(() => {
    if (!loggedIn || isAdmin) return
    const timer = setInterval(async () => {
      if (document.hidden && !('Notification' in window && Notification.permission === 'granted')) return
      const data = await loadNews().catch(() => null)
      if (data) setUser((old) => ({ ...old, ...data }))
    }, 6000)
    return () => clearInterval(timer)
  }, [loggedIn, isAdmin])

  // Tell the user about something new
  const lastNews = useRef(null)
  useEffect(() => {
    if (!loggedIn) return void (lastNews.current = null)
    const newest = user.news?.[0]
    if (lastNews.current !== null && newest && newest.id !== lastNews.current && !newest.read) {
      if (!newest.link?.startsWith(router.asPath)) showToast(newest.text)
      try {
        if (document.hidden && Notification.permission === 'granted') new Notification('MIA', { body: newest.text })
      } catch {
        console.log('This browser only shows notifications inside the app')
      }
    }
    lastNews.current = newest?.id || ''
  }, [user.news, loggedIn])

  // A small message. Pass an undo function to also show an "Undo" button.
  function showToast(text, undo) {
    clearTimeout(timer.current)
    setToast({ text: text, open: true, undo: undo || null })
    timer.current = setTimeout(hideToast, undo ? 5000 : 3000)
  }

  function hideToast() {
    setToast((old) => ({ ...old, open: false }))
  }

  // Every part of the app has its own background colour
  let color = 'rose'
  if (router.pathname === '/') color = 'pink'
  if (router.pathname === '/matches') color = 'violet'
  if (router.pathname === '/messages' || router.pathname === '/chat') color = 'blue'
  if (router.pathname === '/signup') {
    const step = Number(router.query.step || 1)
    color = step < 5 ? 'pink' : step < 12 ? 'violet' : 'blue'
  }

  if (isAdmin) {
    return (
      <>
        <Head><title>MIA admin</title><meta name="viewport" content="width=device-width, initial-scale=1" /></Head>
        {toast.open && toast.text && <button className="admintoast" role="status" onClick={hideToast}>{toast.text}</button>}
        <main className="admin"><Component {...pageProps} toast={showToast} /></main>
      </>
    )
  }

  return (
    <>
      <Head>
        <title>MIA</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </Head>

      {/* Computers only see this message. See "desktop" in globals.css */}
      <div className="desktop">
        <section className="ref">
          <h2>MIA lives{'\n'}on your phone</h2>
          <p className="hd">//open it on a mobile device</p>
          <p className="tx">This app is made for small screens. Open this same link on your phone to start.</p>
        </section>
      </div>

      <div id="phone" className={color}>
        <div id="app">
          {ready && <Component {...pageProps} user={user} setUser={setUser} refresh={refresh} showToast={showToast} />}
        </div>
        <div id="toast" role="status" className={(toast.open ? 'on' : '') + (toast.undo ? ' act' : '')}>
          <span>{toast.text}</span>
          {toast.undo && <button onClick={() => { toast.undo(); hideToast() }}>Undo</button>}
        </div>
      </div>
    </>
  )
}
