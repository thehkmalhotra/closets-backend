// Voice bars. The first "active" bars are pink.
export default function Wave({ active }) {
  const bars = Array.from({ length: 26 }, (_, index) => 20 + ((index * 37) % 80))
  return (
    <div className="wave">
      {bars.map((height, index) => <i key={index} className={index < active ? 'hot' : ''} style={{ height: height + '%' }}></i>)}
    </div>
  )
}
