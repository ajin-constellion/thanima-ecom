import express from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Product from '../models/Product.js';
import { protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isValidEmail, isValidId, signToken } from '../utils/helpers.js';

const router = express.Router();

const PRODUCT_CARD_FIELDS =
  'slug shortName name category categoryLabel price compareAtPrice isNewArrival inStock stockCount image hoverImage alt colors sizes rating reviewCount';

const ADDRESS_FIELDS = ['label', 'fullName', 'phone', 'line1', 'line2', 'city', 'state', 'pincode', 'isDefault'];

async function populateWishlist(user) {
  await user.populate({ path: 'wishlist', select: PRODUCT_CARD_FIELDS });
  return user;
}

function validateAddressPayload(body, { partial = false } = {}) {
  const errors = [];
  const required = ['fullName', 'phone', 'line1', 'city', 'pincode'];
  for (const field of required) {
    const value = body[field];
    if (!partial && (typeof value !== 'string' || !value.trim())) {
      errors.push(`${field} is required`);
    }
  }
  if (body.pincode !== undefined && !/^\d{6}$/.test(String(body.pincode).trim())) {
    errors.push('pincode must be a 6-digit PIN code');
  }
  if (body.phone !== undefined && !/^[0-9+\-\s()]{8,16}$/.test(String(body.phone).trim())) {
    errors.push('phone must be a valid phone number');
  }
  return errors;
}

/* ------------------------------------------------------------------ */
/* POST /api/auth/register                                             */
/* ------------------------------------------------------------------ */
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { name, email, password, phone = '' } = req.body || {};

    if (typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ message: 'Please enter your full name (at least 2 characters).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    const normalisedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalisedEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists. Please sign in.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: normalisedEmail,
      passwordHash,
      phone: typeof phone === 'string' ? phone.trim() : '',
      role: 'customer',
    });

    const token = signToken(user);
    return res.status(201).json({ token, user: user.toJSON() });
  })
);

/* ------------------------------------------------------------------ */
/* POST /api/auth/login                                                */
/* ------------------------------------------------------------------ */
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!isValidEmail(email) || typeof password !== 'string' || !password) {
      return res.status(400).json({ message: 'Please provide both email and password.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    await populateWishlist(user);
    const token = signToken(user);
    const safeUser = user.toJSON();
    delete safeUser.passwordHash;
    return res.json({ token, user: safeUser });
  })
);

/* ------------------------------------------------------------------ */
/* GET /api/auth/me                                                    */
/* ------------------------------------------------------------------ */
router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    await populateWishlist(req.user);
    return res.json({ user: req.user.toJSON() });
  })
);

/* ------------------------------------------------------------------ */
/* POST /api/auth/me/address                                           */
/* ------------------------------------------------------------------ */
router.post(
  '/me/address',
  protect,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const errors = validateAddressPayload(body);
    if (errors.length) {
      return res.status(400).json({ message: errors.join('. ') });
    }

    const makeDefault = body.isDefault === true || req.user.addresses.length === 0;
    if (makeDefault) {
      req.user.addresses.forEach((addr) => {
        addr.isDefault = false;
      });
    }

    req.user.addresses.push({
      label: (body.label || 'Home').trim(),
      fullName: body.fullName.trim(),
      phone: String(body.phone).trim(),
      line1: body.line1.trim(),
      line2: typeof body.line2 === 'string' ? body.line2.trim() : '',
      city: body.city.trim(),
      state: typeof body.state === 'string' && body.state.trim() ? body.state.trim() : 'Kerala',
      pincode: String(body.pincode).trim(),
      isDefault: makeDefault,
    });

    await req.user.save();
    return res.status(201).json({ addresses: req.user.addresses, user: req.user.toJSON() });
  })
);

/* ------------------------------------------------------------------ */
/* PUT /api/auth/me/address/:addressId                                 */
/* ------------------------------------------------------------------ */
router.put(
  '/me/address/:addressId',
  protect,
  asyncHandler(async (req, res) => {
    const { addressId } = req.params;
    if (!isValidId(addressId)) {
      return res.status(404).json({ message: 'Address not found.' });
    }
    const address = req.user.addresses.id(addressId);
    if (!address) {
      return res.status(404).json({ message: 'Address not found.' });
    }

    const body = req.body || {};
    const errors = validateAddressPayload(body, { partial: true });
    if (errors.length) {
      return res.status(400).json({ message: errors.join('. ') });
    }

    if (body.isDefault === true) {
      req.user.addresses.forEach((addr) => {
        addr.isDefault = false;
      });
    }

    for (const field of ADDRESS_FIELDS) {
      if (body[field] === undefined) continue;
      if (field === 'isDefault') {
        address.isDefault = body.isDefault === true;
      } else if (field === 'state') {
        address.state = String(body.state || 'Kerala').trim() || 'Kerala';
      } else {
        address[field] = typeof body[field] === 'string' ? body[field].trim() : body[field];
      }
    }

    if (!req.user.addresses.some((addr) => addr.isDefault) && req.user.addresses.length > 0) {
      req.user.addresses[0].isDefault = true;
    }

    await req.user.save();
    return res.json({ addresses: req.user.addresses, user: req.user.toJSON() });
  })
);

/* ------------------------------------------------------------------ */
/* DELETE /api/auth/me/address/:addressId                              */
/* ------------------------------------------------------------------ */
router.delete(
  '/me/address/:addressId',
  protect,
  asyncHandler(async (req, res) => {
    const { addressId } = req.params;
    if (!isValidId(addressId)) {
      return res.status(404).json({ message: 'Address not found.' });
    }
    const address = req.user.addresses.id(addressId);
    if (!address) {
      return res.status(404).json({ message: 'Address not found.' });
    }
    const wasDefault = address.isDefault;
    address.deleteOne();

    if (wasDefault && req.user.addresses.length > 0) {
      req.user.addresses[0].isDefault = true;
    }

    await req.user.save();
    return res.json({ addresses: req.user.addresses, user: req.user.toJSON() });
  })
);

/* ------------------------------------------------------------------ */
/* POST /api/auth/me/wishlist/:productId  (toggle)                     */
/* ------------------------------------------------------------------ */
router.post(
  '/me/wishlist/:productId',
  protect,
  asyncHandler(async (req, res) => {
    const { productId } = req.params;
    if (!isValidId(productId)) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const product = await Product.findById(productId).select('_id');
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const index = req.user.wishlist.findIndex((id) => id.toString() === productId);
    let wishlisted;
    if (index >= 0) {
      req.user.wishlist.splice(index, 1);
      wishlisted = false;
    } else {
      req.user.wishlist.push(product._id);
      wishlisted = true;
    }

    await req.user.save();
    await populateWishlist(req.user);

    return res.json({
      wishlisted,
      wishlist: req.user.wishlist,
      wishlistIds: req.user.wishlist.map((item) => item.id || item._id?.toString() || item.toString()),
      message: wishlisted ? 'Added to your wishlist.' : 'Removed from your wishlist.',
    });
  })
);

export default router;
