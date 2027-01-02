import { useEffect, useState } from 'react'
import AdminNav from '../../components/AdminNav'
import AdminBlock from '../../components/AdminBlock'
import { api } from '../../utils/api'

const types = ['', 'outfit', 'live', 'gallery', 'prompts', 'poke', 'social', 'music', 'movies', 'books', 'places']

export default function Content({ toast }) {
  const [type, setType] = useState('')
  const [blocks, setBlocks] = useState([])

  const load = () => api(`/admin/content?type=${type}`).then(setBlocks).catch(error => toast(error.message))

  useEffect(() => { load() }, [type])

  return (
    <>
      <AdminNav />
      <h1>Content</h1>
      <div className="form"><select aria-label="Section" value={type} onChange={e => setType(e.target.value)}>{types.map(name => <option key={name} value={name}>{name || 'all sections'}</option>)}</select><small>Newest 60 sections</small></div>
      <div className="columns">{blocks.map(block => <AdminBlock key={block._id} block={block} onChange={load} toast={toast} />)}</div>
      {!blocks.length && <p>Nothing here yet.</p>}
    </>
  )
}
