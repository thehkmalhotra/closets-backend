const sharp = require('sharp')

const styleTags = ['streetwear', 'minimal', 'vintage', 'luxury', 'casual', 'alternative', 'sporty', 'formal']
const galleryTags = ['food', 'restaurants', 'travel', 'beaches', 'mountains', 'cities', 'activities', 'nature']

const topics = {
  cooking: ['cook', 'recipe', 'baking', 'kitchen'],
  coffee: ['coffee', 'espresso', 'cafe'],
  music: ['music', 'concert', 'playlist', 'guitar', 'piano', 'vinyl'],
  film: ['movie', 'film', 'cinema'],
  reading: ['book', 'reading', 'novel', 'poetry'],
  travel: ['travel', 'trip', 'flight', 'abroad', 'backpack'],
  fitness: ['gym', 'running', 'yoga', 'climbing', 'workout'],
  outdoors: ['hike', 'hiking', 'camping', 'mountain', 'beach', 'nature'],
  art: ['art', 'museum', 'painting', 'design', 'photography'],
  animals: ['dog', 'cat', 'pets'],
  gaming: ['game', 'gaming', 'chess'],
  humour: ['joke', 'laugh', 'funny', 'meme', 'comedy'],
  technology: ['code', 'coding', 'tech', 'startup'],
  dancing: ['dance', 'dancing', 'techno', 'club']
}

function findTopics(text) {
  const words = String(text || '').toLowerCase().split(/[^a-z]+/)
  return Object.keys(topics).filter(topic => topics[topic].some(word => words.includes(word) || words.includes(word + 's')))
}

async function runModel(model, body) {
  const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_AI_TOKEN } = process.env
  if (!CLOUDFLARE_AI_TOKEN) return null
  try {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/run/${model}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${CLOUDFLARE_AI_TOKEN}` },
      body
    })
    const data = await res.json()
    if (!data.success) console.error('Workers AI:', data.errors)
    return data.result || null
  } catch (error) {
    console.error('Workers AI:', error.message)
    return null
  }
}

async function transcribe(buffer) {
  const result = await runModel('@cf/openai/whisper', buffer)
  return result?.text?.trim() || ''
}

async function readImage(buffer, tags) {
  if (!process.env.CLOUDFLARE_AI_TOKEN) return { tags: [], unsafe: false }
  const small = await sharp(buffer).rotate().resize(512, 512, { fit: 'inside' }).jpeg().toBuffer()
  const result = await runModel('@cf/llava-hf/llava-1.5-7b-hf', JSON.stringify({
    image: [...small],
    prompt: `Which of these words describe the photo: ${tags.join(', ')}? If it shows nudity or violence answer only unsafe. Answer with the matching words only.`,
    max_tokens: 60
  }))
  const answer = (result?.description || '').toLowerCase()
  return { tags: tags.filter(tag => answer.includes(tag)), unsafe: answer.trim().startsWith('unsafe') }
}

module.exports = { styleTags, galleryTags, findTopics, transcribe, readImage }
