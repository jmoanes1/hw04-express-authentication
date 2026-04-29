const jwt = require('jsonwebtoken')
const User = require('../models/users')

const authenticate = async (req, res, next) => {
  try {
    const { authorization = '' } = req.headers
    const [bearer, token] = authorization.split(' ')

    if (bearer !== 'Bearer' || !token) {
      return res.status(401).json({ message: 'Not authorized' })
    }

    const { id } = jwt.verify(token, process.env.JWT_SECRET)
    const currentUser = await User.findById(id)

    // Ensure JWT belongs to an active session stored for this user.
    if (!currentUser || currentUser.token !== token) {
      return res.status(401).json({ message: 'Not authorized' })
    }

    req.user = currentUser
    next()
  } catch (error) {
    return res.status(401).json({ message: 'Not authorized' })
  }
}

module.exports = authenticate
