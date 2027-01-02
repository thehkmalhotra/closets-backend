import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import AgeAndDistance from '../components/AgeAndDistance'
import Avatar from '../components/Avatar'
import BlockSheet from '../components/BlockSheet'
import Chips from '../components/Chips'
import Icon from '../components/Icon'
import MenuBar from '../components/MenuBar'
import Mission from '../components/Mission'
import ProfileFeed from '../components/ProfileFeed'
import ReportSheet from '../components/ReportSheet'
import Ring from '../components/Ring'
import Sheet from '../components/Sheet'
import TopBar from '../components/TopBar'
import { blocks, clothes, dealbreakers, pokes } from '../data/options'
import { api } from '../utils/api'
import { getPerson } from '../utils/blocks'
import { getNextMission, getPercent, getTaken, plural } from '../utils/helpers'
import { newUser, savePreferences } from '../utils/user'

let bannerShown = false // show the mission banner only once per visit

export default function Discover({ user, setUser, refresh, showToast }) {
  const router = useRouter()
  const [people, setPeople] = useState([]) // the ranked list from the backend
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const person = people[0]

  const [popup, setPopup] = useState(null) // 'person', 'poke', 'filters', 'report' or 'block'
  const [topic, setTopic] = useState({}) // what the poke or block pop-up is about
  const [comment, setComment] = useState('')
  const [atEnd, setAtEnd] = useState(false)
  const [banner, setBanner] = useState(null)
  const [mission, setMission] = useState(null)

  // Get people. A link like /discover?id=... shows that person first.
  async function loadPeople() {
    try {
      const { id } = router.query
      const first = id ? await api('/profile/' + id) : null
      const list = (await api('/discover')).filter((item) => item.userId !== id)
      setPeople([first, ...list].filter(Boolean).map(getPerson))
    } catch (error) {
      showToast(error.message)
      if (router.query.id) router.replace('/discover')
    }
    setReady(true)
  }
  useEffect(() => {
    if (router.isReady && user.active) loadPeople()
  }, [router.isReady, router.query.id])

  // The filters are saved a moment after the last change
  const filters = JSON.stringify([user.meet, user.minAge, user.maxAge, user.distance, user.dealbreakers])
  const savedFilters = useRef(filters)
  useEffect(() => {
    if (filters === savedFilters.current || popup !== 'filters') return
    const timer = setTimeout(async () => {
      try {
        await savePreferences(user)
        await api('/profile', 'PUT', { dealbreakers: user.dealbreakers })
        savedFilters.current = filters
        await loadPeople()
      } catch (error) {
        showToast(error.message)
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [filters])

  // Tell the backend how long the user looked at someone
  useEffect(() => {
    if (!person) return
    const start = Date.now()
    return () => {
      const dwellTime = Math.round((Date.now() - start) / 1000)
      if (dwellTime > 2) api('/interactions', 'POST', { toUserId: person.id, action: 'dwell', dwellTime }).catch(() => {})
    }
  }, [person?.id])

  // Show the next person, or ask for more people
  function showNext() {
    setPeople(people.slice(1))
    setAtEnd(false)
    if (router.query.id) router.replace('/discover')
    else if (people.length === 1) loadPeople()
  }

  // Suggest one mission after a few seconds
  useEffect(() => {
    const next = getNextMission(user)
    if (bannerShown || !user.popups || !next || popup) return
    const timer = setTimeout(() => {
      bannerShown = true
      setBanner(next)
    }, 3500)
    return () => clearTimeout(timer)
  }, [user.blocks, user.popups, user.later, popup])

  function openPoke(id, item) {
    setTopic({ id: id, item: item })
    setComment('')
    setBanner(null)
    setPopup('poke')
  }

  function openBlock(id, item) {
    setTopic({ id: id, item: item })
    setPopup('block')
  }

  function onScroll(e) {
    const box = e.target
    setAtEnd(box.scrollTop + box.clientHeight > box.scrollHeight - 230)
  }

  async function pass() {
    if (busy) return
    setBusy(true)
    try {
      const { interaction } = await api('/interactions', 'POST', { toUserId: person.id, action: 'skip' })
      showNext()
      showToast('Passed on ' + person.name, async () => {
        try {
          await api('/interactions/' + interaction._id + '/undo', 'POST')
          setPeople((list) => [person, ...list.filter((item) => item.id !== person.id)])
        } catch (error) {
          showToast(error.message)
        }
      })
    } catch (error) {
      showToast(error.message)
    }
    setBusy(false)
  }

  function message() {
    setTopic({ id: 'message' })
    setComment('')
    setPopup('poke')
  }

  // A poke about something on the profile is a like or a comment. The backend learns from what it was about.
  async function sendPoke(double) {
    const text = comment.trim()
    const block = person.blocks[topic.id]
    const item = topic.item && block.items.find((item) => item.title === topic.item)
    let action = 'poke'
    if (block) action = text ? 'comment' : 'like'
    if (topic.id === 'message') action = 'message'
    if (double) action = 'double_like'
    if (busy) return
    setBusy(true)
    try {
      const { match } = await api('/interactions', 'POST', { toUserId: person.id, action, message: text, blockId: block?.blockId, itemId: item?.id || block?.itemId })
      setPopup(null)
      await refresh()
      if (match) return router.push('/match?id=' + match._id)
      showNext()
      showToast(topic.id === 'message' ? 'Sent. You can chat when ' + person.name + ' likes you back' : 'Poked ' + person.name + ' ✦')
    } catch (error) {
      showToast(error.message)
    }
    setBusy(false)
  }

  async function seeAgain() {
    try {
      await api('/discover/again', 'POST')
      await loadPeople()
    } catch (error) {
      showToast(error.message)
    }
  }

  const thing = getThing(topic)
  const isSaved = person && user.saved.some((item) => item.userId === person.id && item.thing === thing)

  async function saveForLater() {
    try {
      const saved = await api('/profile/saved', 'PUT', { userId: person.id, name: person.name, block: topic.id, thing })
      setUser((user) => ({ ...user, saved: saved }))
      showToast(isSaved ? 'Removed from saved' : 'Saved. Find it in Matches')
      setPopup(null)
    } catch (error) {
      showToast(error.message)
    }
  }

  const shared = person ? getShared(user, person) : []
  const sameGoal = person && person.lookingFor === user.lookingFor
  const poke = person && topic.id ? getPoke(topic, person, shared) : null

  return (
    <>
      <TopBar
        title={person ? '' : 'Discover'}
        left={<Link href="/incognito" className="ic1" aria-label="Incognito"><Icon name="incognito" /></Link>}
        right={<button className="ic1" aria-label="Filters" onClick={() => setPopup('filters')}><Icon name="filter" /></button>}
      >
        {person && (
          <h2 className="idn">
            <button onClick={() => setPopup('person')}><Avatar name={person.name} photo={person.photo} round /><span>{person.name}, {person.age}{person.blocks.live && <Check />}<small>{getPlace(person)}</small></span></button>
          </h2>
        )}
      </TopBar>

      {/* The key starts every new person at the top of the page */}
      <div key={person?.id || 'end'} className="body" onScroll={onScroll}>
        {!person && ready && (
          <section className="ref has">
            <h3>That’s everyone{'\n'}for now</h3>
            <p className="hd">//new people join every day</p>
            <p className="tx">Try a wider distance or age range, or look again at people you passed on.</p>
            <button className="white" onClick={() => setPopup('filters')}>Change filters</button>
            <button className="go pill" onClick={seeAgain}>See them again</button>
          </section>
        )}

        {person && (
          <ProfileFeed key={person.id} person={person} photo={person.photo} unit={user.unit} liked={user.saved.filter((item) => item.userId === person.id).map((item) => item.block)} onLike={openPoke} onOpen={openBlock}>
            {/* First child: goes above the tiles */}
            {shared.length > 0 || sameGoal ? (
              <section className="cell w2 com">
                <span className="th">{shared.length > 0 ? plural(shared.length, 'thing') + ' in common' : 'You want the same thing'}<small>//why you’re seeing {person.name}</small></span>
                <div className="chips">
                  {shared.slice(0, 3).map((item) => <button key={item.id + item.title} className="chip" onClick={() => openPoke(item.id, item.title)}><Icon name={item.id} />{item.title}</button>)}
                  {shared.length > 3 && <span className="mo">+{shared.length - 3} more</span>}
                  {sameGoal && <span className="mo">Both: {person.lookingFor.toLowerCase()}</span>}
                </div>
              </section>
            ) : null}
            {/* Second child: goes below the tiles */}
            <>
              <section className="ref has w2">
                <h3>Say hi to{'\n'}{person.name}</h3>
                <p className="hd">//{person.name}’s own opener</p>
                <Avatar name={person.name} photo={person.photo} round />
                <p className="tx">{person.blocks.poke ? '“' + person.blocks.poke.text + '”' : 'Start with what you noticed.'}</p>
                <div className="duo"><button className="white" onClick={pass}>Pass</button><button className="white" onClick={message}>Message</button></div>
                <button className="go pill" onClick={() => openPoke('profile')}><Icon name="heart" filled /><span>Poke {person.name}</span></button>
              </section>
              <button className="alt w2" onClick={() => setPopup('report')}>Hide or report {person.name}</button>
            </>
          </ProfileFeed>
        )}
      </div>

      {person && (
        <div className={'fl' + (atEnd ? ' off' : '')}>
          <button className="ib pass" onClick={pass} aria-label={'Pass on ' + person.name}><Icon name="close" /></button>
          <button className="go" onClick={() => openPoke('profile')}><Icon name="heart" filled /><span>Poke</span></button>
        </div>
      )}
      <MenuBar active="Discover" user={user} />

      {banner && !mission && (
        <div id="ban">
          <Ring percent={getPercent(user)}><Icon name={banner} /></Ring>
          <button onClick={() => { setMission(banner); setBanner(null) }}>{blocks.find((block) => block.id === banner).title}<small>New mission, +9% profile</small></button>
          <button aria-label="Not now" onClick={() => { setUser((user) => ({ ...user, later: [...user.later, banner] })); setBanner(null) }}><Icon name="close" /></button>
        </div>
      )}
      {mission && <Mission id={mission} user={user} setUser={setUser} refresh={refresh} showToast={showToast} onClose={() => setMission(null)} />}

      {popup === 'person' && (
        <Sheet title={person.name + ', ' + person.age} onClose={() => setPopup(null)}>
          <div className="portrait"><Avatar name={person.name} photo={person.photo} /></div>
          <p>{[person.blocks.info?.work, getPlace(person), person.lookingFor && 'Looking for: ' + person.lookingFor.toLowerCase()].filter(Boolean).join('. ')}.</p>
          {person.blocks.live && <p className="chk"><Check />Live photo, {getTaken(person.blocks.live.capturedAt).toLowerCase()}</p>}
          <button className="white" onClick={() => setPopup('report')}>Hide or report</button>
        </Sheet>
      )}

      {popup === 'poke' && (
        <Sheet title={poke.title} onClose={() => setPopup(null)}>
          <div className="quo"><Avatar name={person.name} photo={person.photo} round /><p>{poke.quote}</p></div>
          <p className="fld">Start with</p>
          <Chips options={poke.openers} value={comment} onChange={setComment} />
          <textarea className="in" maxLength="150" placeholder="Or write your own" aria-label="Your comment" value={comment} onChange={(e) => setComment(e.target.value)} />
          <p className="count">{comment.length} of 150</p>
          <button className="go" disabled={busy || (topic.id === 'message' && comment.trim() === '')} onClick={() => sendPoke(false)}>{topic.id === 'message' ? 'Send message' : 'Send poke'}</button>
          {person.blocks[topic.id] && <button className="white" style={{ marginTop: 8 }} disabled={busy} onClick={() => sendPoke(true)}>Double like</button>}
          {person.blocks[topic.id] && <button className="alt" onClick={saveForLater}>{isSaved ? 'Remove from saved' : 'Save for later'}</button>}
        </Sheet>
      )}

      {popup === 'block' && (
        <BlockSheet id={topic.id} item={topic.item} block={person.blocks[topic.id]} buttonText="Start a conversation" onItem={(item) => openBlock(topic.id, item)} onButton={() => openPoke(topic.id, topic.item)} onClose={() => setPopup(null)} />
      )}

      {popup === 'filters' && (
        <Sheet title="Filters" onClose={() => setPopup(null)}>
          <p className="fld">Interested in</p>
          <Chips options={['Women', 'Men', 'Nonbinary']} value={user.meet} max={3} showToast={showToast} onChange={(value) => setUser({ ...user, meet: value })} />
          <div className="l" style={{ display: 'flex', justifyContent: 'space-between' }}>Location<span><Link href="/signup?edit=yes&step=10">{user.area}</Link></span></div>
          <AgeAndDistance user={user} setUser={setUser} />
          <p className="fld">Dealbreakers</p>
          <Chips options={dealbreakers} value={user.dealbreakers} max={3} showToast={showToast} onChange={(value) => setUser({ ...user, dealbreakers: value })} />
          <div className="duo">
            <button className="white" onClick={() => setUser({ ...user, meet: [], minAge: newUser.minAge, maxAge: newUser.maxAge, distance: newUser.distance, dealbreakers: [] })}>Clear</button>
            <button className="go" onClick={() => setPopup(null)}>Show {people.length} {people.length === 1 ? 'person' : 'people'}</button>
          </div>
        </Sheet>
      )}

      {popup === 'report' && <ReportSheet id={person.id} name={person.name} refresh={refresh} showToast={showToast} onClose={() => setPopup(null)} onDone={() => { setPopup(null); showNext() }} />}
    </>
  )
}

// The small tick next to a checked profile
function Check() {
  return <svg className="ck" viewBox="0 0 24 24" role="img" aria-label="Has a live photo"><circle cx="12" cy="12" r="11" /><path d="M7 12.5l3.5 3.5L17 9" /></svg>
}

// "3 km, Berlin", without the parts someone hides
function getPlace(person) {
  return [person.km && person.km + ' km', person.area].filter(Boolean).join(', ')
}

// Songs, movies, books and places that are on both profiles
function getShared(user, person) {
  const lists = ['music', 'movies', 'books', 'places'].map((id) => {
    const mine = user.blocks[id] ? user.blocks[id].items : []
    const theirs = person.blocks[id] ? person.blocks[id].items : []
    return mine.filter((item) => theirs.some((other) => other.entityId === item.entityId)).map((item) => ({ id: id, title: item.title }))
  })
  // Take one from each list in turn, so the first three are different
  const shared = []
  for (let i = 0; i < 6; i++) {
    for (const list of lists) if (list[i]) shared.push(list[i])
  }
  return shared
}

// The name we use for a saved item, like "Mia’s playlist"
function getThing(topic) {
  if (topic.item) return topic.item
  const block = blocks.find((block) => block.id === topic.id)
  return block ? block.thing : 'profile'
}

// The title, quote and first lines for the poke pop-up
function getPoke(topic, person, shared) {
  const { outfit, music, movies, books, prompt, places, gallery, social, poke } = person.blocks
  const { id, item } = topic
  const names = (items) => items.map((item) => item.title).join(', ')

  if (id === 'message') return { title: 'Message ' + person.name, quote: poke?.text || 'Say something you noticed.', openers: ['Hey, how’s your week?', 'What are you listening to?', 'Coffee soon?'] }
  if (id === 'profile') return { title: 'Poke ' + person.name, quote: poke?.text || 'Say hi first.', openers: [...new Set([poke?.text, ...pokes])].filter(Boolean) }

  if (item) {
    const openers = { music: ['When did you first hear it?', 'What should I play next?'], movies: ['Best scene?', 'Rewatch it together?'], books: ['What did you take from it?', 'What should I read next?'], places: ['What’s your spot there?', 'Go together sometime?'] }
    const both = shared.some((other) => other.title === item)
    return { title: 'About ' + item, quote: both ? 'It’s on both your profiles.' : 'It’s on ' + person.name + '’s profile.', openers: openers[id] }
  }

  const title = 'About ' + person.name + '’s ' + getThing(topic)
  if (id === 'outfit') {
    const pieces = outfit.pieces.map((piece) => clothes.find((item) => item.id === piece).name)
    return { title, quote: pieces.join(', ') || outfit.tags.join(', ') || 'Their own clothes.', openers: [pieces.length > 0 ? 'Where’s the ' + pieces[0].toLowerCase() + ' from?' : 'Where are these from?', 'You wear this so well'] }
  }
  if (id === 'music') return { title, quote: names(music.items), openers: [music.items[0].title + ' is a great pick', 'What should I play next?'] }
  if (id === 'movies') return { title, quote: names(movies.items), openers: [movies.items[0].title + ', always', 'Rewatch one together?'] }
  if (id === 'books') return { title, quote: names(books.items), openers: ['Which one should I start with?', 'Lend me one?'] }
  if (id === 'prompt') return { title, quote: prompt.text || prompt.question, openers: ['Tell me more about this', 'Same here'] }
  if (id === 'places') return { title, quote: names(places.items), openers: ['What’s your spot there?', 'Go together sometime?'] }
  if (id === 'live') return { title, quote: getTaken(person.blocks.live.capturedAt) + '.', openers: ['Where is this?', 'Wish I was there'] }
  if (id === 'gallery') return { title, quote: gallery.items.map((photo) => photo.label).join(', '), openers: gallery.items[0].label === 'Food' ? ['Did you make that?', 'Where should we eat first?'] : ['Where was this?', 'Where should I go first?'] }
  return { title, quote: social.caption, openers: ['Tell me more about this', 'Same here'] }
}
