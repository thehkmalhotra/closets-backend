// Small buttons to pick from.
// value can be a text (pick one) or a list (pick many, up to max).
export default function Chips({ options, value, onChange, max, showToast }) {
  const many = Array.isArray(value)

  function pick(option) {
    if (!many) return onChange(option)
    if (value.includes(option)) return onChange(value.filter((item) => item !== option))
    if (value.length >= max) return showToast('Pick up to ' + max)
    onChange([...value, option])
  }

  return (
    <div className="chips">
      {options.map((option) => (
        <button key={option} type="button" className="chip" aria-pressed={many ? value.includes(option) : value === option} onClick={() => pick(option)}>{option}</button>
      ))}
    </div>
  )
}
