import { useRef, useState } from 'react'
import { getHeight, getPostSite, getTaken, plural } from '../utils/helpers'
import Avatar from './Avatar'
import Cover from './Cover'
import Icon from './Icon'
import Map from './Map'
import Ring from './Ring'
import Wave from './Wave'

// Shows a profile as tiles. Small tiles sit two in a row.
// onLike and onOpen come from the page. Without onLike there are no hearts.
export default function ProfileFeed({ person, unit, photo, liked = [], onLike, onOpen, children }) {
  const [playing, setPlaying] = useState(false)
  const [bar, setBar] = useState(0)
  const player = useRef(null)
  const { outfit, music, movies, live, prompt, books, places, gallery, social, info = {} } = Object.fromEntries(Object.entries(person.blocks).filter(([, block]) => block.visible !== false))

  function play() {
    if (playing) player.current.pause()
    else player.current.play()
  }

  // Recordings from Chrome have no length until the end, so we also count seconds
  function onTime(e) {
    const { currentTime, duration } = e.target
    setBar(Math.ceil((currentTime / (Number.isFinite(duration) ? duration : 30)) * 26))
  }

  function title(text, note) {
    return <span className="th">{text}<small>//{note}</small></span>
  }

  function facts(list) {
    return list.filter((fact) => fact[1]).map((fact) => <span key={fact[1]}><Icon name={fact[0]} />{fact[1]}</span>)
  }

  const tiles = []

  if (outfit) {
    tiles.push({ id: 'outfit', small: true, content: (
      <button className="tap" onClick={() => onOpen('outfit')}>
        {title('Outfit', (outfit.tags[0] || 'this week').toLowerCase())}
        <span className="sws">
          {outfit.photos.slice(0, 4).map((photo) => <span key={photo._id}><img className="ph cut" src={photo.image} alt="Outfit piece" /></span>)}
          {outfit.pieces.slice(0, Math.max(0, 4 - outfit.photos.length)).map((piece) => <span key={piece}><span className={'swt t-' + piece}></span></span>)}
        </span>
      </button>) })
  }
  if (music) {
    tiles.push({ id: 'music', small: true, content: (
      <button className="tap" onClick={() => onOpen('music')}>
        {title('On repeat', plural(music.items.length, 'song'))}
        <span className="tl">{music.items.slice(0, 3).map((song) => <span key={song.entityId}><Cover type="music" title={song.title} image={song.image} /><b>{song.title}<small>{song.by}</small></b></span>)}</span>
      </button>) })
  }

  const about = facts([['cake', person.age], ['person', [person.gender, person.pronouns].filter(Boolean).join(', ')], ['heart', person.sexuality], ['ruler', person.height && getHeight(person.height, unit)], ['globe', person.ethnicity]])
  const work = facts([['work', info.work]])
  if (about.length + work.length > 0) {
    tiles.push({ id: 'about', className: 'strip', content: <>{about.length > 0 && <div className="fx1">{about}</div>}{work.length > 0 && <div className="fx2">{work}</div>}</> })
  }

  if (movies) {
    tiles.push({ id: 'movies', small: true, content: (
      <button className="tap" onClick={() => onOpen('movies')}>
        {title('Films', plural(movies.items.length, 'film'))}
        <span className="post">{movies.items.slice(0, 3).reverse().map((movie) => <Cover key={movie.entityId} type="movies" title={movie.title} image={movie.image} />)}</span>
      </button>) })
  }
  if (live) {
    tiles.push({ id: 'live', small: true, className: 'shot', content: <><img className="ph" src={live.photo} alt="Live photo" /><div className="ins"><Avatar name={person.name} photo={live.selfie || photo} /></div><p>Live photo<small>{getTaken(live.capturedAt)}</small></p></> })
  }
  if (prompt) {
    tiles.push({ id: 'prompt', className: 'say', content: (
      <>
        {title(prompt.question, prompt.audio ? 'voice' : 'prompt')}
        <p className="pq">{prompt.text}</p>
        {prompt.audio && <div className="vc"><button onClick={play} aria-label={playing ? 'Pause' : 'Play'}><Icon name="play" filled /></button><Wave active={bar} /><audio ref={player} src={prompt.audio} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setBar(0)} onTimeUpdate={onTime}></audio></div>}
      </>) })
  }
  if (books) {
    tiles.push({ id: 'books', content: <>{title('Bookshelf', plural(books.items.length, 'book'))}<div className="shelf">{books.items.map((book) => <button key={book.entityId} onClick={() => onOpen('books', book.title)}><Cover type="books" title={book.title} image={book.image} /></button>)}</div></> })
  }
  if (places) {
    const spots = [{ x: 132, y: 92 }, { x: 186, y: 110 }, { x: 162, y: 62 }]
    tiles.push({ id: 'places', small: true, className: 'shot', content: <><button className="tap mp" onClick={() => onOpen('places')} aria-label="Open favourite places"><Map pins={spots.slice(0, places.items.length)} /></button><p>{places.items[0].title}<small>Favourite place</small></p></> })
  }
  if (gallery) {
    tiles.push({ id: 'gallery', small: true, className: 'shot', content: <><button className="tap mp" onClick={() => onOpen('gallery')} aria-label="Open photos"><img className="ph" src={gallery.items[0].photo} alt="" /></button><p>{gallery.items[0].label}<small>{plural(gallery.items.length, 'photo')}</small></p></> })
  }

  const more = facts([['compass', person.lookingFor], ['drink', info.drinking && 'Drinks: ' + info.drinking.toLowerCase()], ['smoke', info.smoking && 'Smokes: ' + info.smoking.toLowerCase()], ['people', info.children]])
  const school = facts([['language', info.languages], ['school', info.school]])
  if (more.length + school.length > 0) {
    tiles.push({ id: 'more', className: 'strip', content: <>{more.length > 0 && <div className="fx1">{more}</div>}{school.length > 0 && <div className="fx2">{school}</div>}</> })
  }

  if (social) {
    tiles.push({ id: 'social', content: <>{title('Saved post', getPostSite(social.link))}<p className="pq">{social.caption}</p><a href={social.link} target="_blank" rel="noopener noreferrer">Open post</a></> })
  }

  // A small tile with no neighbour takes the full width
  let left = true
  tiles.forEach((tile, index) => {
    const next = tiles[index + 1]
    if (!tile.small) {
      tile.wide = true
      left = true
    } else if (left && !(next && next.small)) {
      tile.wide = true
    } else {
      left = !left
    }
  })

  if (tiles.length === 0) return <p className="note">Nothing here yet. Finish a mission to fill this in.</p>

  return (
    <div className="feed">
      {children && children[0]}
      {tiles.map((tile) => {
        const canLike = onLike && tile.id !== 'about' && tile.id !== 'more'
        return (
          <section key={tile.id} className={'cell ' + (tile.className || '') + (tile.wide ? ' w2' : '')}>
            {tile.content}
            {canLike && <button className="lk" aria-pressed={liked.includes(tile.id)} aria-label={'Like ' + tile.id} onClick={() => onLike(tile.id)}><Ring percent={liked.includes(tile.id) ? 100 : 0}><Icon name="heart" /></Ring></button>}
          </section>
        )
      })}
      {children && children[1]}
    </div>
  )
}
