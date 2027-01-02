import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import Wave from './Wave'

const maxSeconds = 30

export default function Recorder({ audio, onDone, onRecording, showToast }) {
  const recorder = useRef(null)
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    if (!recording) return
    const timer = setInterval(() => setSeconds((old) => old + 1), 1000)
    return () => clearInterval(timer)
  }, [recording])

  useEffect(() => {
    if (seconds >= maxSeconds) recorder.current?.stop()
  }, [seconds])

  // Turn the microphone off when the mission closes
  useEffect(() => () => recorder.current?.stream.getTracks().forEach((track) => track.stop()), [])

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) return showToast('Recording needs https. You can write your answer')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const parts = []
      recorder.current = new MediaRecorder(stream)
      recorder.current.ondataavailable = (e) => parts.push(e.data)
      recorder.current.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        setRecording(false)
        onRecording(false)
        onDone(new Blob(parts, { type: recorder.current.mimeType }))
      }
      recorder.current.start()
      setSeconds(0)
      setRecording(true)
      onRecording(true)
    } catch {
      showToast('Allow the microphone in your browser settings, then try again')
    }
  }

  return (
    <>
      <div className={'rec' + (recording ? ' on' : '')}>
        <button type="button" onClick={() => (recording ? recorder.current.stop() : start())} aria-label={recording ? 'Stop recording' : 'Record your answer'}><Icon name={recording ? 'close' : 'prompt'} /></button>
        <Wave active={recording ? Math.ceil((seconds / maxSeconds) * 26) : audio ? 26 : 0} />
      </div>
      <p className="note">{recording ? `Listening… ${maxSeconds - seconds} seconds left. Tap to stop.` : audio ? 'Recorded. Tap the microphone to try again.' : 'Tap the microphone and speak for up to 30 seconds.'}</p>
      {audio && !recording && <audio controls src={audio}></audio>}
    </>
  )
}
