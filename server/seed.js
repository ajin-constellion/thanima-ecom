/**
 * Seeds the Thanima e-commerce database.
 *
 * Products and editorial reviews are read directly from the brand reference
 * catalogue at:  C:\INTERSHIP\Thanima\src\data\catalog.js
 * (read-only — the reference project is never modified).
 *
 * Usage:  npm run seed   (from server/ or repo root)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { config } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import Product from './models/Product.js';
import User from './models/User.js';
import Review from './models/Review.js';
import Order from './models/Order.js';

// serverRoot = <repo>/server, so the reference project lives two levels up.
const REFERENCE_CATALOG = path.resolve(
  config.serverRoot,
  '..',
  '..',
  'Thanima',
  'src',
  'data',
  'catalog.js'
);

const CATEGORY_META = {
  'kasavu-sarees': {
    fabric: 'Handloom Cotton / Silk-Cotton',
    weaveOrigin: 'Balaramapuram & Chendamangalam, Kerala',
  },
  'kuthampully-silk': {
    fabric: 'Kuthampully Silk / Silk-Cotton',
    weaveOrigin: 'Kuthampully, Thrissur, Kerala',
  },
  'tissue-mural': {
    fabric: 'Tissue Silk / Zari Tissue',
    weaveOrigin: 'Kuthampully & Balaramapuram, Kerala',
  },
};

// Deterministic opening stock so low-stock / out-of-stock UI states are testable.
const STOCK_PATTERN = [14, 9, 12, 7, 10, 16, 8, 18, 11, 6, 15, 13, 9, 20, 10, 5, 17, 12, 4];

// Reference reviews mapped onto the sarees they actually describe.
const REVIEW_MAP = [
  { reviewIndex: 0, slug: 'vishu-kanikonna-mustard-kasavu-saree' },
  { reviewIndex: 1, slug: 'onam-blossom-kuthampully-silk-saree' },
  { reviewIndex: 2, slug: 'balaramapuram-mural-ivory-kasavu-saree' },
  { reviewIndex: 3, slug: 'rose-gold-tissue-kasavu-saree' },
];

async function loadReferenceCatalog() {
  let source;
  try {
    source = await fs.readFile(REFERENCE_CATALOG, 'utf8');
  } catch (err) {
    throw new Error(
      `Could not read reference catalogue at ${REFERENCE_CATALOG}. ` +
        `Make sure the Thanima reference project exists there. (${err.message})`
    );
  }

  // The reference file uses plain `export const NAME = ...` literals.
  const body = source
    .replace(/^\s*export\s+const\s+/gm, 'const ')
    .replace(/^\s*export\s+default\s+/gm, '');
  // eslint-disable-next-line no-new-func
  const evaluate = new Function(`${body}\n; return { PRODUCTS, REVIEWS, CATEGORIES, HERO_DATA };`);
  const data = evaluate();
  if (!Array.isArray(data.PRODUCTS) || !data.PRODUCTS.length) {
    throw new Error('Reference catalogue did not expose a PRODUCTS array.');
  }
  return data;
}

async function seed() {
  const { PRODUCTS, REVIEWS } = await loadReferenceCatalog();
  console.log(`[seed] Loaded ${PRODUCTS.length} products and ${REVIEWS.length} reviews from reference catalogue.`);

  await connectDB();
  console.log(`[seed] Connected to ${config.mongoUri}`);

  // Fresh start for deterministic demo data.
  await Promise.all([
    Order.deleteMany({}),
    Review.deleteMany({}),
    User.deleteMany({}),
    Product.deleteMany({}),
  ]);

  /* ----------------------------- Products ---------------------------- */
  const productDocs = PRODUCTS.map((p, index) => {
    const meta = CATEGORY_META[p.category] || { fabric: 'Handloom', weaveOrigin: 'Kerala, India' };
    return {
      slug: p.slug,
      shortName: p.shortName,
      name: p.name,
      category: p.category,
      categoryLabel: p.categoryLabel,
      price: p.price,
      compareAtPrice: null,
      isNewArrival: Boolean(p.isNew),
      inStock: p.inStock !== false,
      stockCount: STOCK_PATTERN[index % STOCK_PATTERN.length],
      image: p.image,
      hoverImage: p.hoverImage || '',
      alt: p.alt || p.name,
      colors: p.colors || [],
      sizes: p.sizes || ['5.5m Saree', '6.25m (With Blouse)'],
      fabric: meta.fabric,
      weaveOrigin: meta.weaveOrigin,
      description: p.description,
      rating: 0,
      reviewCount: 0,
    };
  });

  const insertedProducts = await Product.insertMany(productDocs);
  const productBySlug = new Map(insertedProducts.map((doc) => [doc.slug, doc]));
  console.log(`[seed] Inserted ${insertedProducts.length} products.`);

  /* --------------------------- Demo accounts -------------------------- */
  const [adminHash, customerHash, reviewerHash] = await Promise.all([
    bcrypt.hash('Admin@123', 10),
    bcrypt.hash('Customer@123', 10),
    bcrypt.hash('Reviewer@123', 10),
  ]);

  const admin = await User.create({
    name: 'Thanima Admin',
    email: 'admin@thanima.in',
    passwordHash: adminHash,
    role: 'admin',
    phone: '9847000000',
  });

  const customer = await User.create({
    name: 'Ananya Menon',
    email: 'ananya@thanima.in',
    passwordHash: customerHash,
    role: 'customer',
    phone: '9847012345',
    addresses: [
      {
        label: 'Home',
        fullName: 'Ananya Menon',
        phone: '9847012345',
        line1: '32/1045 Panampilly Nagar',
        line2: 'Near South Bridge',
        city: 'Kochi',
        state: 'Kerala',
        pincode: '682036',
        isDefault: true,
      },
    ],
    wishlist: [
      productBySlug.get('balaramapuram-red-gold-kasavu-saree')?._id,
      productBySlug.get('rose-gold-tissue-kasavu-saree')?._id,
    ].filter(Boolean),
  });
  console.log(`[seed] Created demo admin (${admin.email}) and customer (${customer.email}).`);

  /* ------------------------------ Reviews ----------------------------- */
  const reviewDocsForAggregate = new Map(); // productId -> [ratings]

  for (const mapping of REVIEW_MAP) {
    const source = REVIEWS[mapping.reviewIndex];
    const product = productBySlug.get(mapping.slug);
    if (!source || !product) continue;

    const reviewer = await User.create({
      name: source.name,
      email: `reviewer${mapping.reviewIndex + 1}@thanima.in`,
      passwordHash: reviewerHash,
      role: 'customer',
    });

    await Review.create({
      productId: product._id,
      userId: reviewer._id,
      authorName: source.name,
      rating: source.rating,
      comment: source.quote,
    });
    reviewDocsForAggregate.set(product._id.toString(), [source.rating]);
  }

  // Compute ratings: exact average where real reviews exist, editorial baseline otherwise.
  for (const [index, product] of insertedProducts.entries()) {
    const ratings = reviewDocsForAggregate.get(product._id.toString());
    if (ratings && ratings.length) {
      const avg = ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
      product.rating = Math.round(avg * 10) / 10;
      product.reviewCount = ratings.length;
    } else {
      product.rating = Math.round((4.5 + (index % 5) * 0.1) * 10) / 10;
      product.reviewCount = 8 + ((index * 7) % 23);
    }
    await product.save();
  }
  console.log(`[seed] Inserted ${REVIEW_MAP.length} customer reviews and computed ratings.`);

  /* ------------------------------ Summary ----------------------------- */
  console.log('\n[seed] Done. Demo credentials:');
  console.log('  Admin   : admin@thanima.in   / Admin@123');
  console.log('  Customer: ananya@thanima.in  / Customer@123');
}

seed()
  .then(async () => {
    await disconnectDB();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[seed] Failed:', err.message);
    try {
      await disconnectDB();
    } catch {
      /* ignore */
    }
    process.exit(1);
  });
