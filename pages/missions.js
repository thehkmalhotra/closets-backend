import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import Mission from '../components/Mission'
import Ring from '../components/Ring'
import Slots from '../components/Slots'
import Switch from '../components/Switch'
import { blocks } from '../data/options'
import { countBlocks, getNextMission, getPercent } from '../utils/helpers'

export default function Missions({ user, setUser, refresh, showToast }) {
  const router = useRouter()
  const [mission, setMission] = useState(null)
  const [newBlock, setNewBlock] = useState(null)
  const done = countBlocks(user)
  const percent = getPercent(user)

  // Missions pop up by themselves, one after the other
  useEffect(() => {
    const next = getNextMission(user)
    if (!user.popups || mission || !next) return
    const timer = setTimeout(() => setMission(next), 1100)
    return () => clearTimeout(timer)
  }, [user.blocks, user.popups, user.later, mission])

  function closeMission(savedBlock) {
    setMission(null)
    setNewBlock(savedBlock)
  }

  function start() {
    setUser({ ...user, later: [] })
    router.push('/discover')
  }

  return (
    <>
      <div className="bar">
        <strong>Profile<span className="ch">{[100, 100, 100, percent].map((value, index) => <i key={index} style={{ '--p': value + '%' }}></i>)}</span></strong>
      </div>

      <div className="body">
        <section className="ref">
          <h3>{user.name ? user.name + '’s' : 'Your'}{'\n'}profile</h3>
          <p className="hd">//{done} of {blocks.length} blocks</p>
          <Ring percent={percent}><span>{percent}%</span></Ring>
          <p className="tx">Missions pop up one at a time. Do one, or close it and it waits here.</p>
        </section>
        <Slots user={user} newBlock={newBlock} onOpen={setMission} />
        <div style={{ height: 14 }}></div>
        <Switch label="Mission pop-ups" className="solo" checked={user.popups} onChange={(value) => setUser({ ...user, popups: value, later: value ? [] : user.later })} />
      </div>

      {!mission && (
        <div className="foot">
          <button className="go" disabled={!user.active} onClick={start}>{user.active ? 'Start meeting people' : done < 3 ? 3 - done + ' more to open Discover' : 'Add one more to open Discover'}</button>
        </div>
      )}

      {mission && <Mission key={mission} id={mission} user={user} setUser={setUser} refresh={refresh} showToast={showToast} onClose={closeMission} />}
    </>
  )
}
