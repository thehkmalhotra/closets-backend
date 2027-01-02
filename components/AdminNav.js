import Link from 'next/link'
import { useRouter } from 'next/router'
import { api } from '../utils/api'

const links = [['Overview', '/admin'], ['Users', '/admin/users'], ['Reports', '/admin/reports'], ['Content', '/admin/content'], ['Matches', '/admin/matches'], ['Events', '/admin/events'], ['Compare', '/admin/compare'], ['Algorithm', '/admin/algorithm']]

export default function AdminNav() {
  const router = useRouter()

  async function logout() {
    await api('/admin/logout', 'POST').catch(() => {})
    router.push('/admin/login')
  }

  return (
    <nav>
      {links.map(([name, href]) => <Link key={href} href={href} className={router.pathname === href ? 'on' : ''}>{name}</Link>)}
      <a href="#" onClick={e => { e.preventDefault(); logout() }}>Log out</a>
    </nav>
  )
}
