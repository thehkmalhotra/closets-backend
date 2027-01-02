import Link from 'next/link'
import Icon from './Icon'

// The bar at the top of every app page
export default function TopBar({ title, back, left, right, children }) {
  return (
    <div className="bar fx">
      {back && <Link href={back} className="bk" aria-label="Back"><span><Icon name="back" /></span></Link>}
      {left}
      {title && <h2>{title}</h2>}
      {children}
      <span className="sp"></span>
      {right}
      <b className="wmk">MIA</b>
    </div>
  )
}
