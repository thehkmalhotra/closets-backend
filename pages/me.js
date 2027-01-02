import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import MenuBar from '../components/MenuBar'
import Mission from '../components/Mission'
import Ring from '../components/Ring'
import Slots from '../components/Slots'
import TopBar from '../components/TopBar'
import { blocks } from '../data/options'
import { countBlocks, getAge, getPercent, plural } from '../utils/helpers'

export default function Me({ user, setUser, refresh, showToast }) {
  const router = useRouter()
  const [mission, setMission] = useState(null)
  const [newBlock, setNewBlock] = useState(null)
  const left = blocks.length - countBlocks(user)
  const percent = getPercent(user)

  // Back from Spotify or YouTube Music
  useEffect(() => {
    if (!router.query.music) return
    showToast(router.query.music === 'ok' ? 'Your music is in' : 'The music import did not work')
    router.replace('/me')
  }, [router.query.music])

  return (
    <>
      <TopBar title="Me" />
      <div className="body">
        <section className="ref">
          <h3>{user.name || 'You'}, {getAge(user)}</h3>
          <p className="hd">//{user.area || 'Somewhere'}{user.id && ', ' + user.id}</p>
          <Ring percent={percent}><span>{percent}%</span></Ring>
          <p className="tx">{left > 0 ? plural(left, 'block') + ' left. Each one adds 9%.' : 'Every block is in. Nice.'}</p>
        </section>
        <div className="duo">
          <Link href="/preview" className="white">Preview</Link>
          <Link href="/edit" className="white">Edit details</Link>
        </div>
        <h3 className="lab">Your blocks<small>//tap one to change it</small></h3>
        <Slots user={user} newBlock={newBlock} onOpen={setMission} />
        <section className="ref" style={{ marginTop: 12 }}>
          <h3>What makes{'\n'}you, you?</h3>
          <p className="hd">//your interests, as a shape</p>
          <Chart user={user} />
          <p className="hd">More content stretches it. It isn’t a score.</p>
        </section>
        <Link href="/settings" className="alt" style={{ marginTop: 8 }}>Settings</Link>
      </div>
      <MenuBar active="Me" user={user} />

      {mission && <Mission id={mission} user={user} setUser={setUser} refresh={refresh} showToast={showToast} onClose={(saved) => { setMission(null); setNewBlock(saved) }} />}
    </>
  )
}

// The five-sided chart
function Chart({ user }) {
  const { music, movies, books, live, gallery, outfit, prompt, info, social, poke } = user.blocks
  const topics = [
    { name: 'Music', count: music ? music.items.length : 0 },
    { name: 'Movies', count: movies ? movies.items.length : 0 },
    { name: 'Books', count: books ? books.items.length : 0 },
    { name: 'Photos', count: (live ? 1 : 0) + (outfit ? 1 : 0) + (gallery ? gallery.items.length : 0) },
    { name: 'Words', count: [prompt, info, social, poke].filter(Boolean).length },
  ]
  const most = Math.max(1, ...topics.map((topic) => topic.count))

  // The point on the chart for one topic. Distance goes from 0 (middle) to 1 (edge).
  function getPoint(index, distance) {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / 5
    return { x: 160 + Math.cos(angle) * 88 * distance, y: 142 + Math.sin(angle) * 88 * distance }
  }

  const shape = topics.map((topic, index) => {
    const point = getPoint(index, 0.2 + (0.78 * topic.count) / most)
    return point.x + ',' + point.y
  })

  return (
    <svg className="chart" viewBox="0 0 320 280" role="img" aria-label={topics.map((topic) => topic.name + ' ' + topic.count).join(', ')}>
      {[0.34, 0.67, 1].map((size) => <circle key={size} cx="160" cy="142" r={88 * size} fill="none" stroke="#8888944d" />)}
      {topics.map((topic, index) => <line key={topic.name} x1="160" y1="142" x2={getPoint(index, 1).x} y2={getPoint(index, 1).y} stroke="#8888944d" />)}
      <polygon points={shape.join(' ')} fill="#e63a8833" stroke="#e63a88" strokeWidth="3" strokeLinejoin="round" />
      {topics.map((topic, index) => {
        const point = getPoint(index, 1.32)
        return <text key={topic.name} x={point.x} y={point.y} textAnchor="middle"><tspan>{topic.name}</tspan><tspan x={point.x} dy="16" className="small">{topic.count}</tspan></text>
      })}
    </svg>
  )
}
