import { useEffect, useState } from 'react'
import AdminNav from '../../components/AdminNav'
import Table from '../../components/Table'
import { api } from '../../utils/api'
import { percent } from '../../utils/format'

export default function Compare({ toast }) {
  const [users, setUsers] = useState([])
  const [q, setQ] = useState('')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [result, setResult] = useState(null)

  useEffect(() => {
    const timer = setTimeout(() => api(`/admin/users?${new URLSearchParams({ q })}`).then(data => setUsers(old => [...data.list, ...old.filter(user => [a, b].includes(user._id) && !data.list.some(item => item._id === user._id))])).catch(error => toast(error.message)), 300)
    return () => clearTimeout(timer)
  }, [q])

  async function compare(e) {
    e.preventDefault()
    try {
      setResult(await api(`/admin/compare?a=${a}&b=${b}`))
    } catch (error) {
      setResult(null)
      toast(error.message)
    }
  }

  const select = (label, value, onChange) => <label>{label} <select value={value} onChange={e => onChange(e.target.value)} required><option value="">Choose…</option>{users.map(user => <option key={user._id} value={user._id}>{user.firstName || user.email} ({user.city || 'no city'})</option>)}</select></label>
  const answer = ({ name, reasons }, other) => <p>{name} {reasons.length ? `can not see ${other}. Reason: ${reasons.join(', ')}` : `can see ${other}`}</p>

  return (
    <>
      <AdminNav />
      <h1>Compare two people</h1>
      <form className="form" onSubmit={compare}>
        <input placeholder="Filter the lists" value={q} onChange={e => setQ(e.target.value)} />
        {select('First', a, setA)}
        {select('Second', b, setB)}
        <button className="main">Compare</button>
      </form>
      {result && (
        <div className="columns">
          <div className="box">
            <h2>Compatibility {percent(result.scores.score)}</h2>
            <Table head={['Signal', 'Score']} rows={[['Exact overlap', percent(result.scores.exact)], ['Semantic similarity', percent(result.scores.semantic)], ['Behavioural similarity', percent(result.scores.behavioural)]]} />
            <h2>Can they meet?</h2>
            {answer(result.first, result.second.name)}
            {answer(result.second, result.first.name)}
            {result.blocked && <p>One of them blocked or reported the other.</p>}
            {result.match && <p>They already have a match ({result.match.status}).</p>}
          </div>
          <div className="box"><h2>Shared interests</h2><Table head={['Interest', 'Type']} rows={result.shared.map(item => [item.label, item.key.split(':')[0]])} /></div>
        </div>
      )}
    </>
  )
}
