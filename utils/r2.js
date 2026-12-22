const crypto = require('crypto')
const multer = require('multer')
const sharp = require('sharp')
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3')
const removeBackground = require('./cutout')
const { fail } = require('./helpers')

const r2 = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT || `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || ''
  }
})

const audioTypes = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg' }

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } })

async function saveFile(body, folder, extension, type) {
  if (!process.env.R2_ACCESS_KEY_ID) fail(503, 'Add your R2 keys to the backend .env file to upload files')
  const key = `${folder}/${crypto.randomUUID()}.${extension}`
  await r2.send(new PutObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key, Body: body, ContentType: type }))
  return { key, url: `${process.env.R2_PUBLIC_URL}/${key}` }
}

async function uploadImage(file, folder) {
  let image
  try {
    image = await sharp(file.buffer).rotate().resize(1400, 1400, { fit: 'inside', withoutEnlargement: true }).webp().toBuffer()
  } catch {
    fail(400, 'Please upload a valid image')
  }
  return saveFile(image, folder, 'webp', 'image/webp')
}

async function uploadCutout(file, folder) {
  let image
  try {
    image = await removeBackground(file.buffer)
  } catch (error) {
    console.error('Background removal:', error.message)
    fail(400, 'We could not cut out this photo. Try a clear photo of one item')
  }
  return saveFile(image, folder, 'webp', 'image/webp')
}

async function uploadAudio(file, folder) {
  const type = file.mimetype.split(';')[0]
  if (!audioTypes[type]) fail(400, 'This audio format is not supported')
  return saveFile(file.buffer, folder, audioTypes[type], type)
}

async function deleteFile(key) {
  if (!key) return
  await r2.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key })).catch(console.error)
}

module.exports = { upload, uploadImage, uploadCutout, uploadAudio, deleteFile }
