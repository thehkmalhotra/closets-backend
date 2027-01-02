import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import Avatar from '../components/Avatar'
import Icon from '../components/Icon'
import MenuBar from '../components/MenuBar'
import TopBar from '../components/TopBar'
import { api } from '../utils/api'

export default function Matches({ user, refresh, showToast }) {
  const router = useRouter()
  const [sorted, setSorted] = useState(false)

  let groups = [
    { title: 'Liked you today', likes: user.likes.filter((like) => like.day === 'today') },
    { title: 'Earlier', likes: user.likes.filter((like) => like.day === 'earlier') },
  ]
  if (sorted) groups = [{ title: 'A to Z', likes: [...user.likes].sort((a, b) => a.name.localeCompare(b.name)) }]

  async function run(path, body) {
    try {
      const data = await api(path, 'POST', body)
      await refresh()
      return data
    } catch (error) {
      showToast(error.message)
    }
  }

  async function dismiss(like) {
    if (await run('/interactions/' + like.id + '/reject')) showToast(like.name + ' dismissed', () => run('/interactions/' + like.id + '/restore'))
  }

  async function match(like) {
    const data = await run('/interactions', { toUserId: like.personId, action: 'like' })
    if (data?.match) router.push('/match?id=' + data.match._id)
  }

  async function takeBack(poke) {
    if (await run('/interactions/' + poke._id + '/undo')) showToast('Taken back')
  }

  return (
    <>
      <TopBar title="Matches" right={<button className="rt" onClick={() => setSorted(!sorted)}><span>{sorted ? 'Newest' : 'A–Z'}</span></button>} />
      <div className="body">
        {user.chats.length > 0 && (
          <>
            <h3 className="lab">Your matches</h3>
            <div className="acts">{user.chats.map((chat) => <Link key={chat.id} href={'/chat?id=' + chat.id}><Avatar name={chat.name} photo={chat.photo} round />{chat.name}</Link>)}</div>
          </>
        )}

        {groups.filter((group) => group.likes.length > 0).map((group) => (
          <div key={group.title}>
            <h3 className="lab">{group.title}</h3>
            <div className="lg">
              {group.likes.map((like) => (
                <div key={like.id}>
                  <Link href={'/discover?id=' + like.personId} aria-label={'See ' + like.name + '’s profile'}><Avatar name={like.name} photo={like.photo} /></Link>
                  <p>{like.name}, {like.age}<small>{like.text}</small></p>
                  <div>
                    <button onClick={() => dismiss(like)} aria-label={'Dismiss ' + like.name}><Icon name="close" /></button>
                    <button onClick={() => match(like)}><Icon name="heart" filled /><span>Match</span></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {user.likes.length === 0 && (
          <section className="ref has">
            <h3>No new likes{'\n'}right now</h3>
            <p className="hd">//a poke gets you noticed</p>
            <Link href="/discover" className="go pill">Meet people</Link>
          </section>
        )}

        {user.saved.length > 0 && <><h3 className="lab">Saved things</h3><div className="grp">{user.saved.map((item) => <Link key={item.userId + item.thing} href={'/discover?id=' + item.userId} className="opt"><span>{item.name}’s {item.thing}</span><small>›</small></Link>)}</div></>}
        {user.sent.length > 0 && <><h3 className="lab">Pokes sent<small>//tap to take one back</small></h3><div className="grp">{user.sent.map((poke) => <button key={poke._id} className="opt" onClick={() => takeBack(poke)}><span>{poke.firstName}{poke.message && ': “' + poke.message + '”'}</span><small>Undo</small></button>)}</div></>}
      </div>
      <MenuBar active="Matches" user={user} />
    </>
  )
}
