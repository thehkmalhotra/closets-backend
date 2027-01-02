import Link from 'next/link'
import { useRouter } from 'next/router'
import Avatar from '../components/Avatar'
import Icon from '../components/Icon'

export default function Match({ user }) {
  const router = useRouter()
  const chat = user.chats.find((chat) => chat.id === router.query.id)
  if (!chat) return null

  return (
    <div className="match">
      <div className="two"><Avatar name={user.name || 'You'} photo={user.blocks.live?.selfie} round /><Avatar name={chat.name} photo={chat.photo} round /></div>
      <section className="ref has">
        <h2>It’s a match!</h2>
        <p className="tx">You and {chat.name} like each other. Start with what you noticed.</p>
        <Link href={'/chat?id=' + chat.id} className="go pill"><Icon name="heart" filled /><span>Say hello</span></Link>
      </section>
      <Link href="/discover" className="alt">Keep exploring</Link>
    </div>
  )
}
