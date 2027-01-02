import { api } from '../utils/api'
import Sheet from './Sheet'

export default function ReportSheet({ id, name, refresh, showToast, onClose, onDone }) {
  const reasons = ['Fake profile', 'Rude or threatening', 'Might be under 18', 'Something else']

  async function hide(reason) {
    try {
      if (reason) await api('/safety/report', 'POST', { userId: id, reason })
      else await api('/safety/block', 'POST', { userId: id })
      await refresh()
      showToast(name + (reason ? ' reported and hidden' : ' hidden'))
      onDone()
    } catch (error) {
      showToast(error.message)
    }
  }

  return (
    <Sheet title="Hide or report" onClose={onClose}>
      <p>{name} won’t be told. Reporting also hides {name} from you.</p>
      <div className="grp" style={{ margin: '12px 0' }}>
        {reasons.map((reason) => <button key={reason} className="opt" onClick={() => hide(reason)}><span>{reason}</span><small>›</small></button>)}
      </div>
      <button className="white" onClick={() => hide()}>Just hide {name}</button>
      <p className="note">In immediate danger? Contact local emergency services.</p>
    </Sheet>
  )
}
