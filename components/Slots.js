import { blocks } from '../data/options'
import Cover from './Cover'
import Icon from './Icon'

// The grid of 11 profile blocks. Tap one to open its mission.
export default function Slots({ user, newBlock, onOpen }) {
  function getPicture(id) {
    const block = user.blocks[id]
    if (!block) return <Icon name={id} className="ic" />
    if (id === 'music' || id === 'movies' || id === 'books') return <Cover type={id} title={block.items[0].title} image={block.items[0].image} small />
    if (id === 'outfit' && block.photos.length === 0) return <span className="mini piece"><span className={'swt t-' + block.pieces[0]}></span></span>
    return <Icon name={id} className="ic" />
  }

  function getPhoto(id) {
    const block = user.blocks[id]
    if (!block) return null
    if (id === 'gallery') return block.items[0].photo
    if (id === 'outfit') return block.photos[0]?.image
    return block.photo
  }

  return (
    <div className="slots">
      {blocks.map((block) => {
        const photo = getPhoto(block.id)
        let className = 'slot'
        if (user.blocks[block.id]) className += ' full'
        if (photo) className += ' im'
        if (newBlock === block.id) className += ' new'
        return (
          <button key={block.id} className={className} onClick={() => onOpen(block.id)}>
            {photo ? <img className="ph" src={photo} alt="" /> : getPicture(block.id)}
            <b>{block.name}</b>
          </button>
        )
      })}
    </div>
  )
}
