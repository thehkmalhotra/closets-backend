import { useEffect, useState } from 'react'
import { api } from '../utils/api'

const names = { spotify: 'Spotify', apple: 'Apple Music', youtube: 'YouTube Music' }

// Imports songs and playlists. A service shows up when its keys are in the backend .env file.
export default function MusicServices({ onChange, showToast }) {
  const [services, setServices] = useState([])
  const [apple, setApple] = useState(null)
  const hasApple = services.some((service) => service.name === 'apple')

  function load() {
    api('/music').then((list) => setServices(list.filter((service) => service.ready))).catch((error) => showToast(error.message))
  }
  useEffect(load, [])

  // Apple needs its own script before the sign-in window can open
  useEffect(() => {
    if (!hasApple) return
    async function start() {
      try {
        const { developerToken } = await api('/music/apple/token')
        setApple(await window.MusicKit.configure({ developerToken, app: { name: 'MIA', build: '1.0' } }))
      } catch {
        showToast('Apple Music could not start')
      }
    }
    if (window.MusicKit) return void start()
    const script = document.createElement('script')
    script.src = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js'
    document.addEventListener('musickitloaded', start, { once: true })
    document.head.appendChild(script)
  }, [hasApple])

  async function onClick({ name, connected }) {
    try {
      if (connected) {
        await api('/music/' + name, 'DELETE')
      } else if (name === 'apple') {
        if (!apple) return showToast('Apple Music is still loading')
        await api('/music/apple/connect', 'POST', { musicUserToken: await apple.authorize() })
      } else {
        window.location.href = (await api(`/music/${name}/login`)).url
        return
      }
      showToast(names[name] + (connected ? ' disconnected' : ' imported'))
      load()
      onChange()
    } catch (error) {
      showToast(error.message || 'That did not work. Please try again')
    }
  }

  return <div className="fields">{services.map((service) => <button key={service.name} className="white" onClick={() => onClick(service)}>{service.connected ? 'Disconnect ' : 'Import from '}{names[service.name]}</button>)}</div>
}
