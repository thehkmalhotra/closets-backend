export const percent = value => `${Math.round((value || 0) * 100)}%`

export function timeAgo(date) {
  const minutes = Math.floor((Date.now() - new Date(date)) / 60000)
  if (minutes < 1) return 'Now'
  if (minutes < 60) return `${minutes} min`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h`
  if (minutes < 2880) return 'Yesterday'
  return new Date(date).toLocaleDateString()
}

