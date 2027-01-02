import { getColor } from '../utils/helpers'

// A record for music, or a poster / book cover for movies and books
export default function Cover({ type, title, image, small }) {
  const color = getColor(title)
  const picture = image && { background: `url("${image}") center / cover` }
  if (type === 'music') return <span className="disc" style={{ '--k': color, ...picture }}></span>

  let background = color
  if (type === 'movies') background = `radial-gradient(circle at 70% 26%, #fff9 0 15%, #fff0 16%), linear-gradient(160deg, ${color}, #16161a)`
  return <span className={'jk' + (type === 'books' ? ' bk1' : '') + (small ? ' mini' : '')} role="img" aria-label={title} style={picture || { background }}>{small || image ? '' : title}</span>
}
