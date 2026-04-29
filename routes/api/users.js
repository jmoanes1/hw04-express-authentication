const express = require('express')
const Joi = require('joi')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../../models/users')
const authenticate = require('../../middlewares/authenticate')

const router = express.Router()

const authSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
})
const updateSubscriptionSchema = Joi.object({
  subscription: Joi.string()
    .valid('starter', 'pro', 'business')
    .required(),
})

router.post('/signup', async (req, res, next) => {
  try {
    const { error, value } = authSchema.validate(req.body)

    if (error) {
      return res.status(400).json(error)
    }

    const existingUser = await User.findOne({ email: value.email })

    if (existingUser) {
      return res.status(409).json({ message: 'Email in use' })
    }

    const hashedPassword = await bcrypt.hash(value.password, 10)
    const createdUser = await User.create({
      email: value.email,
      password: hashedPassword,
    })

    return res.status(201).json({
      user: {
        email: createdUser.email,
        subscription: createdUser.subscription,
      },
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/login', async (req, res, next) => {
  try {
    const { error, value } = authSchema.validate(req.body)

    if (error) {
      return res.status(400).json(error)
    }

    const user = await User.findOne({ email: value.email })

    if (!user) {
      return res.status(401).json({ message: 'Email or password is wrong' })
    }

    const isPasswordMatch = await bcrypt.compare(value.password, user.password)

    if (!isPasswordMatch) {
      return res.status(401).json({ message: 'Email or password is wrong' })
    }

    // JWT token ties subsequent requests to this authenticated user.
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: '24h',
    })

    await User.findByIdAndUpdate(user._id, { token })

    return res.status(200).json({
      token,
      user: {
        email: user.email,
        subscription: user.subscription,
      },
    })
  } catch (error) {
    return next(error)
  }
})

router.get('/logout', authenticate, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)

    if (!user) {
      return res.status(401).json({ message: 'Not authorized' })
    }

    await User.findByIdAndUpdate(user._id, { token: null })

    return res.status(204).send()
  } catch (error) {
    return next(error)
  }
})

router.patch('/', authenticate, async (req, res, next) => {
  try {
    const { error, value } = updateSubscriptionSchema.validate(req.body)

    if (error) {
      return res.status(400).json(error)
    }

    // Update only subscription to keep account update responsibilities explicit.
    const updatedUser = await User.findByIdAndUpdate(req.user._id, value, {
      new: true,
    })

    if (!updatedUser) {
      return res.status(401).json({ message: 'Not authorized' })
    }

    return res.status(200).json({
      user: {
        email: updatedUser.email,
        subscription: updatedUser.subscription,
      },
    })
  } catch (error) {
    return next(error)
  }
})

module.exports = router
