const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Middleware to protect routes that require JWT authorization.
 * Extends the request with the user object if validation succeeds.
 */
async function protect(req, res, next) {
  let token;

  // Check headers for standard bearer token format
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.query && req.query.token) {
    // Fallback for query string token validation if needed for some HTML5 asset references
    token = req.query.token;
  }

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No authentication token provided.' });
  }

  try {
    // Verify token using JWT Secret
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecretkey_netflix_clone_312');
    
    // Fetch user details excluding hashed password
    req.user = await User.findById(decoded.id).select('-passwordHash');
    if (!req.user) {
      return res.status(401).json({ error: 'User account not found.' });
    }

    next();
  } catch (error) {
    console.error('JWT Token Verification Error:', error.message);
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

/**
 * Middleware to restrict route access exclusively to Administrator user email configurations.
 */
function adminOnly(req, res, next) {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@netflix.local';
  if (req.user && req.user.email === adminEmail) {
    next();
  } else {
    return res.status(403).json({ error: 'Forbidden. Administrative privileges required.' });
  }
}

module.exports = {
  protect,
  adminOnly
};
