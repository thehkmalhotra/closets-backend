import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import Avatar from '../components/Avatar'
import Chips from '../components/Chips'
import Cover from '../components/Cover'
import Icon from '../components/Icon'
import MenuBar from '../components/MenuBar'
import Sheet from '../components/Sheet'
import TopBar from '../components/TopBar'
import { api } from '../utils/api'
import { plural } from '../utils/helpers'

export default function Incognito({ user, showToast }) {
  const router = useRouter()
  const [type, setType] = useState('All')
  const [cards, setCards] = useState(null)
  const [unlocks, setUnlocks] = useState({ unlocked: 0, revealsLeft: 0, plan: 'free' })
  const [found, setFound] = useState(null) // the person we just revealed
  const [premium, setPremium] = useState(false)

  async function load() {
    try {
      setCards(await api('/incognito' + (type === 'All' ? '' : '?category=' + type)))
      setUnlocks(await api('/incognito/unlocks'))
    } catch (error) {
      showToast(error.message)
    }
  }
  useEffect(() => {
    if (user.active) load()
  }, [type])

  // Pick a card, or skip it. Doing it again takes it back.
  async function choose(card, action) {
    const old = card.state
    const state = { like: 'liked', skip: 'skipped' }[action]
    const next = old === state ? 'new' : state
    const show = (state) => setCards((cards) => cards.map((item) => (item._id === card._id ? { ...item, state: state } : item)))
    show(next)
    try {
      const { unlocked } = await api('/incognito/cards/' + card._id, 'POST', { action: next === 'new' ? 'undo' : action })
      if (unlocked > unlocks.unlocked) showToast(unlocked + (unlocked === 1 ? ' match' : ' matches') + ' unlocked ✦')
      if (unlocked !== undefined) setUnlocks((old) => ({ ...old, unlocked: unlocked }))
    } catch (error) {
      show(old)
      showToast(error.message)
    }
  }

  async function reveal() {
    if (unlocks.revealsLeft === 0) return setPremium(true)
    try {
      setFound(await api('/incognito/reveal', 'POST'))
      setUnlocks(await api('/incognito/unlocks'))
    } catch (error) {
      showToast(error.message)
    }
  }

  async function goPremium() {
    try {
      await api('/account/plan', 'PUT', { plan: 'premium' })
      setUnlocks(await api('/incognito/unlocks'))
      setPremium(false)
      showToast('You are premium now')
    } catch (error) {
      showToast(error.message)
    }
  }

  return (
    <>
      <TopBar
        title="Incognito"
        left={<Link href="/discover" className="ic1 on" aria-label="Leave incognito"><Icon name="incognito" /></Link>}
        right={<button className="ic1" onClick={load} aria-label="Shuffle"><Icon name="shuffle" /></button>}
      />
      <div className="body">
        <section className={'ref' + (unlocks.unlocked > 0 ? ' has' : '')}>
          <h3>{unlocks.unlocked > 0 ? unlocks.unlocked + (unlocks.unlocked === 1 ? ' match' : ' matches') + '\nunlocked' : 'Same song.\nNew story.'}</h3>
          <p className="hd">//{unlocks.unlocked > 0 ? plural(unlocks.revealsLeft, 'reveal') + ' left this week' : 'interests first, people later'}</p>
          <p className="tx">{unlocks.unlocked > 0 ? 'You keep picking the same things. Want to see who it is?' : 'Pick what feels like you. Choose a few interests from the same person to uncover a connection.'}</p>
          {unlocks.unlocked > 0 && <button className="go pill" onClick={reveal}>Reveal a match</button>}
        </section>
        <div style={{ height: unlocks.unlocked > 0 ? 36 : 12 }}></div>
        <Chips options={['All', 'Music', 'Movies', 'Books', 'Fashion', 'Places', 'Food', 'Travel']} value={type} onChange={setType} />
        {cards?.length === 0 && <p className="note">Nothing new here right now. Try another topic, or come back later.</p>}
        <div className="anon">
          {(cards || []).map((card) => (
            <div key={card._id} className={card.state === 'skipped' ? 'gone' : ''}>
              <button aria-pressed={card.state === 'liked'} onClick={() => choose(card, 'like')}>
                <small>{card.category}</small>
                <Cover type={card.category.toLowerCase()} title={card.title} image={card.image} small />
                {card.title}
                <small>{card.subtitle}</small>
                <b>{card.state === 'liked' ? '✓ Selected' : '+ Same here'}</b>
              </button>
              <button className="no" aria-pressed={card.state === 'skipped'} aria-label={'Not for me: ' + card.title} onClick={() => choose(card, 'skip')}><Icon name="close" /></button>
            </div>
          ))}
        </div>
      </div>
      <MenuBar active="Discover" user={user} />

      {found && (
        <Sheet title="A surprise connection." onClose={() => setFound(null)}>
          <div className="big1"><Avatar name={found.firstName} photo={found.photo} round /></div>
          <h3 className="center">{found.firstName}, {found.age}</h3>
          <p className="center">You both picked {found.shared.length} of the same interests.</p>
          <ul>{found.shared.map((item) => <li key={item.title}>{[...new Set([item.title, item.category.toLowerCase()])].join(', ')}</li>)}</ul>
          <button className="go" onClick={() => router.push('/discover?id=' + found.userId)}>See {found.firstName}’s profile</button>
          <button className="alt" onClick={() => setFound(null)}>Keep exploring</button>
        </Sheet>
      )}

      {premium && (
        <Sheet title="No reveals left" onClose={() => setPremium(false)}>
          <p>You used your reveals for this week. {unlocks.plan === 'free' ? 'Premium gives you more every week.' : 'New ones arrive soon.'}</p>
          {unlocks.plan === 'free' && <button className="go" style={{ marginTop: 12 }} onClick={goPremium}>Go premium</button>}
        </Sheet>
      )}
    </>
  )
}
