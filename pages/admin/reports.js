import { useEffect, useState } from 'react'
import Link from 'next/link'
import AdminNav from '../../components/AdminNav'
import { api } from '../../utils/api'
import { timeAgo } from '../../utils/format'

export default function Reports({ toast }) {
  const [status, setStatus] = useState('open')
  const [reports, setReports] = useState([])

  const load = () => api(`/admin/reports?status=${status}`).then(setReports).catch(error => toast(error.message))

  useEffect(() => { load() }, [status])

  async function run(path, body) {
    try {
      toast((await api(path, 'PUT', body)).message)
      load()
    } catch (error) {
      toast(error.message)
    }
  }

  return (
    <>
      <AdminNav />
      <h1>Reports and support</h1>
      <button aria-pressed={status === 'open'} onClick={() => setStatus(status === 'open' ? 'closed' : 'open')}>Show {status === 'open' ? 'closed' : 'open'}</button>
      {reports.map(report => (
        <div key={report._id} className="box">
          <h2>{report.type === 'support' ? 'Support request' : report.reason}</h2>
          <p>From <Link href={`/admin/users/${report.from}`}>{report.names.from}</Link>{report.about && <> about <Link href={`/admin/users/${report.about}`}>{report.names.about}</Link> ({report.total} in total)</>} · {timeAgo(report.createdAt)}</p>
          {report.details && <p>{report.details}</p>}
          {report.messages?.length > 0 && <details><summary>Last messages between them</summary>{report.messages.map(message => <p key={message._id}><b>{message.reported ? report.names.about : report.names.from}:</b> {message.text}{message.image && <a href={message.image} target="_blank" rel="noreferrer">Photo</a>}</p>)}</details>}
          <button onClick={() => run(`/admin/reports/${report._id}`, { status: status === 'open' ? 'closed' : 'open' })}>{status === 'open' ? 'Close' : 'Open again'}</button>
          {report.about && <button className="danger" onClick={() => confirm(`Suspend ${report.names.about}?`) && run(`/admin/users/${report.about}`, { status: 'suspended' })}>Suspend {report.names.about}</button>}
        </div>
      ))}
      {!reports.length && <p>No {status} reports.</p>}
    </>
  )
}
