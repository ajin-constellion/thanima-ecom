import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { config } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Verifies the Bearer JWT and attaches the matching user document to req.user.
 */
export const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Not authorised. Please sign in to continue.' });
  }

  const token = header.slice(7).trim();
  if (!token) {
    return res.status(401).json({ message: 'Not authorised. Please sign in to continue.' });
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch (err) {
    const expired = err.name === 'TokenExpiredError';
    return res
      .status(401)
      .json({ message: expired ? 'Your session has expired. Please sign in again.' : 'Invalid session token. Please sign in again.' });
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    return res.status(401).json({ message: 'Account no longer exists. Please sign in again.' });
  }

  req.user = user;
  return next();
});

/**
 * Must be used after `protect`. Restricts the route to admin accounts.
 */
export function adminOnly(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: 'Not authorised.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required for this action.' });
  }
  return next();
}

export default protect;
