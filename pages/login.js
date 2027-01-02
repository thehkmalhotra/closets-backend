import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import Icon from '../components/Icon'
import Ring from '../components/Ring'
import { api, getNextPage } from '../utils/api'

export default function Login({ user, refresh, showToast }) {
  const router = useRouter()
  const [contact, setContact] = useState('')
  const [secret, setSecret] = useState('')
  const [useCode, setUseCode] = useState(false)

  async function sendCode() {
    try {
      await api('/auth/code', 'POST', { contact })
      setSecret('')
      setUseCode(true)
      showToast('Code sent')
    } catch (error) {
      showToast(error.message)
    }
  }

  async function onSubmit(e) {
    e.preventDefault()
    try {
      const status = useCode ? await api('/auth/verify', 'POST', { contact, code: secret }) : await api('/auth/login', 'POST', { contact, password: secret })
      await refresh()
      router.push(getNextPage(status))
    } catch (error) {
      showToast(error.message)
    }
  }

  return (
    <>
      <div className="bar">
        <Link href="/" className="bk" aria-label="Back"><span><Icon name="back" /></span></Link>
        <strong>Sign in</strong>
      </div>
      <div className="onb">
        <form className="ref mis" onSubmit={onSubmit}>
          <h2>Good to see you again</h2>
          <p className="hd">//sign in</p>
          <Ring percent={100}><Icon name="lock" /></Ring>
          <div className="q">
            <label className="fld" htmlFor="contact">Email or phone</label>
            <input className="in" id="contact" autoComplete="username" placeholder="you@example.com or +49…" value={contact} onChange={(e) => setContact(e.target.value)} />
            <label className="fld" htmlFor="secret">{useCode ? 'Code' : 'Password'}</label>
            <input key={useCode} className="in" id="secret" type={useCode ? 'text' : 'password'} inputMode={useCode ? 'numeric' : undefined} autoComplete={useCode ? 'one-time-code' : 'current-password'} value={secret} onChange={(e) => setSecret(e.target.value)} />
            {useCode && user.status.demo && <p className="note">The test code is 000000.</p>}
            <button type="button" className="link" disabled={contact.length < 5} onClick={useCode ? () => setUseCode(false) : sendCode}>{useCode ? 'Use my password' : 'Send me a code instead'}</button>
          </div>
          <button className="go pill" disabled={contact.length < 5 || secret.length < 6}><span>Sign in</span></button>
        </form>
      </div>
    </>
  )
}
