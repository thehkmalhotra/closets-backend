import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import AgeAndDistance from '../components/AgeAndDistance'
import Avatar from '../components/Avatar'
import Chips from '../components/Chips'
import Icon from '../components/Icon'
import Map from '../components/Map'
import Ring from '../components/Ring'
import Switch from '../components/Switch'
import { dealbreakers, months } from '../data/options'
import { api, getNextPage } from '../utils/api'
import { getAge, getHeight } from '../utils/helpers'
import { saveStep } from '../utils/user'

const chapters = ['Account', 'About you', 'Preferences', 'Profile']

const steps = [
{chapter:0,icon:'mail',title:'How can I reach you?',button:'Send code'},
{chapter:0,icon:'code',title:'Type the verification code'},
{chapter:0,icon:'lock',title:'Keep your account safe',text:'Choose a password for the next time you sign in.'},
{chapter:0,icon:'cake',title:'When’s your birthday?'},
{chapter:1,icon:'person',title:'Hey, what’s your name?'},
{chapter:1,icon:'text',title:'Which gender best describes you?'},
{chapter:1,icon:'ruler',title:'What’s your height?'},
{chapter:1,icon:'star',title:'A little more about you',text:'Both are optional and hidden until you say otherwise.',skip:true},
{chapter:1,icon:'compass',title:'What are you hoping to find?'},
{chapter:1,icon:'pin',title:'Where do you want to meet people?'},
{chapter:1,icon:'eye',title:'What should people see?',text:'You can change any of this later.'},
{chapter:2,icon:'people',title:'Who would you like to meet?',text:'Pick as many as you like. None means everyone.'},
{chapter:2,icon:'shield',title:'What matters most?'},
{chapter:2,icon:'bell',title:'Don’t miss when someone wants to connect',text:'Get a nudge for pokes, matches and messages.',button:'Turn on notifications',skip:true}]

const goals = [['Life partner','Ready for the real thing'],['Long-term','Something that lasts'],['Long-term, open to short','See where it goes'],['Short-term, open to long','Easy to begin with'],['New friends','People first'],['Figuring it out','That’s fine too']]
const sexualities = ['Straight','Gay','Lesbian','Bisexual','Pansexual','Asexual','Queer','Questioning']
const ethnicities = ['Black','East Asian','Hispanic or Latino','Indigenous','Middle Eastern','South Asian','Southeast Asian','White','Another']

