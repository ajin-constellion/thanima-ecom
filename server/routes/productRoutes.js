import express from 'express';
import Product, { CATEGORY_IDS } from '../models/Product.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import { adminOnly, protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { CATEGORY_LABELS, escapeRegex, isValidId, slugify } from '../utils/helpers.js';

const router = express.Router();

const SORT_OPTIONS = {
  newest: { createdAt: -1 },
  featured: { isNewArrival: -1, reviewCount: -1, createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  rating: { rating: -1, reviewCount: -1 },
  name_asc: { name: 1 },
  name_desc: { name: -1 },
};

function parseNumber(value) {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

/* ------------------------------------------------------------------ */
/* GET /api/products                                                   */
/* Supports: category, q, minPrice, maxPrice, inStock, newArrival,     */
/*           sort, page, limit                                         */
/* ------------------------------------------------------------------ */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { category, q, minPrice, maxPrice, inStock, newArrival, sort = 'featured' } = req.query;
    const filter = {};

    if (category && category !== 'all') {
      if (!CATEGORY_IDS.includes(category)) {
        return res.status(400).json({ message: `Unknown category "${category}".` });
      }
      filter.category = category;
    }

    if (typeof q === 'string' && q.trim()) {
      const rx = new RegExp(escapeRegex(q.trim()), 'i');
      filter.$or = [
        { name: rx },
        { shortName: rx },
        { description: rx },
        { slug: rx },
        { categoryLabel: rx },
        { fabric: rx },
        { weaveOrigin: rx },
      ];
    }

    const min = parseNumber(minPrice);
    const max = parseNumber(maxPrice);
    if (min !== null || max !== null) {
      filter.price = {};
      if (min !== null) filter.price.$gte = Math.max(0, min);
      if (max !== null) filter.price.$lte = Math.max(0, max);
      if (min !== null && max !== null && min > max) {
        return res.status(400).json({ message: 'minPrice cannot be greater than maxPrice.' });
      }
    }

    if (inStock === 'true' || inStock === '1') filter.inStock = true;
    if (inStock === 'false' || inStock === '0') filter.inStock = false;
    if (newArrival === 'true') filter.isNewArrival = true;

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(48, Math.max(1, parseInt(req.query.limit, 10) || 24));
    const sortSpec = SORT_OPTIONS[sort] || SORT_OPTIONS.featured;

    const [products, total] = await Promise.all([
      Product.find(filter)
        .sort(sortSpec)
        .skip((page - 1) * limit)
        .limit(limit),
      Product.countDocuments(filter),
    ]);

    return res.json({
      products,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      limit,
    });
  })
);

/* ------------------------------------------------------------------ */
/* GET /api/products/:slug                                             */
/* ------------------------------------------------------------------ */
router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug || '').toLowerCase().trim();
    if (!slug) {
      return res.status(400).json({ message: 'Product slug is required.' });
    }

    const product = await Product.findOne({ slug });
    if (!product) {
      return res.status(404).json({ message: 'We could not find that saree. It may have been removed.' });
    }

    const reviews = await Review.find({ productId: product._id }).sort({ createdAt: -1 });
    return res.json({ product, reviews });
  })
);

/* ------------------------------------------------------------------ */
/* POST /api/products  (admin)                                         */
/* ------------------------------------------------------------------ */
router.post(
  '/',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const errors = [];

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (name.length < 3) errors.push('name is required (at least 3 characters)');

    const category = body.category;
    if (!CATEGORY_IDS.includes(category)) {
      errors.push(`category must be one of: ${CATEGORY_IDS.join(', ')}`);
    }

    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) errors.push('price must be a valid non-negative number');

    const image = typeof body.image === 'string' ? body.image.trim() : '';
    if (!image) errors.push('image URL is required');

    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (description.length < 10) errors.push('description is required (at least 10 characters)');

    const stockCount = body.stockCount === undefined ? 10 : Number(body.stockCount);
    if (!Number.isInteger(stockCount) || stockCount < 0) errors.push('stockCount must be a non-negative whole number');

    let compareAtPrice = null;
    if (body.compareAtPrice !== undefined && body.compareAtPrice !== null && body.compareAtPrice !== '') {
      compareAtPrice = Number(body.compareAtPrice);
      if (!Number.isFinite(compareAtPrice) || compareAtPrice < 0) errors.push('compareAtPrice must be a non-negative number');
    }

    if (errors.length) {
      return res.status(400).json({ message: errors.join('. ') });
    }

    const slug = body.slug ? slugify(body.slug) : slugify(name);
    if (!slug) {
      return res.status(400).json({ message: 'Could not derive a valid slug from the product name.' });
    }

    const existing = await Product.findOne({ slug });
    if (existing) {
      return res.status(409).json({ message: `A product with slug "${slug}" already exists.` });
    }

    const product = await Product.create({
      slug,
      shortName: typeof body.shortName === 'string' && body.shortName.trim() ? body.shortName.trim() : name,
      name,
      category,
      categoryLabel: CATEGORY_LABELS[category],
      price,
      compareAtPrice,
      isNewArrival: body.isNewArrival !== undefined ? Boolean(body.isNewArrival) : true,
      inStock: body.inStock !== undefined ? Boolean(body.inStock) : stockCount > 0,
      stockCount,
      image,
      hoverImage: typeof body.hoverImage === 'string' ? body.hoverImage.trim() : '',
      alt: typeof body.alt === 'string' && body.alt.trim() ? body.alt.trim() : name,
      colors: Array.isArray(body.colors) ? body.colors : [],
      sizes:
        Array.isArray(body.sizes) && body.sizes.length
          ? body.sizes
          : ['5.5m Saree', '6.25m (With Blouse)'],
      fabric: typeof body.fabric === 'string' && body.fabric.trim() ? body.fabric.trim() : 'Handloom',
      weaveOrigin:
        typeof body.weaveOrigin === 'string' && body.weaveOrigin.trim()
          ? body.weaveOrigin.trim()
          : 'Kerala, India',
      description,
      rating: 0,
      reviewCount: 0,
    });

    return res.status(201).json({ product });
  })
);

