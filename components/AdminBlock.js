import Link from 'next/link'
import { api } from '../utils/api'

export default function AdminBlock({ block, onChange, toast }) {
  async function run(path, method, body) {
    try {
      toast((await api(`/admin/content/${block._id}${path}`, method, body)).message)
      onChange()
    } catch (error) {
      toast(error.message)
    }
  }

  const removed = block.status === 'removed'
  return (
    <div className="box">
      <h2>{block.names && <><Link href={`/admin/users/${block.userId}`}>{block.names.userId}</Link> · </>}{block.type}{removed && ' (hidden by admin)'}</h2>
      {block.items.map(item => (
        <div key={item._id} className="item">
          {[item.image || item.entities[0]?.image, item.backImage].filter(Boolean).map(src => <img key={src} src={src} alt="" />)}
          <span>{item.entities[0]?.title || item.text || item.transcript || item.url || 'Photo'}<small>{[item.prompt, item.source, item.tags?.join(', ')].filter(Boolean).join(' · ')}</small>{item.audio && <audio controls src={item.audio} />}</span>
          <button className="danger" onClick={() => confirm('Delete this for good?') && run(`/${item._id}`, 'DELETE')}>Delete</button>
        </div>
      ))}
      <button onClick={() => run('', 'PUT', { status: removed ? 'active' : 'removed' })}>{removed ? 'Show again' : 'Hide section'}</button>
    </div>
  )
}
