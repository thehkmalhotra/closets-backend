// The age and distance sliders, used in sign-up and in filters
export default function AgeAndDistance({ user, setUser }) {
  function changeMin(e) {
    setUser({ ...user, minAge: Math.min(Number(e.target.value), user.maxAge) })
  }
  function changeMax(e) {
    setUser({ ...user, maxAge: Math.max(Number(e.target.value), user.minAge) })
  }

  return (
    <>
      <label className="l">Age<span>{user.minAge} to {user.maxAge}</span></label>
      <div className="dual" style={{ '--l': (user.minAge - 18) / 42, '--h': (user.maxAge - 18) / 42 }}>
        <i></i>
        <input type="range" min="18" max="60" value={user.minAge} onChange={changeMin} style={{ zIndex: user.minAge > 45 ? 2 : 1 }} aria-label="Youngest age" />
        <input type="range" min="18" max="60" value={user.maxAge} onChange={changeMax} aria-label="Oldest age" />
      </div>

      <label className="l">Distance<span>{user.distance} km</span></label>
      <input type="range" min="1" max="100" value={user.distance} onChange={(e) => setUser({ ...user, distance: Number(e.target.value) })} style={{ '--p': ((user.distance - 1) / 99) * 100 + '%' }} aria-label="Distance" />
    </>
  )
}
