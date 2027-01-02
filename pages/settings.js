import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import MenuBar from '../components/MenuBar'
import Sheet from '../components/Sheet'
import Switch from '../components/Switch'
import TopBar from '../components/TopBar'
import { api } from '../utils/api'

export default function Settings({ user, refresh, showToast }) {
  const router = useRouter()
  const [account, setAccount] = useState(null)
  const [hidden, setHidden] = useState([])
  const [popup, setPopup] = useState(null) // 'help' or 'delete'
  const [text, setText] = useState('')

  function load() {
    Promise.all([api('/account'), api('/safety/blocked')]).then(([account, hidden]) => {
      setAccount(account)
      setHidden(hidden)
    }).catch((error) => showToast(error.message))
  }
  useEffect(() => {
    load()
    api('/notifications/read', 'PUT').catch(() => {})
  }, [])

  async function run(path, method, body, message) {
    try {
      await api(path, method, body)
      await refresh()
      if (message) showToast(message)
      return true
    } catch (error) {
      showToast(error.message)
    }
  }

  async function leave(path, method, body) {
    if (!await run(path, method, body)) return
    localStorage.removeItem('mia-missions')
    router.push('/')
  }

  async function changePlan() {
    const premium = account.plan === 'premium'
    if (await run('/account/plan', 'PUT', { plan: premium ? 'free' : 'premium' }, premium ? 'You are on the free plan' : 'You are premium now')) load()
  }

  async function sendHelp() {
    if (!await run('/safety/support', 'POST', { details: text }, 'We got your message')) return
    setText('')
    setPopup(null)
  }

  if (!account || !user.notifications) return null
  const kinds = [['likes', 'Pokes and likes'], ['matches', 'Matches'], ['messages', 'Messages'], ['unlocks', 'Incognito matches']]

  return (
    <>
      <TopBar title="Settings" back="/me" />
      <div className="body">
        {user.news.length > 0 && <><h3 className="lab">Latest</h3><div className="grp">{user.news.slice(0, 5).map((item) => <Link key={item.id} href={item.link || '/me'} className="opt"><span>{item.text}</span><small>{item.when}</small></Link>)}</div></>}

        <h3 className="lab">Notifications</h3>
        <div className="solo switches">{kinds.map(([id, label]) => <Switch key={id} label={label} checked={user.notifications[id]} onChange={(value) => run('/profile/notifications', 'PUT', { [id]: value })} />)}</div>

        <h3 className="lab">Privacy</h3>
        <div className="solo switches">
          <Switch label="Show me in Discover" checked={user.discoverable} onChange={(value) => run('/profile', 'PUT', { discoverable: value })} />
          <Switch label="Use my interests in Incognito" note="Without your name or photos" checked={user.anonymousDiscovery} onChange={(value) => run('/profile', 'PUT', { anonymousDiscovery: value })} />
        </div>
        {hidden.length > 0 && <><h3 className="lab">Hidden people</h3><div className="grp">{hidden.map((person) => <button key={person.userId} className="opt" onClick={async () => { if (await run('/safety/unblock', 'POST', { userId: person.userId }, person.firstName + ' is back')) load() }}><span>{person.firstName}</span><small>Show again</small></button>)}</div></>}

        <h3 className="lab">Account</h3>
        <div className="grp">
          <p className="opt"><span>Email</span><small>{account.email}</small></p>
          <p className="opt"><span>Phone</span><small>{account.phone}</small></p>
          <Link href="/signup?edit=yes&step=3" className="opt"><span>Password</span><small>Change ›</small></Link>
          <button className="opt" onClick={changePlan}><span>Plan</span><small>{account.plan === 'premium' ? 'Premium, go back to free' : 'Free, go premium'} ›</small></button>
          <button className="opt" onClick={() => setPopup('help')}><span>Help</span><small>Write to us ›</small></button>
          <button className="opt" onClick={() => leave('/auth/logout', 'POST')}><span>Log out</span><small>›</small></button>
          <button className="opt" onClick={() => leave('/auth/logout-all', 'POST')}><span>Log out on every device</span><small>›</small></button>
        </div>
        <button className="alt" style={{ marginTop: 8 }} onClick={() => setPopup('delete')}>Delete my account</button>
      </div>
      <MenuBar active="Me" user={user} />

      {popup === 'help' && (
        <Sheet title="How can we help?" onClose={() => setPopup(null)}>
          <textarea className="in" maxLength="2000" placeholder="Your message" aria-label="Your message" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="go" style={{ marginTop: 12 }} disabled={text.trim() === ''} onClick={sendHelp}>Send</button>
        </Sheet>
      )}
      {popup === 'delete' && (
        <Sheet title="Delete your account?" onClose={() => setPopup(null)}>
          <p>This deletes your profile, photos, likes and chats for good.</p>
          <button className="go" style={{ marginTop: 12 }} onClick={() => leave('/account', 'DELETE', { confirm: 'DELETE' })}>Delete everything</button>
        </Sheet>
      )}
    </>
  )
}
