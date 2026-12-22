require('dotenv').config()
const express = require('express')
const cookieParser = require('cookie-parser')
const mongoose = require('mongoose')
const User = require('./models/User')
const { auth } = require('./utils/auth')

const app = express()

app.set('trust proxy', Number(process.env.PROXY_COUNT) || 1)
app.use(express.json())
app.use(express.urlencoded({ extended: false }))
app.use(cookieParser())

app.get('/', (req, res) => res.json({ message: 'Closets API is running' }))
app.use('/auth', require('./routes/auth'))
app.use('/spotify', require('./routes/spotify'))
app.use('/account', auth, require('./routes/account'))
app.use('/profile', auth, require('./routes/profile'))
app.use('/blocks', auth, require('./routes/blocks'))
app.use('/entities', auth, require('./routes/entities'))
app.use('/discover', auth, require('./routes/discover'))
app.use('/incognito', auth, require('./routes/incognito'))
app.use('/interactions', auth, require('./routes/interactions'))
app.use('/matches', auth, require('./routes/matches'))
app.use('/safety', auth, require('./routes/safety'))
app.use('/notifications', auth, require('./routes/notifications'))

app.use((req, res) => res.status(404).json({ message: 'Not found' }))

app.use((error, req, res, next) => {
  if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: 'Please check the details you entered' })
  if (error.name === 'MulterError') return res.status(400).json({ message: 'This file is too large' })
  if (!error.status) console.error(error)
  res.status(error.status || 500).json({ message: error.status ? error.message : 'Something went wrong' })
})

for (const name of ['MONGO_URI', 'JWT_SECRET', 'FRONTEND_URL']) {
  if (!process.env[name]) {
    console.error(`Add ${name} to the backend .env file`)
    process.exit(1)
  }
}

mongoose.connect(process.env.MONGO_URI).then(async () => {
  await User.syncIndexes()
  const port = process.env.PORT || 8000
  app.listen(port, error => {
    if (error) {
      console.error(`Port ${port} is not available:`, error.message)
      process.exit(1)
    }
    console.log(`Server running on http://localhost:${port}`)
  })
}).catch(error => {
  console.error('Could not start:', error.message)
  process.exit(1)
})
