import { useEffect, useState } from 'react'
import Link from 'next/link'
import AdminNav from '../../components/AdminNav'
import Table from '../../components/Table'
import { api } from '../../utils/api'
import { timeAgo } from '../../utils/format'

export default function AdminMatches({ toast }) {
  const [matches, setMatches] = useState([])

  const load = () => api('/admin/matches').then(setMatches).catch(error => toast(error.message))

  useEffect(() => { load() }, [])

  async function end(id) {
    if (!confirm('End this match?')) return
    try {
      toast((await api(`/admin/matches/${id}/end`, 'POST')).message)
      load()
    } catch (error) {
      toast(error.message)
    }
  }

  return (
    <>
      <AdminNav />
      <h1>Matches</h1>
      <p>Newest 100. Chat text only shows on a report.</p>
      <div className="box">
        <Table head={['People', 'Started with', 'Messages', 'Status', 'When', '']} rows={matches.map(match => [
          <><Link href={`/admin/users/${match.a}`}>{match.names.a}</Link> and <Link href={`/admin/users/${match.b}`}>{match.names.b}</Link></>,
          match.context?.title || 'Profile', match.messages, match.status, timeAgo(match.createdAt),
          match.status === 'active' && <button className="danger" onClick={() => end(match._id)}>End</button>
        ])} />
      </div>
    </>
  )
}