/* ------------------------------------------------------------------ */
/* PUT /api/products/:id  (admin)                                      */
/* ------------------------------------------------------------------ */
router.put(
  '/:id',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(404).json({ message: 'Product not found.' });
    }
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const body = req.body || {};
    const updatable = [
      'shortName',
      'name',
      'price',
      'compareAtPrice',
      'isNewArrival',
      'inStock',
      'stockCount',
      'image',
      'hoverImage',
      'alt',
      'colors',
      'sizes',
      'fabric',
      'weaveOrigin',
      'description',
    ];

    if (body.slug !== undefined) {
      const nextSlug = slugify(body.slug);
      if (!nextSlug) return res.status(400).json({ message: 'Invalid slug.' });
      if (nextSlug !== product.slug) {
        const taken = await Product.findOne({ slug: nextSlug, _id: { $ne: product._id } });
        if (taken) return res.status(409).json({ message: `A product with slug "${nextSlug}" already exists.` });
        product.slug = nextSlug;
      }
    }

    if (body.category !== undefined) {
      if (!CATEGORY_IDS.includes(body.category)) {
        return res.status(400).json({ message: `category must be one of: ${CATEGORY_IDS.join(', ')}` });
      }
      product.category = body.category;
      product.categoryLabel = CATEGORY_LABELS[body.category];
    } else if (body.categoryLabel !== undefined && typeof body.categoryLabel === 'string') {
      product.categoryLabel = body.categoryLabel.trim();
    }

    for (const field of updatable) {
      if (body[field] === undefined) continue;
      if (field === 'price' || field === 'stockCount') {
        const num = Number(body[field]);
        if (!Number.isFinite(num) || num < 0) {
          return res.status(400).json({ message: `${field} must be a non-negative number.` });
        }
        product[field] = field === 'stockCount' ? Math.floor(num) : num;
      } else if (field === 'compareAtPrice') {
        if (body[field] === null || body[field] === '') {
          product[field] = null;
        } else {
          const num = Number(body[field]);
          if (!Number.isFinite(num) || num < 0) {
            return res.status(400).json({ message: 'compareAtPrice must be a non-negative number.' });
          }
          product[field] = num;
        }
      } else if (field === 'isNewArrival' || field === 'inStock') {
        product[field] = Boolean(body[field]);
      } else if (field === 'colors' || field === 'sizes') {
        if (!Array.isArray(body[field])) {
          return res.status(400).json({ message: `${field} must be an array.` });
        }
        product[field] = body[field];
      } else if (typeof body[field] === 'string') {
        product[field] = body[field].trim();
      }
    }

    if (body.stockCount !== undefined && body.inStock === undefined) {
      product.inStock = product.stockCount > 0;
    } else if (body.inStock === true && body.stockCount === undefined && product.stockCount <= 0) {
      product.stockCount = 1;
    }

    await product.save();
    return res.json({ product });
  })
);

/* ------------------------------------------------------------------ */
/* DELETE /api/products/:id  (admin)                                   */
/* ------------------------------------------------------------------ */
router.delete(
  '/:id',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const product = await Product.findByIdAndDelete(id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    await Promise.all([
      Review.deleteMany({ productId: product._id }),
      User.updateMany({ wishlist: product._id }, { $pull: { wishlist: product._id } }),
    ]);

    return res.json({ message: 'Product deleted.', id });
  })
);

/* ------------------------------------------------------------------ */
/* POST /api/products/:id/reviews  (auth)                              */
/* ------------------------------------------------------------------ */
router.post(
  '/:id/reviews',
  protect,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found.' });
    }

    const { rating, comment } = req.body || {};
    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Rating must be a whole number between 1 and 5.' });
    }
    if (typeof comment !== 'string' || comment.trim().length < 2) {
      return res.status(400).json({ message: 'Please write a short review (at least 2 characters).' });
    }
    if (comment.trim().length > 1200) {
      return res.status(400).json({ message: 'Review must be 1200 characters or fewer.' });
    }

    const existing = await Review.findOne({ productId: product._id, userId: req.user._id });
    if (existing) {
      return res.status(409).json({ message: 'You have already reviewed this saree.' });
    }

    const review = await Review.create({
      productId: product._id,
      userId: req.user._id,
      authorName: req.user.name,
      rating: numericRating,
      comment: comment.trim(),
    });

    const prevCount = product.reviewCount || 0;
    const prevRating = product.rating || 0;
    const nextCount = prevCount + 1;
    const nextRating = Math.round(((prevRating * prevCount + numericRating) / nextCount) * 10) / 10;
    product.reviewCount = nextCount;
    product.rating = nextRating;
    await product.save();

    return res.status(201).json({ review, product });
  })
);

export default router;
