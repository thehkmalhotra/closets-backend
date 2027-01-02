import { useState } from 'react'
import Avatar from '../components/Avatar'
import BlockSheet from '../components/BlockSheet'
import MenuBar from '../components/MenuBar'
import Mission from '../components/Mission'
import ProfileFeed from '../components/ProfileFeed'
import TopBar from '../components/TopBar'
import { getAge } from '../utils/helpers'

export default function Preview({ user, setUser, refresh, showToast }) {
  const [open, setOpen] = useState(null) // the block pop-up
  const [mission, setMission] = useState(null)
  const photo = user.blocks.live?.selfie

  // Only show what the user made visible
  const person = {
    name: user.name || 'You',
    age: getAge(user),
    gender: user.show.gender && user.gender,
    pronouns: user.show.pronouns && user.pronouns.join('/'),
    sexuality: user.show.sexuality && user.sexuality,
    height: user.show.height && user.height,
    ethnicity: user.show.ethnicity && user.ethnicity.join(', '),
    lookingFor: user.show.lookingFor && user.lookingFor,
    blocks: user.blocks,
  }

  return (
    <>
      <TopBar back="/me">
        <h2 className="idn"><span><Avatar name={person.name} photo={photo} round /><span>{person.name}, {person.age}<small>How others see you</small></span></span></h2>
      </TopBar>
      <div className="body">
        <ProfileFeed person={person} unit={user.unit} photo={photo} onOpen={(id, item) => setOpen({ id: id, item: item })} />
        {user.blocks.poke && <button className="go" style={{ marginTop: 12 }} onClick={() => setMission('poke')}>{user.blocks.poke.text}</button>}
      </div>
      <MenuBar active="Me" user={user} />

      {open && <BlockSheet id={open.id} item={open.item} block={user.blocks[open.id]} buttonText="Edit this block" onItem={(item) => setOpen({ id: open.id, item: item })} onButton={() => { setMission(open.id); setOpen(null) }} onClose={() => setOpen(null)} />}
      {mission && <Mission id={mission} user={user} setUser={setUser} refresh={refresh} showToast={showToast} onClose={() => setMission(null)} />}
    </>
  )
}
