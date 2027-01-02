import { useEffect, useRef, useState } from 'react'
import { blocks, clothes, pokes, questions, styleTags } from '../data/options'
import { api } from '../utils/api'
import { addOutfitPhoto, getItem, removeBlock, removeOutfitPhoto, saveBlock, showBlock } from '../utils/blocks'
import { countBlocks, getPercent, getPostSite, isMusicLink, shrinkPhoto } from '../utils/helpers'
import Board from './Board'
import Camera from './Camera'
import Chips from './Chips'
import Cover from './Cover'
import Icon from './Icon'
import Map from './Map'
import MusicServices from './MusicServices'
import Recorder from './Recorder'
import Ring from './Ring'
import Switch from './Switch'

const empty = {
live:{photo:''},outfit:{pieces:[],photos:[],items:[],tags:[]},music:{items:[],link:''},prompt:{question:questions[0],text:'',audio:''},movies:{items:[]},books:{items:[]},places:{items:[]},gallery:{items:[]},info:{work:'',school:'',languages:'',drinking:'',smoking:'',children:''},social:{link:'',caption:''},poke:{text:''}}

const kinds = { music: 'song', movies: 'movie', books: 'book', places: 'place' }
const spots = [{ x: 132, y: 92 }, { x: 206, y: 110 }, { x: 170, y: 62 }]

