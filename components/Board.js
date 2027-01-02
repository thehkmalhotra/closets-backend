import { useRef } from 'react'

// The outfit collage. With onMove the pieces can be dragged.
export default function Board({ photos, selected, onSelect, onMove, onDrop }) {
  const board = useRef(null)
  const drag = useRef(null)

  function start(e, photo) {
    if (!onMove) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: photo._id, startX: e.clientX, startY: e.clientY, x: photo.x, y: photo.y }
    onSelect(photo._id)
  }

  function move(e) {
    if (!drag.current) return
    const box = board.current.getBoundingClientRect()
    const { id, startX, startY, x, y } = drag.current
    const limit = (value) => Math.max(0, Math.min(100, value))
    onMove(id, { x: limit(x + ((e.clientX - startX) / box.width) * 100), y: limit(y + ((e.clientY - startY) / box.height) * 100) })
  }

  function end() {
    if (!drag.current) return
    drag.current = null
    onDrop()
  }

  return (
    <div className={'board' + (onMove ? ' edit' : '')} ref={board}>
      {photos.map((photo) => (
        <img
          key={photo._id} src={photo.image} alt="Outfit piece" draggable={false} className={selected === photo._id ? 'on' : ''}
          style={{ left: photo.x + '%', top: photo.y + '%', width: photo.size + '%', transform: `translate(-50%, -50%) rotate(${photo.turn}deg)` }}
          onPointerDown={(e) => start(e, photo)} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
        />
      ))}
    </div>
  )
}
