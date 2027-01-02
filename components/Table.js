export default function Table({ head, rows, empty = 'Nothing here yet.' }) {
  if (!rows.length) return <p>{empty}</p>
  return (
    <div className="table">
      <table>
        <thead><tr>{head.map(name => <th key={name}>{name}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}
