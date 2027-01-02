import { useEffect, useRef, useState } from 'react'
import { api } from '../utils/api'
import { shrinkPhoto } from '../utils/helpers'

// Takes two photos: first the user, then what they see.
export default function Camera({ onDone, showToast }) {
  const video = useRef(null)
  const token = useRef('')
  const [selfie, setSelfie] = useState(null)
  const [ready, setReady] = useState(false)
  const hasCamera = Boolean(navigator.mediaDevices?.getUserMedia)

  useEffect(() => {
    api('/blocks/live/start').then((data) => { token.current = data.captureToken }).catch((error) => showToast(error.message))
  }, [])

  // Start the front camera, and after the selfie the back camera
  useEffect(() => {
    if (!hasCamera) return
    let stream
    let closed = false
    setReady(false)
    navigator.mediaDevices.getUserMedia({ video: { facingMode: selfie ? 'environment' : 'user', width: { ideal: 1280 } } }).then((camera) => {
      stream = camera
      if (closed) return stream.getTracks().forEach((track) => track.stop())
      video.current.srcObject = stream
    }).catch(() => showToast('Allow the camera in your browser settings, then try again'))
    return () => {
      closed = true
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [selfie])

  function add(photo) {
    if (selfie) onDone({ file: selfie, back: photo, captureToken: token.current })
    else setSelfie(photo)
  }

  function take() {
    const canvas = document.createElement('canvas')
    canvas.width = video.current.videoWidth
    canvas.height = video.current.videoHeight
    canvas.getContext('2d').drawImage(video.current, 0, 0)
    canvas.toBlob(add, 'image/jpeg', 0.9)
  }

  // Without https the browser has no camera for us, so we use the phone's own camera app
  async function onFile(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (Date.now() - file.lastModified > 120000) return showToast('Take a new photo with your camera')
    shrinkPhoto(file).then(add).catch((error) => showToast(error.message))
  }

  return (
    <>
      <p className="ask">{selfie ? 'Now show what you see.' : 'First you. Then we turn the camera around.'}</p>
      {hasCamera
        ? <>
          <video ref={video} className={'ph bigphoto' + (selfie ? '' : ' mirror')} autoPlay playsInline muted onLoadedData={() => setReady(true)}></video>
          <button className="white" disabled={!ready} onClick={take}>{selfie ? 'Take the second photo' : 'Take your selfie'}</button>
        </>
        : <label className="up wide">{selfie ? 'Take the second photo' : 'Take your selfie'}<input key={selfie ? 'back' : 'front'} type="file" accept="image/*" capture={selfie ? 'environment' : 'user'} onChange={onFile} /></label>}
    </>
  )
}
