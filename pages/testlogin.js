import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import Icon from '../components/Icon'
import Ring from '../components/Ring'
import { api, getNextPage } from '../utils/api'

// Used instead of Google and Apple until their keys are in the backend .env file
export default function TestLogin({ refresh, showToast }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const provider = router.query.provider === 'apple' ? 'apple' : 'google'

  async function onSubmit(e) {
    e.preventDefault()
    try {
      const status = await api('/auth/test/' + provider, 'POST', { email })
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
        <strong>{provider === 'apple' ? 'Apple' : 'Google'}</strong>
      </div>
      <div className="onb">
        <form className="ref mis" onSubmit={onSubmit}>
          <h2>Test {provider === 'apple' ? 'Apple' : 'Google'} sign-in</h2>
          <p className="hd">//no {provider} keys yet</p>
          <Ring percent={50}><Icon name="mail" /></Ring>
          <div className="q">
            <label className="fld" htmlFor="email">Email</label>
            <input className="in" id="email" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <p className="note">Type any email. Next you check your phone number, like with the real sign-in.</p>
          </div>
          <button className="go pill" disabled={!email.includes('@')}><span>Continue</span></button>
        </form>
      </div>
    </>
  )
}
