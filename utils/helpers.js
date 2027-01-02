import { blocks } from '../data/options'

export function getAge(user) {
  const today = new Date()
  const birthday = new Date(user.year, user.month - 1, user.day)
  // dates like 31 February jump to the next month, so the day changes
  if (birthday.getDate() !== user.day || birthday > today) return null
  const age = today.getFullYear() - user.year
  const hadBirthday = today >= new Date(today.getFullYear(), user.month - 1, user.day)
  return hadBirthday ? age : age - 1
}

export function getHeight(cm, unit) {
  if (unit === 'CM') return cm + ' cm'
  const inches = Math.round(cm / 2.54)
  return Math.floor(inches / 12) + '′' + (inches % 12) + '″'
}

export function plural(number, word) {
  return number + ' ' + word + (number === 1 ? '' : 's')
}

export function countBlocks(user) {
  return blocks.filter((block) => user.blocks[block.id]).length
}

export function getPercent(user) {
  return Math.round((countBlocks(user) / blocks.length) * 100)
}

// The next mission that is not done and not skipped
export function getNextMission(user) {
  const next = blocks.find((block) => !user.blocks[block.id] && !user.later.includes(block.id))
  return next ? next.id : null
}

export function getTime(date) {
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
}

// The same text always gets the same colour
export function getColor(text) {
  const colors = ['#c23b5c', '#3a6bcc', '#27795a', '#ad560c', '#7b55d6', '#19748a']
  let total = 0
  for (const letter of text) total += letter.charCodeAt(0)
  return colors[total % colors.length]
}

// "https://www.instagram.com/p/1" becomes "instagram.com". Other sites give an empty text.
export function getPostSite(link) {
  const sites = ['instagram.com', 'tiktok.com', 'youtube.com', 'youtu.be', 'x.com', 'twitter.com', 'threads.net', 'threads.com', 'pinterest.com', 'pin.it']
  try {
    const url = new URL(link.trim())
    const site = url.hostname.replace(/^(www|vm|m)\./, '')
    return url.protocol === 'https:' && sites.includes(site) ? site : ''
  } catch {
    return ''
  }
}

export function isMusicLink(link) {
  return /^https:\/\/(open\.spotify\.com|music\.apple\.com)\//.test(link)
}

// Makes a photo smaller, so it uploads fast
export function shrinkPhoto(file) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const scale = Math.min(1, 1400 / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = image.width * scale
      canvas.height = image.height * scale
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(image.src)
      canvas.toBlob(resolve, 'image/jpeg', 0.88)
    }
    image.onerror = () => reject(new Error('That photo didn’t open. Try a JPG or PNG.'))
    image.src = URL.createObjectURL(file)
  })
}

// "Taken today" or "Taken 3 days ago"
export function getTaken(date) {
  const days = Math.floor((Date.now() - new Date(date)) / 86400000)
  return days < 1 ? 'Taken today' : 'Taken ' + plural(days, 'day') + ' ago'
}
