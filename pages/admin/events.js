import { useEffect, useState } from 'react'
import AdminNav from '../../components/AdminNav'
import Table from '../../components/Table'
import { api } from '../../utils/api'

export default function Events({ toast }) {
  const [data, setData] = useState({ list: [], actions: [] })
  const [action, setAction] = useState('')
  const [mode, setMode] = useState('')

  const load = () => api(`/admin/events?${new URLSearchParams({ action, mode })}`).then(setData).catch(error => toast(error.message))

  useEffect(() => { load() }, [action, mode])

  return (
    <>
      <AdminNav />
      <h1>Events</h1>
      <div className="form">
        <select aria-label="Action" value={action} onChange={e => setAction(e.target.value)}><option value="">all actions</option>{data.actions.map(name => <option key={name}>{name}</option>)}</select>
        <select aria-label="Mode" value={mode} onChange={e => setMode(e.target.value)}><option value="">both modes</option><option>normal</option><option>incognito</option></select>
        <button onClick={load}>Refresh</button>
      </div>
      <div className="box">
        <Table head={['When', 'Who', 'Action', 'About', 'Mode', 'Seconds']} rows={data.list.map(item => [new Date(item.createdAt).toLocaleString(), item.names.actorUserId, item.action + (item.undoOf ? ` ${item.undoOf}` : ''), item.names.targetUserId, item.mode, item.dwellTime || ''])} />
      </div>
    </>
  )
}
