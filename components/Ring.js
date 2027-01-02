// The pink progress circle
export default function Ring({ percent, children }) {
  return <div className="rd ring" style={{ '--p': percent + '%' }}>{children}</div>
}