export default function Signup({ user, setUser, refresh, showToast }) {
  const router = useRouter()
  const number = Number(router.query.step || 1)
  const editing = router.query.edit === 'yes'
  const step = steps[number - 1]

  // After Google or Apple, or a refresh, one of these is already checked
  const known = user.status
  const [email, setEmail] = useState('')
  const [country, setCountry] = useState('+49')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [seconds, setSeconds] = useState(30)
  const [checking, setChecking] = useState('phone') // which code we ask for: 'phone' or 'email'
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [place, setPlace] = useState(null) // what we send to the backend for the location
  const [places, setPlaces] = useState([])
  const contact = checking === 'phone' ? country + phone : email.trim()

  const savedArea = useRef(user.area)

  function change(field, value) {
    setUser({ ...user, [field]: value })
  }

  // People who are signed in do not need the first steps, and others can not skip them
  useEffect(() => {
    if (!router.isReady) return
    const signedIn = known.loggedIn && !known.missing
    if (signedIn && number < 3) router.replace(getNextPage(known))
    if (!signedIn && (number > 2 || (number === 2 && phone === '' && email === ''))) router.replace('/signup?step=1')
  }, [router.isReady, number])

  // Count down until the user can ask for a new code
  useEffect(() => {
    if (number !== 2 || seconds === 0) return
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [number, seconds])

  // A full code is checked by itself
  useEffect(() => {
    if (number === 2 && code.length === 6) checkCode()
  }, [code])

  // Suggest places while the user types
  useEffect(() => {
    if (number !== 10 || place || user.area.trim().length < 2) return setPlaces([])
    const timer = setTimeout(() => {
      api('/profile/addresses?q=' + encodeURIComponent(user.area)).then(setPlaces).catch((error) => showToast(error.message))
    }, 400)
    return () => clearTimeout(timer)
  }, [number, user.area, place])

  // The first code signs the user in, the second one adds the other contact
  function sendCode(type) {
    const value = type === 'phone' ? country + phone : email.trim()
    setChecking(type)
    setCode('')
    setError('')
    setSeconds(30)
    return api(known.loggedIn || type === 'email' ? '/auth/contact' : '/auth/code', 'POST', { contact: value })
  }

  async function checkCode() {
    setBusy(true)
    try {
      const status = await api(known.loggedIn || checking === 'email' ? '/auth/contact/verify' : '/auth/verify', 'POST', { contact, code })
      if (status.missing === 'email' && checking === 'phone') {
        setUser((user) => ({ ...user, status: status }))
        showToast('Phone checked. Now your email')
        await sendCode('email')
      } else {
        await refresh()
        showToast('Verified')
        router.push(status.onboarded ? getNextPage(status) : '/signup?step=3')
      }
    } catch (error) {
      setCode('')
      setError(error.message)
    }
    setBusy(false)
  }

  function useMyLocation() {
    if (!navigator.geolocation) return showToast('Type your neighbourhood instead')
    showToast('Finding you…')
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const { profile } = await api('/profile', 'PUT', { lat: coords.latitude, lng: coords.longitude })
          change('area', profile.city)
          setPlace({ lat: coords.latitude, lng: coords.longitude, city: profile.city })
        } catch (error) {
          showToast(error.message)
        }
      },
      () => showToast('We could not find you. Type your neighbourhood instead')
    )
  }

  async function turnOnNotifications() {
    if ('Notification' in window) await Notification.requestPermission()
    await api('/profile/notifications', 'PUT', { likes: true, matches: true, messages: true, unlocks: true })
  }

  function isReady() {
    if (busy) return false
    if (number === 1) return (known.email || /^\S+@\S+\.\S{2,}$/.test(email)) && (known.phone || phone.length >= 6)
    if (number === 2) return code.length === 6
    if (number === 3) return password.length >= 8 && /\d/.test(password)
    if (number === 4) return getAge(user) >= 18
    if (number === 5) return user.name.trim() !== ''
    if (number === 6) return user.gender !== ''
    if (number === 9) return user.lookingFor !== ''
    if (number === 10) return place !== null || (user.area !== '' && user.area === savedArea.current)
    if (number === 13) return user.relationship !== ''
    return true
  }

  async function next() {
    if (number === 2) return checkCode()
    setBusy(true)
    try {
      if (number === 1) await sendCode(known.phone ? 'email' : 'phone')
      if (number === 3) await api('/account/password', 'PUT', { password })
      if (number === 14) await turnOnNotifications()
      await saveStep(number, user, place)
      if (number > 3) await refresh()
      if (editing) {
        showToast('Saved')
        router.push(number === 3 ? '/settings' : '/edit')
      } else {
        router.push(number === steps.length ? '/missions' : '/signup?step=' + (number + 1))
      }
    } catch (error) {
      showToast(error.message)
    }
    setBusy(false)
  }

  function skip() {
    router.push(number === steps.length ? '/missions' : '/signup?step=' + (number + 1))
  }

  function typeCode(key) {
    if (key === '⌫') setCode(code.slice(0, -1))
    else setCode((code + key).slice(0, 6))
  }

  function onSubmit(e) {
    e.preventDefault()
    if (isReady()) next()
  }

  // How full each of the 4 bars at the top is
  function getProgress(chapter) {
    if (chapter < step.chapter) return 100
    if (chapter > step.chapter) return 0
    const inChapter = steps.filter((item) => item.chapter === chapter)
    return ((inChapter.indexOf(step) + 1) / inChapter.length) * 100
  }

  // A list where you can pick one option
  function optionList(field, options) {
    return (
      <div className="grp">
        {options.map(([name, note]) => <button key={name} type="button" className="opt" aria-pressed={user[field] === name} onClick={() => change(field, name)}><span>{name}{note && <small>{note}</small>}</span><i></i></button>)}
      </div>
    )
  }

  function showSwitch(field, label, note, className) {
    return <Switch key={field} label={label} note={note} className={className} checked={user.show[field]} onChange={(value) => change('show', { ...user.show, [field]: value })} />
  }

  const age = getAge(user)
  const goodAge = age >= 18 && age <= 100

  return (
    <>
      <div className="bar">
        <Link href={editing ? (number === 3 ? '/settings' : '/edit') : number === 1 || number === 4 ? '/' : '/signup?step=' + (number - 1)} className="bk" aria-label="Back"><span><Icon name="back" /></span></Link>
        <strong>
          {editing ? 'Edit profile' : chapters[step.chapter]}
          {!editing && <span className="ch">{chapters.map((name, index) => <i key={name} style={{ '--p': getProgress(index) + '%' }}></i>)}</span>}
        </strong>
        {step.skip && !editing && <button className="rt" onClick={skip}><span>Skip</span></button>}
      </div>

      <div className="onb">
        {/* The key makes React build a new card for every step, so the slide-in animation plays again */}
        <form key={number} className="ref mis" onSubmit={onSubmit}>
          <h2>{step.title}</h2>
          <p className="hd">//{editing ? 'edit' : `step ${number} of ${steps.length}`}</p>
          <Ring percent={editing ? 100 : (number / steps.length) * 100}><Icon name={step.icon} /></Ring>

          <div className="q">
            {step.text && <p className="sub">{step.text}</p>}

            {number === 1 && (
              <>
                {!known.email && <label className="fld" htmlFor="email">Email</label>}
                {!known.email && <input className="in" id="email" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />}
                {!known.phone && <label className="fld" htmlFor="phone-number">Phone</label>}
                {!known.phone && <div className="row">
                  <select className="in" style={{ width: 104 }} aria-label="Country code" value={country} onChange={(e) => setCountry(e.target.value)}>{['+49', '+91', '+971', '+44', '+1'].map((item) => <option key={item}>{item}</option>)}</select>
                  <input className="in" id="phone-number" inputMode="numeric" maxLength="12" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
                </div>}
                <p className="note">We use these to sign you in and keep fake accounts out. Neither shows on your profile.</p>
              </>
            )}

            {number === 2 && (
              <>
                <p className="sub">We sent a code to {contact}.{known.demo && <> The test code is <b>000000</b>.</>}</p>
                <p className="tm">00:{String(seconds).padStart(2, '0')}</p>
                <div className="bxs">
                  <input inputMode="none" autoComplete="one-time-code" aria-label="6 digit code" maxLength="6" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                  {[0, 1, 2, 3, 4, 5].map((index) => <span key={index} className={index === Math.min(code.length, 5) ? 'nx' : ''}>{code[index]}</span>)}
                </div>
                <p className="err" aria-live="polite">{error}</p>
                <button type="button" className="link" disabled={seconds > 0} onClick={() => sendCode(checking).then(() => showToast('Code sent')).catch((error) => showToast(error.message))}>Send again</button>
                <div className="keys">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((key) => key === '' ? <span key="empty"></span> : <button key={key} type="button" className="white" onClick={() => typeCode(key)}>{key}</button>)}
                </div>
              </>
            )}

            {number === 3 && (
              <>
                <div className="password">
                  <input className="in" type={showPassword ? 'text' : 'password'} placeholder="Password" aria-label="Password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button>
                </div>
                <ul className="rules">
                  <li className={password.length >= 8 ? 'y' : ''}>At least 8 characters</li>
                  <li className={/\d/.test(password) ? 'y' : ''}>At least one number</li>
                </ul>
              </>
            )}

            {number === 4 && (
              <>
                <div className="wheel"><div>
                  <Wheel label="Day" options={range(1, 31)} value={user.day} onChange={(value) => change('day', value)} />
                  <Wheel label="Month" options={range(1, 12)} value={user.month} onChange={(value) => change('month', value)} />
                  <Wheel label="Year" options={range(new Date().getFullYear() - 100, new Date().getFullYear() - 10)} value={user.year} onChange={(value) => change('year', value)} />
                </div></div>
                <p className={'err' + (goodAge ? ' ok' : '')} aria-live="polite">
                  {age === null || age > 100 ? 'That date doesn’t look right.' : age < 18 ? 'MIA is for adults aged 18 and over' : `We’ll only show your age (${age}) on your profile.`}
                </p>
              </>
            )}

            {number === 5 && (
              <>
                <label className="fld" htmlFor="name">First name</label>
                <input className="in" id="name" maxLength="20" placeholder="First name" value={user.name} onChange={(e) => change('name', e.target.value)} />
                <label className="fld" htmlFor="last">Last name</label>
                <input className="in" id="last" maxLength="30" placeholder="Last name (optional)" value={user.lastName} onChange={(e) => change('lastName', e.target.value)} />
                <p className="note">Last name is optional, and only shared with matches.</p>
              </>
            )}

            {number === 6 && (
              <>
                {optionList('gender', [['Man'], ['Woman'], ['Nonbinary']])}
                <h3 className="h3">Pronouns? Pick up to 4.</h3>
                <Chips options={['she', 'her', 'he', 'him', 'they', 'them']} value={user.pronouns} max={4} showToast={showToast} onChange={(value) => change('pronouns', value)} />
                <div style={{ height: 18 }}></div>
                {showSwitch('gender', 'Visible on profile', '', 'solo')}
              </>
            )}

            {number === 7 && (
              <>
                <p className="big">{getHeight(user.height, user.unit)}</p>
                <input type="range" min="140" max="210" aria-label="Height" value={user.height} style={{ '--p': (user.height - 140) / 0.7 + '%' }} onChange={(e) => change('height', Number(e.target.value))} />
                <div className="seg">{['FT', 'CM'].map((unit) => <button key={unit} type="button" aria-pressed={user.unit === unit} onClick={() => change('unit', unit)}>{unit}</button>)}</div>
              </>
            )}

            {number === 8 && (
              <>
                <h3 className="h3">Sexuality</h3>
                <Chips options={sexualities} value={user.sexuality} onChange={(value) => change('sexuality', value === user.sexuality ? '' : value)} />
                <h3 className="h3">Ethnicity</h3>
                <Chips options={ethnicities} value={user.ethnicity} max={9} showToast={showToast} onChange={(value) => change('ethnicity', value)} />
                <div className="solo switches">{showSwitch('sexuality', 'Show sexuality')}{showSwitch('ethnicity', 'Show ethnicity')}</div>
              </>
            )}

            {number === 9 && optionList('lookingFor', goals)}

            {number === 10 && (
              <>
                <div className="map"><Map pins={[{ x: 160, y: 96 }]} /></div>
                <input className="in" maxLength="60" placeholder="Address, neighbourhood, or ZIP" aria-label="Neighbourhood" value={user.area} onChange={(e) => { setPlace(null); change('area', e.target.value) }} />
                {places.length > 0 && <div className="grp" style={{ marginTop: 8 }}>{places.map((item) => <button key={item.label} type="button" className="opt" onClick={() => { setPlace({ address: item.label }); change('area', item.label) }}><span>{item.label}</span><small>›</small></button>)}</div>}
                <button type="button" className="white" style={{ marginTop: 12 }} onClick={useMyLocation}>Use my location</button>
                <p className="note">Pick one from the list. Only the neighbourhood will appear on your profile.</p>
              </>
            )}

            {number === 11 && (
              <div className="solo switches">
                {showSwitch('gender', 'Gender', user.gender || 'Not added')}
                {showSwitch('pronouns', 'Pronouns', user.pronouns.join('/') || 'Not added')}
                {showSwitch('height', 'Height', getHeight(user.height, user.unit))}
                {showSwitch('ethnicity', 'Ethnicity', user.ethnicity.join(', ') || 'Not added')}
                {showSwitch('sexuality', 'Sexuality', user.sexuality || 'Not added')}
                {showSwitch('lookingFor', 'What you’re looking for', user.lookingFor || 'Not added')}
                {showSwitch('area', 'Neighbourhood', user.area || 'Not added')}
              </div>
            )}

            {number === 12 && (
              <>
                <Chips options={['Women', 'Men', 'Nonbinary']} value={user.meet} max={3} showToast={showToast} onChange={(value) => change('meet', value)} />
                <AgeAndDistance user={user} setUser={setUser} />
              </>
            )}

            {number === 13 && (
              <>
                <h3 className="h3">The relationship you want</h3>
                {optionList('relationship', [['Monogamous'], ['Open'], ['Not sure yet']])}
                <h3 className="h3">Dealbreakers. Pick up to 3.</h3>
                <Chips options={dealbreakers} value={user.dealbreakers} max={3} showToast={showToast} onChange={(value) => change('dealbreakers', value)} />
                <p className="note">Only you see these. We use them to choose who you meet.</p>
              </>
            )}

            {number === 14 && (
              <>
                <div className="grp">
                  {[['Mia', 'Mia poked you', '“Trade a song?”'], ['Leo', 'You and Leo matched', 'Say hello'], ['Zoe', 'Zoe', 'Only if there is food involved.']].map(([name, title, text]) => <div key={name} className="mt"><Avatar name={name} round /><span><strong>{title}</strong><small>{text}</small></span><em>now</em></div>)}
                </div>
                <p className="note">Examples of what you’d get.</p>
              </>
            )}
          </div>

          <button className="go pill" disabled={!isReady()}><span>{editing ? 'Save' : step.button || 'Continue'}</span></button>
        </form>
      </div>
    </>
  )
}

function range(from, to) {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index)
}

// One column of the birthday wheel. Every row is 44px high.
function Wheel({ label, options, value, onChange }) {
  const box = useRef(null)

  // Start on the saved value
  useEffect(() => {
    box.current.scrollTop = options.indexOf(value) * 44
  }, [])

  function onScroll() {
    const picked = options[Math.round(box.current.scrollTop / 44)]
    if (picked && picked !== value) onChange(picked)
  }

  function goTo(index) {
    box.current.scrollTo({ top: index * 44, behavior: 'smooth' })
  }

  function onKeyDown(e) {
    const index = options.indexOf(value)
    if (e.key === 'ArrowDown') goTo(index + 1)
    if (e.key === 'ArrowUp') goTo(index - 1)
    if (e.key.startsWith('Arrow')) e.preventDefault()
  }

  return (
    <div className="pk" ref={box} onScroll={onScroll} onKeyDown={onKeyDown} tabIndex="0" role="spinbutton" aria-label={label} aria-valuenow={value}>
      {options.map((option, index) => <p key={option} onClick={() => goTo(index)}>{label === 'Month' ? months[option - 1] : option}</p>)}
    </div>
  )
}
