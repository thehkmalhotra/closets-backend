import { useState } from 'react'
import Link from 'next/link'
import MenuBar from '../components/MenuBar'
import Mission from '../components/Mission'
import TopBar from '../components/TopBar'
import { blocks } from '../data/options'
import { getAge, getHeight } from '../utils/helpers'

export default function Edit({ user, setUser, refresh, showToast }) {
  const [mission, setMission] = useState(null)
  const shown = Object.values(user.show).filter(Boolean).length

  // "step" is the sign-up step that opens when you tap the row
  const details = [
    { step: 5, name: 'Name', value: (user.name + ' ' + user.lastName).trim() },
    { step: 4, name: 'Birthday', value: getAge(user) + ' years old' },
    { step: 6, name: 'Identity', value: [user.gender, user.pronouns.join('/')].filter(Boolean).join(', ') },
    { step: 7, name: 'Height', value: getHeight(user.height, user.unit) },
    { step: 8, name: 'Background', value: [user.sexuality, ...user.ethnicity].filter(Boolean).join(', ') },
    { step: 9, name: 'Looking for', value: user.lookingFor },
    { step: 10, name: 'Location', value: user.area },
    { step: 11, name: 'Visibility', value: shown + ' of 7 shown' },
    { step: 12, name: 'Who you meet', value: (user.meet.join(', ') || 'Everyone') + ', ' + user.minAge + ' to ' + user.maxAge },
    { step: 13, name: 'Dealbreakers', value: user.dealbreakers.length > 0 ? user.dealbreakers.length + ' set' : 'None' },
  ]

  return (
    <>
      <TopBar title="Edit profile" back="/me" />
      <div className="body">
        <h3 className="lab">Your details</h3>
        <div className="grp">{details.map((row) => <Link key={row.name} href={'/signup?edit=yes&step=' + row.step} className="opt"><span>{row.name}</span><small>{row.value || 'Add'} ›</small></Link>)}</div>
        <h3 className="lab">Profile blocks</h3>
        <div className="grp">{blocks.map((block) => <button key={block.id} className="opt" onClick={() => setMission(block.id)}><span>{block.name}</span><small>{user.blocks[block.id] ? 'Edit' : 'Add'} ›</small></button>)}</div>
      </div>
      <MenuBar active="Me" user={user} />
      {mission && <Mission id={mission} user={user} setUser={setUser} refresh={refresh} showToast={showToast} onClose={() => setMission(null)} />}
    </>
  )
}
