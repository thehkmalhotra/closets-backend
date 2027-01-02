import { useEffect, useState } from 'react'
import AdminNav from '../../components/AdminNav'
import Table from '../../components/Table'
import { api } from '../../utils/api'
import { percent } from '../../utils/format'

const names = {
  users: 'Users', newUsers: 'New in 7 days', activeToday: 'Active today', activeWeek: 'Active in 7 days', discovering: 'In discovery', averageCompleteness: 'Average profile %',
  premium: 'Premium', suspended: 'Suspended', inReview: 'In review', openReports: 'Open reports', likes: 'Likes and messages sent', sentPending: 'Waiting for a reply',
  matches: 'Matches', matchRate: 'Likes that matched %', activeMatches: 'Active matches', conversations: 'Conversations', messages: 'Chat messages',
  anonLikes: 'Incognito likes', unlocks: 'Incognito unlocks', reveals: 'Reveals'
}

export default function Overview({ toast }) {
  const [stats, setStats] = useState(null)
  const [city, setCity] = useState('Delhi')
  const [news, setNews] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => api('/admin/stats').then(setStats).catch(error => toast(error.message))

  useEffect(() => { load() }, [])

  async function run(path, method, body) {
    setBusy(true)
    try {
      toast((await api(path, method, body)).message)
      setNews('')
      load()
    } catch (error) {
      toast(error.message)
    }
    setBusy(false)
  }

  if (!stats) return <AdminNav />
  const counts = (title, list) => <div className="box"><h2>{title}</h2><Table head={['Name', 'Count']} rows={list.map(item => [item.label || item._id || 'Not set', item.count])} /></div>

  return (
    <>
      <AdminNav />
      <h1>Overview</h1>
      <div className="stats">{Object.keys(names).map(name => <div key={name}><b>{stats.totals[name]}</b><small>{names[name]}</small></div>)}</div>
      <div className="columns">
        <div className="box"><h2>Last 14 days</h2><Table head={['Day', 'Sign-ups', 'Matches', 'Events']} rows={stats.days.map(day => [day.day, day.signups, day.matches, day.events])} /></div>
        <div className="box">
          <h2>Does the score predict results?</h2>
          <p>Average compatibility score for each outcome. Matches should be higher than skips.</p>
          <Table head={['Outcome', 'Count', 'Average score']} rows={stats.outcomes.map(item => [item._id, item.count, percent(item.score)])} />
          <p>Learned weights: exact {percent(stats.weights.exact)}, semantic {percent(stats.weights.semantic)}, behaviour {percent(stats.weights.behavioural)}</p>
        </div>
        {counts('Actions', stats.actions)}
        {counts('Most shared interests', stats.topInterests)}
        {counts('Profile sections in use', stats.blocks)}
        {counts('Gender', stats.genders)}
        {counts('Cities', stats.cities)}
        <div className="box">
          <h2>Tools</h2>
          <form onSubmit={e => { e.preventDefault(); run('/admin/announce', 'POST', { text: news }) }}>
            <label className="field">Send an alert to everyone<input maxLength={300} value={news} onChange={e => setNews(e.target.value)} required /></label>
            <button disabled={busy}>Send</button>
          </form>
          {stats.demo && <>
            <label className="field">Demo people<select value={city} onChange={e => setCity(e.target.value)}>{stats.cityOptions.map(item => <option key={item.city}>{item.city}</option>)}</select></label>
            <button disabled={busy} onClick={() => run('/admin/demo', 'POST', { city })}>{busy ? 'Working…' : 'Add or reset 12 demo people'}</button>
            <button className="danger" disabled={busy} onClick={() => confirm('Remove all demo people?') && run('/admin/demo', 'DELETE')}>Remove demo people</button>
            <small>A reset also removes their matches, chats and likes.</small>
          </>}
        </div>
      </div>
    </>
  )
}
