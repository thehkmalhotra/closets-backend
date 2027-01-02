import { useEffect, useState } from 'react'
import Link from 'next/link'
import AdminNav from '../../../components/AdminNav'
import Table from '../../../components/Table'
import { api } from '../../../utils/api'
import { timeAgo } from '../../../utils/format'

const filters = ['all', 'active', 'suspended', 'review', 'discovering', 'incomplete', 'free', 'premium']

export default function Users({ toast }) {
  const [data, setData] = useState(null)
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)

  useEffect(() => {
    api(`/admin/users?${new URLSearchParams({ q, filter, page })}`).then(setData).catch(error => toast(error.message))
  }, [q, filter, page])

  return (
    <>
      <AdminNav />
      <h1>Users {data && `(${data.total})`}</h1>
      <form className="form" onSubmit={e => { e.preventDefault(); setPage(1); setQ(text) }}>
        <input placeholder="Name, email, phone or city" value={text} onChange={e => setText(e.target.value)} />
        <select aria-label="Filter" value={filter} onChange={e => { setPage(1); setFilter(e.target.value) }}>{filters.map(name => <option key={name}>{name}</option>)}</select>
        <button className="main">Search</button>
      </form>
      {data && (
        <div className="box">
          <Table head={['Name', 'Contact', 'Details', 'Profile', 'Plan', 'Status', 'Last active']} rows={data.list.map(user => [
            <Link key="name" href={`/admin/users/${user._id}`}>{user.firstName || 'No name'}</Link>,
            <>{user.email}<small>{user.phone}</small></>,
            [user.age, user.gender, user.city].filter(Boolean).join(', '),
            `${user.completeness}%${user.discoveryActive ? '' : ' · not in discovery'}`,
            user.plan,
            user.profileStatus === 'review' ? 'review' : user.status,
            user.lastActive ? timeAgo(user.lastActive) : 'Never'
          ])} />
        </div>
      )}
      {data?.pages > 1 && <p><button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button> Page {page} of {data.pages} <button disabled={page === data.pages} onClick={() => setPage(page + 1)}>Next</button></p>}
    </>
  )
}
