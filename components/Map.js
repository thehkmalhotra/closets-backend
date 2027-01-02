// A simple drawn map. pins = [{ x, y, grey }]
export default function Map({ pins }) {
  return (
    <svg viewBox="0 0 320 150" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Map">
      <path fill="#ececf0" d="M0 0h320v150H0z" />
      <path d="M-10 116Q70 70 140 104T330 40" fill="none" stroke="#6fa8e8" strokeOpacity=".5" strokeWidth="18" />
      <path d="M40-10l62 170M190-10l-24 170M-10 34l340 32M250-10l28 170M-10 90l340 40" fill="none" stroke="#17171b" strokeOpacity=".16" strokeWidth="1.5" />
      {pins.map((pin) => (
        <g key={pin.x} transform={`translate(${pin.x} ${pin.y})`}>
          <path d="M0 0c-10-12-15-19-15-27a15 15 0 0 1 30 0c0 8-5 15-15 27z" fill={pin.grey ? '#8d8d97' : '#e63a88'} />
          <circle cy="-27" r="5.5" fill="#fff" />
        </g>
      ))}
    </svg>
  )
}
