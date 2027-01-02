// The ON / OFF switch
export default function Switch({ label, note, checked, onChange, className = '' }) {
  return (
    <button type="button" className={'sw ' + className} role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
      <span>{label}{note && <small>{note}</small>}</span>
      <i aria-hidden="true"></i>
    </button>
  )
}
