import { useEffect, useState } from 'react'
import AdminNav from '../../components/AdminNav'
import { api } from '../../utils/api'

const groups = {
  weights: ['Compatibility score', 'How much each signal counts. Learning changes these over time.', { exact: 'Exact overlap', semantic: 'Semantic similarity', behavioural: 'Behavioural similarity' }],
  learning: ['Learning', 'Matches and conversations raise the strongest signal. Skips, unmatches, blocks and reports lower it.', { enabled: 'Learn from results', rate: 'Change per result' }],
  signals: ['Interest signals', 'How strongly each action changes the interest graph. Skip counts against it.', { like: 'Like', double_like: 'Double like', comment: 'Comment', message: 'Message', poke: 'Poke', skip: 'Skip', dwell: 'One minute of viewing' }],
  halfLifeDays: ['Recency', 'Days until an interest counts half as much.', { observed: 'Observed interests', declared: 'Declared interests' }],
  ranking: ['Discover ranking', 'Points for each part of the order.', { compatibility: 'Compatibility', relevance: 'Matches what they like lately', quality: 'Complete profile', activity: 'Recently active', sameIntent: 'Same intent', likedYou: 'Already liked them', alreadySeen: 'Minus: seen this week', diversity: 'Minus: too similar to the last few', feedSize: 'People per feed', surprises: 'Random surprises in the feed' }],
  incognito: ['Incognito', 'What it takes to unlock a match, and the mix of cards.', { minimumLikes: 'Shared likes needed', minimumCategories: 'Categories needed', minimumScore: 'Compatibility needed (0 to 1)', minimumConsistency: 'Liked share of their items (0 to 1)', familiarCards: 'Familiar cards', newCards: 'New ideas' }],
  reveals: ['Reveals per week', '', { free: 'Free', premium: 'Premium' }],
  discovery: ['Discovery', '', { minimumCompleteness: 'Profile % needed', inactiveDays: 'Hide after days inactive', hideSkippedDays: 'Hide skipped people for days' }],
  safety: ['Safety', '', { reportsBeforeReview: 'Reports before a profile is hidden' }]
}

export default function Algorithm({ toast }) {
  const [settings, setSettings] = useState(null)

  useEffect(() => {
    api('/admin/settings').then(setSettings).catch(error => toast(error.message))
  }, [])

  const change = (group, name, value) => setSettings({ ...settings, [group]: { ...settings[group], [name]: value } })

  async function save(path, method, body, message) {
    try {
      setSettings(await api(path, method, body))
      toast(message)
    } catch (error) {
      toast(error.message)
    }
  }

  if (!settings) return <AdminNav />
  return (
    <>
      <AdminNav />
      <h1>Algorithm</h1>
      <p>Changes apply to the next feed that loads.</p>
      <form onSubmit={e => { e.preventDefault(); save('/admin/settings', 'PUT', settings, 'Saved') }}>
        <div className="columns">
          {Object.entries(groups).map(([group, [title, help, names]]) => (
            <div key={group} className="box">
              <h2>{title}</h2>
              {help && <small>{help}</small>}
              {Object.entries(names).map(([name, label]) => typeof settings[group][name] === 'boolean'
                ? <label key={name} className="field check"><input type="checkbox" checked={settings[group][name]} onChange={e => change(group, name, e.target.checked)} />{label}</label>
                : <label key={name} className="field">{label}<input type="number" min="0" step="any" value={settings[group][name]} onChange={e => change(group, name, e.target.value)} required /></label>)}
              {group === 'safety' && <label className="field">Banned words, one per line<textarea rows={6} value={settings.safety.bannedWords.join('\n')} onChange={e => change('safety', 'bannedWords', e.target.value.split('\n'))} /></label>}
            </div>
          ))}
        </div>
        <button className="main">Save</button>
        <button type="button" onClick={() => confirm('Reset everything, including the learned weights?') && save('/admin/settings/reset', 'POST', undefined, 'Back to the defaults')}>Reset to defaults</button>
      </form>
    </>
  )
}
