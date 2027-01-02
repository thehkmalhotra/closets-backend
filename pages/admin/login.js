import { useState } from 'react'
import { useRouter } from 'next/router'
import { api } from '../../utils/api'

export default function AdminLogin({ toast }) {
  const router = useRouter()
  const [password, setPassword] = useState('')

  async function submit(e) {
    e.preventDefault()
    try {
      await api('/admin/login', 'POST', { password })
      toast('')
      router.push('/admin')
    } catch (error) {
      toast(error.message)
    }
  }

  return (
    <form className="box" onSubmit={submit}>
      <h1>Admin</h1>
      <label className="field">Password<input type="password" autoFocus value={password} onChange={e => setPassword(e.target.value)} required /></label>
      <button className="main">Log in</button>
    </form>
  )
}
