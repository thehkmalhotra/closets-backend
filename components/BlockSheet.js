import { clothes } from '../data/options'
import Board from './Board'
import Cover from './Cover'
import Sheet from './Sheet'

const titles = { outfit: 'Worn together', music: 'On repeat', movies: 'Watchlist', places: 'Favourite places', gallery: 'Food and travel' }

// Shows everything inside one profile block, like the full playlist
export default function BlockSheet({ id, block, item, onItem, onClose, buttonText, onButton }) {
  // Closes by itself when the block is gone
  if (!block) return null

  return (
    <Sheet title={item || titles[id]} onClose={onClose}>
      {item && <p>From the {id === 'music' ? 'playlist' : id === 'movies' ? 'watchlist' : 'bookshelf'} on this profile.</p>}

      {!item && id === 'outfit' && (
        <>
          {block.photos.length > 0 && <Board photos={block.photos} />}
          <div className="fit">{block.pieces.map((piece) => <div key={piece}><span className={'swt t-' + piece}></span>{clothes.find((item) => item.id === piece).name}</div>)}</div>
        </>
      )}
      {!item && id === 'gallery' && <div className="fit">{block.items.map((photo) => <div key={photo.photo}><img className="ph" src={photo.photo} alt={photo.label} />{photo.label}</div>)}</div>}
      {!item && id === 'places' && <div className="grp" style={{ margin: '12px 0' }}>{block.items.map((place) => <p key={place.entityId} className="opt"><span>{place.title}{place.by && <small>{place.by}</small>}</span></p>)}</div>}
      {!item && id === 'music' && (
        <>
          <div className="pick">{block.items.map((song) => <button key={song.entityId} onClick={() => onItem(song.title)}><Cover type="music" title={song.title} image={song.image} /><span>{song.title}<small>{song.by}</small></span></button>)}</div>
          {block.link && <a className="lnk" href={block.link} target="_blank" rel="noopener noreferrer">Open in {block.link.includes('apple') ? 'Apple Music' : 'Spotify'}</a>}
        </>
      )}
      {!item && id === 'movies' && <div className="shelf">{block.items.map((movie) => <button key={movie.entityId} className="it" onClick={() => onItem(movie.title)}><Cover type="movies" title={movie.title} image={movie.image} />{movie.title}<small>{movie.by}</small></button>)}</div>}

      <button className="go" style={{ marginTop: 12 }} onClick={onButton}>{buttonText}</button>
    </Sheet>
  )
}
