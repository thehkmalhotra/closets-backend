import { useState } from 'react'
import Link from 'next/link'
import Avatar from '../components/Avatar'
import MenuBar from '../components/MenuBar'
import TopBar from '../components/TopBar'

export default function Messages({ user }) {
  const [search, setSearch] = useState('')

  // A new match has no real messages yet, only a small note
  const newMatches = user.chats.filter((chat) => !chat.text)
  const chats = user.chats
    .filter((chat) => !newMatches.includes(chat))
    .filter((chat) => (chat.name + chat.text).toLowerCase().includes(search.toLowerCase()))
  const yourTurn = chats.filter((chat) => !chat.archived && !chat.mine)
  const theirTurn = chats.filter((chat) => !chat.archived && chat.mine)

  function chatList(title, note, list) {
    if (list.length === 0) return null
    return (
      <>
        <h3 className="lab">{title}<small>//{note}</small></h3>
        <div className="grp">
          {list.map((chat) => (
            <Link key={chat.id} href={'/chat?id=' + chat.id} className="mt">
              <span className={chat.online ? 'on1' : ''}><Avatar name={chat.name} photo={chat.photo} round /></span>
              <span><strong>{chat.name}</strong><small>{chat.mine && 'You: '}{chat.text}</small></span>
              <em>{chat.when}{chat.unread > 0 && <b className="un">{chat.unread}</b>}</em>
            </Link>
          ))}
        </div>
      </>
    )
  }

  return (
    <>
      <TopBar title="Messages" />
      <div className="body">
        <input className="in" type="search" placeholder="Search messages" value={search} onChange={(e) => setSearch(e.target.value)} />

        {search === '' && newMatches.length > 0 && (
          <>
            <h3 className="lab">New matches<small>//say hello first</small></h3>
            <div className="acts">{newMatches.map((chat) => <Link key={chat.id} href={'/chat?id=' + chat.id}><Avatar name={chat.name} photo={chat.photo} round />{chat.name}</Link>)}</div>
          </>
        )}
        {chatList('Your turn', yourTurn.length + (yourTurn.length === 1 ? ' reply' : ' replies') + ' to send', yourTurn)}
        {chatList('Their turn', 'waiting to hear back', theirTurn)}
        {chatList('Archived', 'put away for now', chats.filter((chat) => chat.archived))}

        {search !== '' && chats.length === 0 && <p className="note">No messages match “{search}”.</p>}
        {user.chats.length === 0 && (
          <section className="ref has" style={{ marginTop: 12 }}>
            <h3>No messages{'\n'}yet</h3>
            <p className="hd">//they start with a poke</p>
            <Link href="/discover" className="go pill">Meet people</Link>
          </section>
        )}
      </div>
      <MenuBar active="Messages" user={user} />
    </>
  )
}
