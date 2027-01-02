import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import Avatar from '../components/Avatar'
import Icon from '../components/Icon'
import ReportSheet from '../components/ReportSheet'
import Sheet from '../components/Sheet'
import TopBar from '../components/TopBar'
import { api } from '../utils/api'
import { getTime, shrinkPhoto } from '../utils/helpers'
import { things } from '../utils/user'

export default function Chat({ user, refresh, showToast }) {
  const router = useRouter()
  const { id } = router.query
  const [chat, setChat] = useState(null)
  const [text, setText] = useState('')
  const [popup, setPopup] = useState(null) // 'more' or 'report'
  const [busy, setBusy] = useState(false)
  const list = useRef(null)

  // Get the messages now, and again every 3 seconds
  useEffect(() => {
    if (!router.isReady) return
    let closed = false
    async function load(isFirst) {
      if (document.hidden && !isFirst) return
      try {
        const data = await api('/matches/' + id)
        if (!closed) setChat(data)
      } catch (error) {
        if (closed || !isFirst) return
        showToast(error.message)
        router.replace('/messages')
      }
    }
    load(true)
    const timer = setInterval(load, 3000)
    return () => {
      closed = true
      clearInterval(timer)
    }
  }, [router.isReady, id])

  // Scroll to the newest message
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [chat?.messages.length])

  if (!chat) return null
  const { person, messages, context } = chat
  const name = person.firstName
  const archived = user.chats.find((item) => item.id === id)?.archived

  async function run(job) {
    setBusy(true)
    try {
      await job()
    } catch (error) {
      showToast(error.message)
    }
    setBusy(false)
  }

  function send(body) {
    if (busy) return
    run(async () => {
      await api('/matches/' + id + '/messages', 'POST', body)
      if (body.text) setText('')
      setChat(await api('/matches/' + id))
    })
  }

  function sendPhoto(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    showToast('Sending…')
    run(async () => {
      const form = new FormData()
      form.append('file', await shrinkPhoto(file), 'photo.jpg')
      await api('/matches/' + id + '/messages', 'POST', form)
      setChat(await api('/matches/' + id))
    })
  }

  // For archive and unmatch
  function leave(path, method, body, message) {
    run(async () => {
      await api('/matches/' + id + path, method, body)
      await refresh()
      showToast(message)
      router.push('/messages')
    })
  }

  const last = messages[messages.length - 1]
  const quickReplies = last ? ['Haha, yes', 'Tell me more', 'Shall we meet this week?'] : ['Hey, how’s your week?', 'What are you listening to?', 'Coffee soon?']

  function getDay(message) {
    const date = new Date(message.createdAt)
    return date.toDateString() === new Date().toDateString() ? 'Today' : date.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })
  }

  return (
    <>
      <TopBar back="/messages" right={<button className="ic1" onClick={() => setPopup('more')} aria-label="More options"><Icon name="more" className="more" /></button>}>
        <h2 className="idn"><button onClick={() => router.push('/discover?id=' + person.userId)}><Avatar name={name} photo={person.photo} round /><span>{name}<small>{person.online ? 'Online' : 'Offline'}</small></span></button></h2>
      </TopBar>

      <div className="msgs" ref={list} aria-live="polite">
        <span className="dv">{context ? 'It started with ' + (context.title.startsWith('Whole ') ? 'the ' + things[context.type] : context.title) : 'You like each other'}</span>
        {messages.map((message, index) => (
          <div key={message._id} style={{ display: 'contents' }}>
            {(index === 0 || getDay(messages[index - 1]) !== getDay(message)) && <span className="dv">{getDay(message)}</span>}
            <div className={'msg' + (message.mine ? ' me' : '')}>
              {message.image && <img src={message.image} alt="Photo" onLoad={() => { list.current.scrollTop = list.current.scrollHeight }} />}
              {message.text}
              <small>{getTime(message.createdAt)}{message === last && message.mine && (message.readAt ? ', read' : message.deliveredAt ? ', delivered' : ', sent')}</small>
            </div>
          </div>
        ))}
      </div>

      {!last?.mine && <div className="sgs">{quickReplies.map((reply) => <button key={reply} className="sug" onClick={() => send({ text: reply })}>{reply}</button>)}</div>}

      <form className="send" onSubmit={(e) => { e.preventDefault(); if (text.trim()) send({ text: text.trim() }) }}>
        <label className="up" aria-label="Send a photo"><Icon name="live" /><input type="file" accept="image/*" disabled={busy} onChange={sendPhoto} /></label>
        <input className="in" placeholder="Your message" aria-label="Your message" autoComplete="off" maxLength="300" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="go">Send</button>
      </form>

      {popup === 'more' && (
        <Sheet title={name} onClose={() => setPopup(null)}>
          <div className="fields">
            <button className="white" onClick={() => leave('/archive', 'PUT', { archived: !archived }, archived ? 'Back in your messages' : 'Archived')}>{archived ? 'Take out of archive' : 'Archive chat'}</button>
            <button className="white" onClick={() => leave('/unmatch', 'POST', undefined, name + ' removed')}>Unmatch and remove chat</button>
            <button className="white" onClick={() => setPopup('report')}>Hide or report</button>
          </div>
        </Sheet>
      )}
      {popup === 'report' && <ReportSheet id={person.userId} name={name} refresh={refresh} showToast={showToast} onClose={() => setPopup(null)} onDone={() => router.push('/messages')} />}
    </>
  )
}
