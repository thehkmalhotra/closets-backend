import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import AdminNav from '../../../components/AdminNav'
import AdminBlock from '../../../components/AdminBlock'
import Table from '../../../components/Table'
import { api } from '../../../utils/api'
import { percent, timeAgo } from '../../../utils/format'

export default function UserPage({ toast }) {
  const router = useRouter()
  const { id } = router.query
  const [data, setData] = useState(null)

  const load = () => api(`/admin/users/${id}`).then(setData).catch(error => toast(error.message))

  useEffect(() => {
    if (id) load()
  }, [id])

  async function run(path, method, body) {
    try {
      toast((await api(`/admin/users/${id}${path}`, method, body)).message)
      return true
    } catch (error) {
      toast(error.message)
    }
  }

  const change = async body => await run('', 'PUT', body) && load()

  if (!data) return <AdminNav />
  const { user, profile, age, blocks, interests, affinities, interactions, matches, events, unlocks, reports, demo } = data
  const link = (userId, name) => <Link href={`/admin/users/${userId}`}>{name}</Link>
  const wants = profile?.preferences
  const facts = profile && {
    Gender: profile.gender, Pronouns: profile.pronouns.join(', '), Height: profile.height && `${profile.height} cm`, Sexuality: profile.sexuality,
    'Looking for': profile.intent, Relationship: profile.relationshipType, Ethnicity: profile.ethnicity.join(', '), Job: profile.job, School: profile.school, Languages: profile.languages, Drinking: profile.drinking, Smoking: profile.smoking, Children: profile.children,
    City: profile.city, 'Wants to meet': wants.interestedIn.join(', '), 'Wants ages': `${wants.ageMin} to ${wants.ageMax}`, 'Within': `${wants.maxDistance} km`, Dealbreakers: profile.dealbreakers.join(', ')
  }

  return (
    <>
      <AdminNav />
      <h1>{profile?.firstName || 'No name'}{age ? `, ${age}` : ''}</h1>
      <p>{user.email} · {user.phone} · joined {timeAgo(user.createdAt)} · profile {profile?.completeness || 0}% · {profile?.discoveryActive ? 'in discovery' : 'not in discovery'}</p>
      <div className="box">
        <h2>Actions</h2>
        <div className="form">
          <label>Status <select value={profile?.status === 'review' ? 'review' : user.status} onChange={e => change({ status: e.target.value })}><option>active</option><option>review</option><option>suspended</option></select></label>
          <label>Plan <select value={user.plan} onChange={e => change({ plan: e.target.value })}><option>free</option><option>premium</option></select></label>
          <label><input type="checkbox" checked={Boolean(profile?.discoverable)} onChange={e => change({ discoverable: e.target.checked })} /> In Discover</label>
          <label><input type="checkbox" checked={Boolean(profile?.anonymousDiscovery)} onChange={e => change({ anonymousDiscovery: e.target.checked })} /> In Incognito</label>
        </div>
        {demo && <button className="main" onClick={async () => await run('/login', 'POST') && router.push('/discover')}>Use the app as this person</button>}
        <button onClick={() => run('/logout', 'POST')}>Log out everywhere</button>
        <button className="danger" onClick={async () => confirm('Delete this user and all their data?') && await run('', 'DELETE') && router.push('/admin/users')}>Delete user</button>
      </div>
      <div className="columns">
        <div className="box"><h2>Details</h2><Table head={['Field', 'Value']} rows={Object.entries(facts || {}).filter(([, value]) => value)} /></div>
        <div className="box">
          <h2>Best compatibility</h2>
          <Table head={['Person', 'Score', 'Exact', 'Semantic', 'Behaviour']} rows={affinities.map(item => [link(item.candidateId, item.names.candidateId), percent(item.score), percent(item.exact), percent(item.semantic), percent(item.behavioural)])} />
        </div>
      </div>
      <div className="box">
        <h2>Interest graph</h2>
        <p>Declared comes from the profile, inferred from text and photos, observed from what they do.</p>
        <details><summary>{interests.length} interests</summary>
          <Table head={['Interest', 'Type', 'Source', 'Strength', 'Confidence', 'Last seen']} rows={interests.map(item => [item.label, item.key.split(':')[0], item.source, item.strength.toFixed(2), percent(item.confidence), timeAgo(item.lastSeen)])} />
        </details>
      </div>
      <div className="columns">
        <div className="box"><h2>Matches</h2><Table head={['Person', 'Status', 'Started with']} rows={matches.map(item => [link(item.otherId, item.names.otherId), item.status, item.context?.title || 'Profile'])} /></div>
        <div className="box"><h2>Incognito unlocks</h2><Table head={['Person', 'Status', 'Score']} rows={unlocks.map(item => [link(item.candidateId, item.names.candidateId), item.status, percent(item.score)])} /></div>
        <div className="box"><h2>Likes and messages</h2><Table head={['From', 'To', 'Action', 'About', 'Status']} rows={interactions.map(item => [item.names.from, item.names.to, item.action, item.context?.title || 'Profile', item.status])} /></div>
        <div className="box"><h2>Reports about them</h2><Table head={['From', 'Reason', 'Status']} rows={reports.map(item => [item.names.from, item.reason, item.status])} empty="No reports." /></div>
      </div>
      <div className="box"><h2>Latest events</h2><details><summary>{events.length} events</summary><Table head={['Action', 'Mode', 'About', 'When']} rows={events.map(item => [item.action + (item.undoOf ? ` ${item.undoOf}` : ''), item.mode, item.names.targetUserId, timeAgo(item.createdAt)])} /></details></div>
      <h1>Profile content</h1>
      {blocks.map(block => <AdminBlock key={block._id} block={block} onChange={load} toast={toast} />)}
    </>
  )
}
