import Link from 'next/link'
import { useEffect } from 'react'
import { useRouter } from 'next/router'
import Avatar from '../components/Avatar'
import { api, getNextPage } from '../utils/api'

export default function Welcome({ user, refresh, showToast }) {
  const router = useRouter()

  useEffect(() => {
    if (router.query.error) showToast('That sign-in did not work. Please try again')
  }, [router.query.error])

  async function trySample() {
    try {
      showToast('Getting a sample profile ready…')
      const status = await api('/auth/sample', 'POST')
      await refresh()
      router.push(getNextPage(status))
    } catch (error) {
      showToast(error.message)
    }
  }

  return (
    <div className="wel">
      <div className="art">
        <div className="b art1"><Avatar name="Mia" /></div>
        <div className="b art2"><span className="disc" style={{ '--k': '#e63a88' }}></span></div>
        <div className="b art3">Trade a song?</div>
      </div>
      <section className="ref">
        <h2>MIA</h2>
        <p>Find your people through the things you love</p>
        <Link href="/signup?step=1" className="go">Sign up</Link>
        <div className="or"><i></i>or sign up with<i></i></div>
        <div className="row">
          <a href="/api/auth/google" className="white">Google</a>
          <a href="/api/auth/apple" className="white">Apple</a>
        </div>
        <Link href="/login" className="alt">I already have an account</Link>
        {user.status.demo && <button className="alt" onClick={trySample}>Look around with a sample profile</button>}
      </section>
    </div>
  )
}
