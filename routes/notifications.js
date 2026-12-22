const router = require('express').Router()
const Notification = require('../models/Notification')

router.get('/', async (req, res) => {
  const list = await Notification.find({ userId: req.userId }).sort('-createdAt').limit(30)
  res.json({ list, unread: list.filter(item => !item.read).length })
})

router.put('/read', async (req, res) => {
  await Notification.updateMany({ userId: req.userId, read: false }, { read: true })
  res.json({ message: 'Read' })
})

module.exports = router
