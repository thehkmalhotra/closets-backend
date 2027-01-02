import { styleTags } from '../data/options'
import { api } from './api'

export function getItem(entity) {
  return { entityId: entity._id, title: entity.title, by: [entity.creator || entity.address, entity.year].filter(Boolean).join(', ') || entity.genres?.[0] || '', image: entity.image }
}

function getOutfit(items) {
  return {
    pieces: items.filter((item) => item.piece).map((item) => item.piece),
    photos: items.filter((item) => item.image),
    tags: styleTags.filter((tag) => items.some((item) => item.tags?.includes(tag.toLowerCase()))),
    items,
  }
}

function getBlock(type, items) {
  const [first] = items
  if (type === 'live') {
    const { image, backImage, capturedAt, _id } = items[items.length - 1]
    return { photo: backImage || image, selfie: image, capturedAt, itemId: _id }
  }
  if (type === 'outfit') return getOutfit(items)
  if (type === 'prompts') return { question: first.prompt, text: first.text || first.transcript || '', audio: first.audio || '', itemId: first._id }
  if (type === 'gallery') return { items: items.map((item) => ({ id: item._id, photo: item.image, label: item.tags?.[0] === 'food' ? 'Food' : 'Travel' })) }
  if (type === 'social') return { link: first.url, caption: first.text || first.preview?.title || '', image: first.preview?.image, itemId: first._id }
  if (type === 'poke') return { text: first.text, itemId: first._id }

  // music, movies, books and places
  const list = items.filter((item) => item.entities[0]).map((item) => ({ ...getItem(item.entities[0]), id: item._id, kind: item.entities[0].kind, url: item.entities[0].url }))
  if (type !== 'music') return { items: list }
  const playlist = list.find((item) => item.kind === 'playlist' && item.url)
  const songs = list.filter((item) => item !== playlist)
  return { items: songs.length > 0 ? songs : list, link: playlist?.url || '', linkId: playlist?.id }
}

// The pages call the "prompts" block "prompt"
const names = { prompts: 'prompt' }
const types = { prompt: 'prompts' }

export function getBlocks(list, profile) {
  const blocks = {}
  for (const { _id, type, items, visible, anonymous } of list) {
    if (items.length > 0) blocks[names[type] || type] = { ...getBlock(type, items), blockId: _id, visible, anonymous }
  }
  const { job, school, languages, drinking, smoking, children } = profile
  const info = { work: job || '', school: school || '', languages: languages || '', drinking: drinking || '', smoking: smoking || '', children: children || '' }
  if (Object.values(info).some(Boolean)) blocks.info = info
  return blocks
}

// Turns a profile from the backend into the "person" that ProfileFeed shows
export function getPerson(profile) {
  return {
    id: profile.userId, name: profile.firstName, age: profile.age, photo: profile.photo, km: profile.distance, area: profile.city,
    gender: profile.gender, pronouns: profile.pronouns?.join('/'), sexuality: profile.sexuality, height: profile.height, ethnicity: profile.ethnicity?.join(', '), lookingFor: profile.intent,
    blocks: getBlocks(profile.blocks, profile),
  }
}

function getForm(data) {
  const form = new FormData()
  for (const name in data) if (data[name]) form.append(name, data[name])
  return form
}

function addItem(id, body) {
  return api(`/blocks/${types[id] || id}/items`, 'POST', body.file ? getForm(body) : body)
}

function removeItem(id, itemId) {
  return api(`/blocks/${types[id] || id}/items/${itemId}`, 'DELETE')
}

export async function addOutfitPhoto(file) {
  return getOutfit((await addItem('outfit', { file })).block.items)
}

export async function removeOutfitPhoto(itemId) {
  return getOutfit((await removeItem('outfit', itemId)).block.items)
}

export function removeBlock(id) {
  if (id === 'info') return api('/profile', 'PUT', { job: '', school: '', languages: '', drinking: '', smoking: '', children: '' })
  return api(`/blocks/${types[id] || id}`, 'DELETE')
}

export function showBlock(id, changes) {
  return api(`/blocks/${types[id] || id}`, 'PUT', changes)
}

// Saves a mission. "old" is what is on the profile now. New things are added before old ones are removed.
export async function saveBlock(id, old, answer) {
  if (id === 'info') return api('/profile', 'PUT', { ...answer, job: answer.work })
  if (id === 'poke') return addItem(id, { text: answer.text })

  if (id === 'live') {
    if (!answer.file) return
    await addItem(id, { file: answer.file, back: answer.back, captureToken: answer.captureToken })
    if (old) await removeItem(id, old.itemId)
    return
  }

  if (id === 'prompt') {
    const body = { prompt: answer.question, text: answer.text }
    if (old && !answer.file && answer.audio === old.audio) return api(`/blocks/prompts/items/${old.itemId}`, 'PUT', body)
    await addItem(id, { ...body, file: answer.file })
    if (old) await removeItem(id, old.itemId)
    return
  }

  if (id === 'social') {
    if (old && old.link === answer.link) return api(`/blocks/social/items/${old.itemId}`, 'PUT', { text: answer.caption })
    await addItem(id, { url: answer.link.trim(), text: answer.caption })
    if (old) await removeItem(id, old.itemId)
    return
  }

  if (id === 'outfit') {
    const saved = answer.items.filter((item) => item.piece)
    for (const piece of answer.pieces) if (!saved.some((item) => item.piece === piece)) await addItem(id, { piece })
    for (const item of saved) if (!answer.pieces.includes(item.piece)) await removeItem(id, item._id)
    const { blocks } = await api('/profile')
    const [first] = blocks.find((block) => block.type === 'outfit').items
    await api(`/blocks/outfit/items/${first._id}`, 'PUT', { tags: answer.tags })
    return
  }

  // gallery, music, movies, books and places
  for (const item of answer.items) {
    if (id === 'gallery' && item.file) await addItem(id, { file: item.file, tags: item.label })
    else if (!item.id && !old?.items.some((other) => other.entityId === item.entityId)) await addItem(id, { entityId: item.entityId })
  }
  if (id === 'music' && answer.link !== (old?.link || '')) {
    if (answer.link) await addItem(id, { link: answer.link })
    if (old?.linkId) await removeItem(id, old.linkId)
  }
  for (const item of old?.items || []) {
    const kept = answer.items.some((other) => other.id === item.id || (item.entityId && other.entityId === item.entityId))
    if (!kept && item.id !== old.linkId) await removeItem(id, item.id)
  }
}
