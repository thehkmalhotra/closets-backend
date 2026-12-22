const path = require('path')
const sharp = require('sharp')
const ort = require('onnxruntime-node')

const size = 320
const mean = [0.485, 0.456, 0.406]
const deviation = [0.229, 0.224, 0.225]
let model

async function removeBackground(buffer) {
  model ||= await ort.InferenceSession.create(path.join(__dirname, '../ai/silueta.onnx'), { enableCpuMemArena: false })
  const photo = await sharp(buffer).rotate().resize(1000, 1000, { fit: 'inside', withoutEnlargement: true }).removeAlpha().toColourspace('srgb').png().toBuffer()
  const { width, height } = await sharp(photo).metadata()
  const pixels = await sharp(photo).resize(size, size, { fit: 'fill' }).raw().toBuffer()

  const input = new Float32Array(3 * size * size)
  for (let i = 0; i < size * size; i++) {
    for (let color = 0; color < 3; color++) {
      input[color * size * size + i] = (pixels[i * 3 + color] / 255 - mean[color]) / deviation[color]
    }
  }
  const result = await model.run({ [model.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, size, size]) })
  const values = result[model.outputNames[0]].data

  let min = Infinity
  let max = -Infinity
  for (const value of values) {
    min = Math.min(min, value)
    max = Math.max(max, value)
  }
  const mask = Buffer.from(Array.from(values, value => Math.round((value - min) / (max - min || 1) * 255)))
  const alpha = await sharp(mask, { raw: { width: size, height: size, channels: 1 } }).resize(width, height, { fit: 'fill' }).toColourspace('b-w').raw().toBuffer()
  const cutout = await sharp(photo).joinChannel(alpha, { raw: { width, height, channels: 1 } }).png().toBuffer()
  return sharp(cutout).trim({ background: '#00000000', threshold: 20 }).webp().toBuffer()
}

module.exports = removeBackground