// The mission pop-up. "id" says which profile block we are filling in.
export default function Mission({ id, user, setUser, refresh, showToast, onClose }) {
  const block = blocks.find((block) => block.id === id)
  const number = blocks.indexOf(block) + 1
  const [editing] = useState(Boolean(user.blocks[id]))
  const kind = kinds[id]

  // The answer is kept here until the user taps the button
  const [answer, setAnswer] = useState({ ...empty[id], ...user.blocks[id] })
  const [search, setSearch] = useState('')
  const [starters, setStarters] = useState([])
  const [results, setResults] = useState([])
  const [searchNote, setSearchNote] = useState('')
  const [label, setLabel] = useState('Food')
  const [mode, setMode] = useState(answer.audio ? 'Speak' : 'Write')
  const [recording, setRecording] = useState(false)
  const [camera, setCamera] = useState(false)
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)

  function change(field, value) {
    setAnswer((old) => ({ ...old, [field]: value }))
  }

  // Escape closes the mission
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') skip()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (kind) api('/entities/starters?kind=' + kind).then((list) => setStarters(list.map(getItem))).catch((error) => showToast(error.message))
  }, [])

  // Search songs, movies, books and places while the user types
  useEffect(() => {
    const text = search.trim()
    setSearchNote('')
    if (!kind || text.length < 2) return setResults([])
    let old = false
    const timer = setTimeout(async () => {
      try {
        const list = await api('/entities/search?kind=' + kind + '&q=' + encodeURIComponent(text))
        if (!old) setResults(list.map(getItem))
      } catch (error) {
        if (!old) setSearchNote(error.message)
      }
    }, 400)
    return () => {
      old = true
      clearTimeout(timer)
    }
  }, [search])

  function isReady() {
    if (busy) return false
    if (id === 'live') return answer.photo !== ''
    if (id === 'outfit') return answer.pieces.length > 0 || answer.photos.length > 0
    if (id === 'prompt') return (answer.text.trim().length > 2 || answer.audio !== '') && !recording
    if (id === 'info') return Object.values(answer).some((text) => text.trim() !== '')
    if (id === 'social') return getPostSite(answer.link) !== '' && answer.caption.trim() !== ''
    if (id === 'poke') return answer.text.trim() !== ''
    if (id === 'music') return answer.items.length > 0 || Boolean(answer.link)
    return answer.items.length > 0
  }

  function skip() {
    if (!editing && !user.later.includes(id)) setUser((user) => ({ ...user, later: [...user.later, id] }))
    onClose()
  }

  // Shows "busy" while something is sent to the backend
  async function run(job) {
    setBusy(true)
    try {
      await job()
    } catch (error) {
      showToast(error.message)
    }
    setBusy(false)
  }

  function save() {
    if (id === 'music' && answer.link && !isMusicLink(answer.link)) return showToast('Paste a Spotify or Apple Music link')
    run(async () => {
      try {
        await saveBlock(id, user.blocks[id], answer)
      } finally {
        await refresh().then((data) => {
          if (!data) return
          setUser((user) => ({ ...user, later: user.later.filter((item) => item !== id) }))
          percent.current = getPercent(data)
        })
      }
      if (editing) showToast('Saved')
      else if (percent.current === 100) showToast('Profile complete ✦')
      else showToast(block.name + ' added. Profile ' + percent.current + '%')
      onClose(id)
    })
  }
  const percent = useRef(0)

  function remove() {
    run(async () => {
      await removeBlock(id)
      await refresh()
      showToast(block.name + ' removed')
      onClose()
    })
  }

  function setShown(field, value) {
    change(field, value)
    run(async () => {
      await showBlock(id, { [field]: value })
      await refresh()
    })
  }

  // The backend cuts the clothes out of the photo, so this one is saved right away
  function pickOutfitPhoto(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    showToast('Cutting it out…')
    run(async () => {
      const { photos, items } = await addOutfitPhoto(await shrinkPhoto(file))
      setAnswer((old) => ({ ...old, photos, items }))
      setSelected(photos[photos.length - 1]._id)
      await refresh()
    })
  }

  function dropOutfitPhoto() {
    run(async () => {
      const { photos, items } = await removeOutfitPhoto(selected)
      setAnswer((old) => ({ ...old, photos, items }))
      setSelected(null)
      await refresh()
    })
  }

  function movePhoto(photoId, changes) {
    setAnswer((old) => ({ ...old, photos: old.photos.map((photo) => (photo._id === photoId ? { ...photo, ...changes } : photo)) }))
  }

  function saveLayout() {
    api('/blocks/outfit/layout', 'PUT', { items: [...answer.items.filter((item) => item.piece), ...answer.photos] }).then(refresh).catch((error) => showToast(error.message))
  }

  function pickGalleryPhoto(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (answer.items.length >= 4) return showToast('Pick up to 4')
    run(async () => {
      const photo = await shrinkPhoto(file)
      change('items', [...answer.items, { photo: URL.createObjectURL(photo), file: photo, label }])
    })
  }

  // Songs, movies, books and places: tap to add, tap again to remove
  const max = id === 'places' ? 3 : 6
  function pickItem(item) {
    const picked = answer.items.some((other) => other.entityId === item.entityId)
    if (picked) change('items', answer.items.filter((other) => other.entityId !== item.entityId))
    else if (answer.items.length >= max) return showToast('Pick up to ' + max)
    else change('items', [...answer.items, item])
    setSearch('')
  }

  function addOwn() {
    run(async () => pickItem(getItem(await api('/entities', 'POST', { kind, title: search.trim() }))))
  }

  // The searchable list
  function pickList(placeholder) {
    const text = search.trim().toLowerCase()
    const all = text === '' ? [...answer.items, ...starters] : [...[...answer.items, ...starters].filter((item) => (item.title + item.by).toLowerCase().includes(text)), ...results]
    const list = all.filter((item, index) => all.findIndex((other) => other.entityId === item.entityId) === index)
    const isNew = text !== '' && !list.some((item) => item.title.toLowerCase() === text)
    return (
      <>
        <p className="ask">{answer.items.length > 0 ? answer.items.length + ' of ' + max + ' picked' : 'Tap a few. One is enough to start.'}</p>
        <input className="in" type="search" placeholder={placeholder} value={search} onChange={(e) => setSearch(e.target.value)} />
        {searchNote && <p className="note">{searchNote}. You can still add it yourself.</p>}
        <div className="pick">
          {list.map((item) => {
            const picked = answer.items.some((other) => other.entityId === item.entityId)
            return <button key={item.entityId} aria-pressed={picked} onClick={() => pickItem(item)}><Cover type={id} title={item.title} image={item.image} small /><span>{item.title}<small>{item.by}</small></span><i>{picked && '✓'}</i></button>
          })}
          {isNew && <button disabled={busy} onClick={addOwn}><Cover type={id} title={search.trim()} small /><span>Add “{search.trim()}”</span><i>+</i></button>}
        </div>
      </>
    )
  }

  const current = id === 'outfit' && answer.photos.find((photo) => photo._id === selected)

  return (
    <div id="quest">
      <section className="ref mis" role="dialog" aria-modal="true" aria-label={block.name}>
        <h3>{block.title}</h3>
        <p className="hd">//{editing ? 'edit' : 'mission'} {number} of {blocks.length}</p>
        <Ring percent={editing ? getPercent(user) : ((countBlocks(user) + 1) / blocks.length) * 100}><Icon name={id} /></Ring>
        <button className="xx" onClick={skip} aria-label="Do this later"><Icon name="close" /></button>

        <div className="q">
          {id === 'live' && (
            <>
              <p className="ask">One quick photo, no retouching. It shows you’re real.</p>
              {camera
                ? <Camera showToast={showToast} onDone={(photos) => { setAnswer((old) => ({ ...old, ...photos, photo: URL.createObjectURL(photos.back), selfie: URL.createObjectURL(photos.file) })); setCamera(false) }} />
                : <>
                  {answer.photo && <div className="shots"><img className="ph bigphoto" src={answer.photo} alt="Your live photo" />{answer.selfie && <img src={answer.selfie} alt="Your selfie" />}</div>}
                  <button className="white" onClick={() => setCamera(true)}>{answer.photo ? 'Retake photo' : 'Open camera'}</button>
                </>}
              <p className="note">Only new photos from the camera work here, not old ones from your phone.</p>
            </>
          )}

          {id === 'outfit' && (
            <>
              <p className="ask">Tap the pieces that feel like you, or add photos of your clothes. We cut them out for you.</p>
              <div className="im4 im3">
                {clothes.map((piece) => (
                  <button key={piece.id} aria-pressed={answer.pieces.includes(piece.id)} onClick={() => change('pieces', answer.pieces.includes(piece.id) ? answer.pieces.filter((item) => item !== piece.id) : [...answer.pieces, piece.id])}><span className={'swt t-' + piece.id}></span><small>{piece.name}</small></button>
                ))}
                <label className="up">+ Photo<input type="file" accept="image/*" disabled={busy} onChange={pickOutfitPhoto} /></label>
              </div>
              {answer.photos.length > 0 && (
                <>
                  <p className="ask">Drag your clothes around</p>
                  <Board photos={answer.photos} selected={selected} onSelect={setSelected} onMove={movePhoto} onDrop={saveLayout} />
                </>
              )}
              {current && (
                <>
                  <label className="l">Size<span>{Math.round(current.size)}%</span></label>
                  <input type="range" min="15" max="100" value={current.size} style={{ '--p': (current.size - 15) / 0.85 + '%' }} onChange={(e) => movePhoto(selected, { size: Number(e.target.value) })} onPointerUp={saveLayout} onKeyUp={saveLayout} aria-label="Size" />
                  <label className="l">Turn<span>{Math.round(current.turn)}°</span></label>
                  <input type="range" min="-180" max="180" value={current.turn} style={{ '--p': (current.turn + 180) / 3.6 + '%' }} onChange={(e) => movePhoto(selected, { turn: Number(e.target.value) })} onPointerUp={saveLayout} onKeyUp={saveLayout} aria-label="Turn" />
                  <button className="alt" disabled={busy} onClick={dropOutfitPhoto}>Remove this photo</button>
                </>
              )}
              <p className="ask">Style tags, if you like</p>
              <Chips options={styleTags} value={answer.tags} max={4} showToast={showToast} onChange={(tags) => change('tags', tags)} />
            </>
          )}

          {id === 'music' && (
            <>
              {pickList('Search songs or artists')}
              <label className="fld" htmlFor="link">Spotify or Apple Music playlist</label>
              <input className="in" id="link" placeholder="Paste a playlist link" value={answer.link || ''} onChange={(e) => change('link', e.target.value)} />
              <MusicServices showToast={showToast} onChange={() => refresh().then((data) => data && setAnswer({ ...empty.music, ...data.blocks.music }))} />
            </>
          )}
          {id === 'movies' && pickList('Search films')}
          {id === 'books' && pickList('Search books or authors')}

          {id === 'prompt' && (
            <>
              <Chips options={questions} value={answer.question} onChange={(question) => change('question', question)} />
              <div className="seg">{['Write', 'Speak'].map((name) => <button key={name} aria-pressed={mode === name} onClick={() => setMode(name)}>{name}</button>)}</div>
              {mode === 'Speak' && <Recorder audio={answer.audio} showToast={showToast} onRecording={setRecording} onDone={(file) => setAnswer((old) => ({ ...old, file, audio: URL.createObjectURL(file) }))} />}
              <textarea className="in answer" maxLength="150" placeholder={mode === 'Speak' ? 'What you said, so people can read it' : 'Your answer'} value={answer.text} onChange={(e) => change('text', e.target.value)} />
            </>
          )}

          {id === 'places' && (
            <>
              <div className="map"><Map pins={answer.items.length > 0 ? spots.slice(0, answer.items.length) : [{ ...spots[0], grey: true }]} /></div>
              {pickList('Search cafés, parks, cities…')}
              <p className="note">People see the names of your places, never where you are.</p>
            </>
          )}

          {id === 'gallery' && (
            <>
              <p className="ask">Up to 4 photos. Tap one to remove it.</p>
              <div className="im4 im3">
                {answer.items.map((photo) => <button key={photo.photo} aria-pressed="true" aria-label={'Remove this ' + photo.label + ' photo'} onClick={() => change('items', answer.items.filter((item) => item !== photo))}><img className="ph" src={photo.photo} alt="" /><small>{photo.label}</small></button>)}
                <label className="up">+ Photo<input type="file" accept="image/*" onChange={pickGalleryPhoto} /></label>
              </div>
              <p className="ask">Label for the next photo</p>
              <Chips options={['Food', 'Travel']} value={label} onChange={setLabel} />
            </>
          )}

          {id === 'info' && (
            <>
              <div className="fields">
                <input className="in" placeholder="What do you do?" maxLength="40" value={answer.work} onChange={(e) => change('work', e.target.value)} />
                <input className="in" placeholder="Where did you study?" maxLength="40" value={answer.school} onChange={(e) => change('school', e.target.value)} />
                <input className="in" placeholder="Languages" maxLength="40" value={answer.languages} onChange={(e) => change('languages', e.target.value)} />
              </div>
              <p className="fld">Drinking</p>
              <Chips options={['Never', 'Sometimes', 'Often']} value={answer.drinking} onChange={(value) => change('drinking', value)} />
              <p className="fld">Smoking</p>
              <Chips options={['Never', 'Sometimes', 'Often']} value={answer.smoking} onChange={(value) => change('smoking', value)} />
              <p className="fld">Children</p>
              <Chips options={['Want children', 'Don’t want children', 'Not sure']} value={answer.children} onChange={(value) => change('children', value)} />
            </>
          )}

          {id === 'social' && (
            <>
              <p className="ask">Paste a link to a post and say why it’s you.</p>
              <div className="fields">
                <input className="in" placeholder="https://" value={answer.link} onChange={(e) => change('link', e.target.value)} />
                <input className="in" placeholder="Why this one?" maxLength="80" value={answer.caption} onChange={(e) => change('caption', e.target.value)} />
              </div>
              <p className="note">Works with Instagram, TikTok, YouTube, X, Threads and Pinterest links.</p>
            </>
          )}

          {id === 'poke' && (
            <>
              <p className="ask">This becomes the button on your profile.</p>
              <Chips options={pokes} value={answer.text} onChange={(text) => change('text', text)} />
              <input className="in answer" placeholder="Or write your own" maxLength="26" value={answer.text} onChange={(e) => change('text', e.target.value)} />
            </>
          )}

          {editing && (
            <>
              {id !== 'info' && <div className="solo switches" style={{ marginTop: 16 }}>
                <Switch label="Show on my profile" checked={answer.visible} onChange={(value) => setShown('visible', value)} />
                {['outfit', 'music', 'movies', 'books', 'places', 'gallery'].includes(id) && <Switch label="Use in Incognito" note="Without your name or photos" checked={answer.anonymous} onChange={(value) => setShown('anonymous', value)} />}
              </div>}
              <button className="alt" disabled={busy} onClick={remove}>Remove this block</button>
            </>
          )}
        </div>

        <button className="go pill" onClick={save} disabled={!isReady()}><span>{busy ? 'One moment…' : editing ? 'Save changes' : 'Add to profile'}</span></button>
      </section>
    </div>
  )
}
