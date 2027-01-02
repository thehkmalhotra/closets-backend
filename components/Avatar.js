// A colourful picture with the first letter of the name.
// Give it a photo and it shows the photo instead.
const colors = [['#ffd36b','#ff5f9e','#6a35d9'],['#9ff0ff','#4b7dff','#3a1fb8'],['#e6ff7a','#2fc48d','#0b5f8a'],['#ffc9a0','#ff5c6c','#7a1fa8'],['#ffc4ee','#a45cff','#2440c8'],['#fff3a0','#ff9a3d','#c02a6a'],['#c9fff0','#35b8d6','#4a2fd0']]

export default function Avatar({ name, photo, round }) {
  let number = 7
  for (const letter of name) number = number * 3 + letter.charCodeAt(0)
  const [light, middle, dark] = colors[number % 7]

  const picture = photo ? <img className="ph" src={photo} alt={name} /> : (
    <div className={'ph au k' + ((name.charCodeAt(1) || 0) % 3)} style={{ '--x': light, '--y': middle, '--z': dark }} role="img" aria-label={name}>
      <span aria-hidden="true">{name[0].toUpperCase()}</span>
    </div>
  )
  return round ? <div className="rd">{picture}</div> : picture
}
