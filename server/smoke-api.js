/**
 * Live API smoke test for the Thanima e-commerce backend.
 *
 * Starts the Express app on an ephemeral port, verifies the seeded catalogue,
 * auth, wishlist, addresses, reviews, server-side order pricing/stock and
 * admin product/order workflows. Cleans up the records it creates.
 *
 * Usage:  npm run test:api   (from server/ or repo root, after `npm run seed`)
 * If MongoDB is unreachable the script reports SKIPPED and exits 0.
 */
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { config } from './config/env.js';
import Product from './models/Product.js';
import Review from './models/Review.js';
import User from './models/User.js';
import Order from './models/Order.js';

const results = [];
let API = '';

function check(name, pass, detail = '') {
  results.push({ name, pass: Boolean(pass) });
  const mark = pass ? 'PASS' : 'FAIL';
  console.log(`  [${mark}] ${name}${!pass && detail ? ` — ${detail}` : ''}`);
}

async function api(method, path, { token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data };
}

async function run() {
  let server;
  let tempUserId = null;
  let tempUserEmail = null;
  let tempProductId = null;

  try {
    try {
      await connectDB(config.mongoUri, { serverSelectionTimeoutMS: 3000 });
    } catch (err) {
      console.log(`\n[test:api] SKIPPED — local MongoDB is not reachable at ${config.mongoUri}`);
      console.log(`[test:api] Reason: ${err.message}`);
      console.log('[test:api] Start MongoDB, run `npm run seed`, then re-run `npm run test:api`.\n');
      return 0;
    }

    const app = createApp();
    server = await new Promise((resolve) => {
      const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
    });
    API = `http://127.0.0.1:${server.address().port}`;

    /* ------------------------------ Health ----------------------------- */
    console.log('\nHealth & catalogue');
    const health = await api('GET', '/api/health');
    check(
      'GET /api/health returns ok + connected DB',
      health.status === 200 && health.data?.status === 'ok' && health.data?.db === 'connected',
      JSON.stringify(health.data)
    );

    const list = await api('GET', '/api/products?limit=48');
    const products = list.data?.products || [];
    check(
      'GET /api/products returns the seeded catalogue (>= 19 sarees)',
      list.status === 200 && list.data?.total >= 19 && products.length >= 19,
      `status=${list.status} total=${list.data?.total} (did you run npm run seed?)`
    );
    if (!products.length) {
      console.log('  Cannot continue API checks without seeded products — run `npm run seed` first.');
      return 1;
    }

    const categoryRes = await api('GET', '/api/products?category=kasavu-sarees&sort=price_asc&limit=48');
    const categoryProducts = categoryRes.data?.products || [];
    check(
      'Category filter + price_asc sort',
      categoryRes.status === 200 &&
        categoryProducts.length > 0 &&
        categoryProducts.every((p) => p.category === 'kasavu-sarees') &&
        categoryProducts.every((p, i, arr) => i === 0 || arr[i - 1].price <= p.price),
      JSON.stringify(categoryRes.data?.message)
    );

    const searchRes = await api('GET', '/api/products?q=kanikonna');
    check(
      'Search query `q=kanikonna` finds the Vishu Kanikonna saree',
      searchRes.status === 200 &&
        (searchRes.data?.products || []).some((p) => p.slug === 'vishu-kanikonna-mustard-kasavu-saree'),
      `total=${searchRes.data?.total}`
    );

    const priceRes = await api('GET', '/api/products?maxPrice=4000&minPrice=2500&limit=48');
    check(
      'Price range filter (2500–4000)',
      priceRes.status === 200 &&
        (priceRes.data?.products || []).length > 0 &&
        (priceRes.data?.products || []).every((p) => p.price >= 2500 && p.price <= 4000),
      `total=${priceRes.data?.total}`
    );

    const pageRes = await api('GET', '/api/products?page=1&limit=5&sort=price_desc');
    check(
      'Pagination (limit=5) returns 5 items and pages > 1',
      pageRes.status === 200 &&
        pageRes.data?.products?.length === 5 &&
        pageRes.data?.pages > 1 &&
        pageRes.data.products[0].price >= pageRes.data.products[4].price,
      `pages=${pageRes.data?.pages}`
    );

    const sampleSlug = 'rose-gold-tissue-kasavu-saree';
    const singleRes = await api('GET', `/api/products/${sampleSlug}`);
    const sample = singleRes.data?.product;
    check(
      'GET /api/products/:slug returns product + reviews array',
      singleRes.status === 200 &&
        sample?.slug === sampleSlug &&
        Array.isArray(singleRes.data?.reviews) &&
        singleRes.data.reviews.length >= 1,
      JSON.stringify(singleRes.data?.message)
    );
    if (!sample) return 1;

    const missingRes = await api('GET', '/api/products/definitely-not-a-saree');
    check('Unknown product slug returns 404', missingRes.status === 404, `status=${missingRes.status}`);

    /* ------------------------------- Auth ------------------------------ */
    console.log('\nAuth, wishlist & addresses');
    const adminLogin = await api('POST', '/api/auth/login', {
      body: { email: 'admin@thanima.in', password: 'Admin@123' },
    });
    const adminToken = adminLogin.data?.token;
    check(
      'Demo admin login',
      adminLogin.status === 200 && Boolean(adminToken) && adminLogin.data?.user?.role === 'admin',
      JSON.stringify(adminLogin.data?.message)
    );

    const customerLogin = await api('POST', '/api/auth/login', {
      body: { email: 'ananya@thanima.in', password: 'Customer@123' },
    });
    const customerToken = customerLogin.data?.token;
    check(
      'Demo customer login',
      customerLogin.status === 200 && Boolean(customerToken) && customerLogin.data?.user?.email === 'ananya@thanima.in',
      JSON.stringify(customerLogin.data?.message)
    );

    const badLogin = await api('POST', '/api/auth/login', {
      body: { email: 'admin@thanima.in', password: 'wrong-password' },
    });
    check('Wrong password is rejected with 401', badLogin.status === 401, `status=${badLogin.status}`);

    tempUserEmail = `smoke_${Date.now()}@thanima.in`;
    const register = await api('POST', '/api/auth/register', {
      body: { name: 'Smoke Tester', email: tempUserEmail, password: 'Smoke@1234', phone: '9847099999' },
    });
    const tempToken = register.data?.token;
    tempUserId = register.data?.user?.id;
    check(
      'Register new customer returns 201 + token',
      register.status === 201 && Boolean(tempToken) && register.data?.user?.role === 'customer',
      JSON.stringify(register.data?.message)
    );
    if (!tempToken) return 1;

    const duplicateRegister = await api('POST', '/api/auth/register', {
      body: { name: 'Smoke Tester', email: tempUserEmail, password: 'Smoke@1234' },
    });
    check('Duplicate registration returns 409', duplicateRegister.status === 409, `status=${duplicateRegister.status}`);

    const me = await api('GET', '/api/auth/me', { token: tempToken });
    check('GET /api/auth/me returns the logged-in user', me.status === 200 && me.data?.user?.email === tempUserEmail);

    const noAuth = await api('GET', '/api/auth/me');
    check('Protected route without token returns 401', noAuth.status === 401, `status=${noAuth.status}`);

    // Wishlist toggle on / off
    const wishOn = await api('POST', `/api/auth/me/wishlist/${sample.id}`, { token: tempToken });
    const wishOff = await api('POST', `/api/auth/me/wishlist/${sample.id}`, { token: tempToken });
    check(
      'Wishlist toggle adds then removes a product',
      wishOn.status === 200 &&
        wishOn.data?.wishlisted === true &&
        wishOn.data?.wishlist?.some((p) => p.id === sample.id || p.slug === sample.slug) &&
        wishOff.status === 200 &&
        wishOff.data?.wishlisted === false,
      JSON.stringify({ on: wishOn.data?.message, off: wishOff.data?.message })
    );

    // Address CRUD
    const addressPayload = {
      label: 'Home',
      fullName: 'Smoke Tester',
      phone: '9847099999',
      line1: '12/34 Marine Drive',
      line2: 'Near Boat Jetty',
      city: 'Kochi',
      state: 'Kerala',
      pincode: '682031',
      isDefault: true,
    };
    const addrAdd = await api('POST', '/api/auth/me/address', { token: tempToken, body: addressPayload });
    const addrId = addrAdd.data?.addresses?.[0]?.id;
    check('POST /api/auth/me/address creates an address', addrAdd.status === 201 && Boolean(addrId));

    const addrUpdate = await api('PUT', `/api/auth/me/address/${addrId}`, {
      token: tempToken,
      body: { city: 'Thiruvananthapuram', isDefault: true },
    });
    check(
      'PUT /api/auth/me/address/:id updates an address',
      addrUpdate.status === 200 && addrUpdate.data?.addresses?.[0]?.city === 'Thiruvananthapuram',
      JSON.stringify(addrUpdate.data?.message)
    );

    const addrDelete = await api('DELETE', `/api/auth/me/address/${addrId}`, { token: tempToken });
    check(
      'DELETE /api/auth/me/address/:id removes the address',
      addrDelete.status === 200 && addrDelete.data?.addresses?.length === 0,
      JSON.stringify(addrDelete.data?.message)
    );

    /* ------------------------------ Reviews ---------------------------- */
    console.log('\nReviews');
    const ratingSnapshot = { rating: sample.rating, reviewCount: sample.reviewCount };
    const reviewCreate = await api('POST', `/api/products/${sample.id}/reviews`, {
      token: tempToken,
      body: { rating: 5, comment: 'Smoke test review — the tissue drape is gorgeous.' },
    });
    check(
      'POST /api/products/:id/reviews creates a review and updates product rating',
      reviewCreate.status === 201 &&
        reviewCreate.data?.review?.authorName === 'Smoke Tester' &&
        reviewCreate.data?.product?.reviewCount === ratingSnapshot.reviewCount + 1,
      JSON.stringify(reviewCreate.data?.message)
    );

    const dupReview = await api('POST', `/api/products/${sample.id}/reviews`, {
      token: tempToken,
      body: { rating: 4, comment: 'Second review from the same account.' },
    });
    check('Duplicate review from same user returns 409', dupReview.status === 409, `status=${dupReview.status}`);

    const badReview = await api('POST', `/api/products/${sample.id}/reviews`, {
      token: tempToken,
      body: { rating: 9, comment: 'Out of range rating' },
    });
    check('Invalid review rating returns 400', badReview.status === 400, `status=${badReview.status}`);

    /* ------------------------------- Orders ---------------------------- */
    console.log('\nOrders (server-side pricing & stock)');
    const stockBefore = sample.stockCount;
    const shippingAddress = {
      fullName: 'Smoke Tester',
      phone: '9847099999',
      line1: '12/34 Marine Drive',
      city: 'Kochi',
      state: 'Kerala',
      pincode: '682031',
    };

    const tamperedOrder = await api('POST', '/api/orders', {
      token: tempToken,
      body: {
        items: [
          {
            productId: sample.id,
            quantity: 2,
            size: sample.sizes[0],
            color: sample.colors?.[0]?.name || '',
            price: 1, // must be ignored
            unitPrice: 0,
          },
        ],
        shippingAddress,
        paymentMethod: 'COD',
      },
    });
    const order = tamperedOrder.data?.order;
    const expectedSubtotal = sample.price * 2;
    const expectedShipping = expectedSubtotal >= 2999 ? 0 : 149;
    check(
      'POST /api/orders ignores client prices and computes totals from DB',
      tamperedOrder.status === 201 &&
        order?.items?.[0]?.price === sample.price &&
        order?.subtotal === expectedSubtotal &&
        order?.shippingFee === expectedShipping &&
        order?.total === expectedSubtotal + expectedShipping &&
        order?.paymentStatus === 'Pending' &&
        typeof order?.orderNumber === 'string' &&
        order.orderNumber.startsWith('THN-'),
      JSON.stringify({ status: tamperedOrder.status, message: tamperedOrder.data?.message, order })
    );

    const afterOrderProduct = await Product.findById(sample.id);
    check(
      'Order decrements product stockCount by purchased quantity',
      Boolean(afterOrderProduct) && afterOrderProduct.stockCount === stockBefore - 2,
      `before=${stockBefore} after=${afterOrderProduct?.stockCount}`
    );

    const tooMany = await api('POST', '/api/orders', {
      token: tempToken,
      body: {
        items: [
          { productId: sample.id, quantity: 10, size: sample.sizes[0] },
          { productId: sample.id, quantity: 10, size: sample.sizes[0] },
        ],
        shippingAddress,
        paymentMethod: 'COD',
      },
    });
    check(
      'Order exceeding available stock returns 409',
      tooMany.status === 409,
      `status=${tooMany.status} message=${tooMany.data?.message}`
    );

    const badPayment = await api('POST', '/api/orders', {
      token: tempToken,
      body: {
        items: [{ productId: sample.id, quantity: 1, size: sample.sizes[0] }],
        shippingAddress,
        paymentMethod: 'Bitcoin',
      },
    });
    check('Unsupported payment method returns 400', badPayment.status === 400, `status=${badPayment.status}`);

    const badAddress = await api('POST', '/api/orders', {
      token: tempToken,
      body: {
        items: [{ productId: sample.id, quantity: 1, size: sample.sizes[0] }],
        shippingAddress: { ...shippingAddress, pincode: '12' },
        paymentMethod: 'UPI',
      },
    });
    check('Invalid shipping pincode returns 400', badAddress.status === 400, `status=${badAddress.status}`);

    if (order?.id) {
      const myOrders = await api('GET', '/api/orders/my', { token: tempToken });
      check(
        'GET /api/orders/my lists the customer order',
        myOrders.status === 200 && (myOrders.data?.orders || []).some((o) => o.id === order.id)
      );

      const ownOrder = await api('GET', `/api/orders/${order.id}`, { token: tempToken });
      check('Owner can GET /api/orders/:id', ownOrder.status === 200 && ownOrder.data?.order?.id === order.id);

      const otherOrder = await api('GET', `/api/orders/${order.id}`, { token: customerToken });
      check('Another customer gets 403 on someone else’s order', otherOrder.status === 403, `status=${otherOrder.status}`);

      const customerAll = await api('GET', '/api/orders', { token: customerToken });
      check('Customer cannot list all orders (403)', customerAll.status === 403, `status=${customerAll.status}`);

      const adminOrders = await api('GET', '/api/orders', { token: adminToken });
      check(
        'Admin can list all orders',
        adminOrders.status === 200 && (adminOrders.data?.orders || []).some((o) => o.id === order.id)
      );

      const customerPatch = await api('PATCH', `/api/orders/${order.id}/status`, {
        token: customerToken,
        body: { orderStatus: 'Shipped' },
      });
      check('Customer cannot update order status (403)', customerPatch.status === 403, `status=${customerPatch.status}`);

      const ship = await api('PATCH', `/api/orders/${order.id}/status`, {
        token: adminToken,
        body: { orderStatus: 'Shipped' },
      });
      check('Admin can move order to Shipped', ship.status === 200 && ship.data?.order?.orderStatus === 'Shipped');

      const cancel = await api('PATCH', `/api/orders/${order.id}/status`, {
        token: adminToken,
        body: { orderStatus: 'Cancelled' },
      });
      const restoredProduct = await Product.findById(sample.id);
      check(
        'Cancelling an order restores stock',
        cancel.status === 200 &&
          cancel.data?.order?.orderStatus === 'Cancelled' &&
          restoredProduct?.stockCount === stockBefore,
        `stock=${restoredProduct?.stockCount} expected=${stockBefore}`
      );

      const reopen = await api('PATCH', `/api/orders/${order.id}/status`, {
        token: adminToken,
        body: { orderStatus: 'Placed' },
      });
      check('Reopening a cancelled order is rejected (400)', reopen.status === 400, `status=${reopen.status}`);
    }

    /* --------------------------- Admin products ------------------------ */
    console.log('\nAdmin product management');
    const forbiddenCreate = await api('POST', '/api/products', {
      token: customerToken,
      body: {
        name: 'Unauthorised Saree',
        category: 'kasavu-sarees',
        price: 2000,
        image: 'https://example.com/saree.png',
        description: 'This request should be blocked by adminOnly middleware.',
      },
    });
    check('Customer cannot create products (403)', forbiddenCreate.status === 403, `status=${forbiddenCreate.status}`);

    const created = await api('POST', '/api/products', {
      token: adminToken,
      body: {
        name: 'Smoke Test Heritage Saree',
        shortName: 'Smoke Saree',
        slug: `smoke-test-saree-${Date.now()}`,
        category: 'kasavu-sarees',
        price: 2499,
        compareAtPrice: 2999,
        stockCount: 5,
        image: 'https://example.com/smoke-saree.png',
        hoverImage: 'https://example.com/smoke-saree-hover.png',
        description: 'Temporary saree created by the API smoke test and removed afterwards.',
        fabric: 'Handloom Cotton',
        weaveOrigin: 'Balaramapuram, Kerala',
      },
    });
    tempProductId = created.data?.product?.id;
    check(
      'Admin can create a product (201)',
      created.status === 201 &&
        Boolean(tempProductId) &&
        created.data?.product?.categoryLabel === 'Kasavu Sarees' &&
        created.data?.product?.inStock === true,
      JSON.stringify(created.data?.message)
    );

    if (tempProductId) {
      const updated = await api('PUT', `/api/products/${tempProductId}`, {
        token: adminToken,
        body: { price: 2299, stockCount: 0 },
      });
      check(
        'Admin PUT updates price and auto-sets inStock=false when stock hits 0',
        updated.status === 200 &&
          updated.data?.product?.price === 2299 &&
          updated.data?.product?.stockCount === 0 &&
          updated.data?.product?.inStock === false,
        JSON.stringify(updated.data?.message)
      );

      const deleted = await api('DELETE', `/api/products/${tempProductId}`, { token: adminToken });
      if (deleted.status === 200) tempProductId = null;
      check('Admin can delete a product', deleted.status === 200, `status=${deleted.status}`);

      const gone = await api('GET', `/api/products/${created.data.product.slug}`);
      check('Deleted product slug returns 404', gone.status === 404, `status=${gone.status}`);
    }

    return results.every((r) => r.pass) ? 0 : 1;
  } finally {
    /* ----------------------------- Cleanup ----------------------------- */
    try {
      if (tempUserId) {
        await Review.deleteMany({ userId: tempUserId });
        await Order.deleteMany({ userId: tempUserId });
      }
      if (tempUserEmail) {
        await User.deleteMany({ email: tempUserEmail });
      }
      if (tempProductId) {
        await Product.deleteOne({ _id: tempProductId });
      }
      // Reload seed-consistent rating for the sample product if we added a review.
      const sampleSlug = 'rose-gold-tissue-kasavu-saree';
      const seededReviewCount = await Review.countDocuments({
        productId: (await Product.findOne({ slug: sampleSlug }))?._id,
      });
      const prod = await Product.findOne({ slug: sampleSlug });
      if (prod && seededReviewCount > 0 && prod.reviewCount > seededReviewCount) {
        const seededReviews = await Review.find({ productId: prod._id });
        const avg = seededReviews.reduce((sum, r) => sum + r.rating, 0) / seededReviews.length;
        prod.rating = Math.round(avg * 10) / 10;
        prod.reviewCount = seededReviews.length;
        await prod.save();
      }
    } catch (err) {
      console.error('[test:api] Cleanup warning:', err.message);
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();

    const passed = results.filter((r) => r.pass).length;
    const failed = results.length - passed;
    console.log(`\n[test:api] ${passed} passed, ${failed} failed, ${results.length} total.`);
  }
}

run()
  .then((code) => {
    process.exitCode = code;
    // Ensure no lingering handles from mongoose timers keep the process alive.
    setTimeout(() => process.exit(code), 300).unref();
  })
  .catch((err) => {
    console.error('[test:api] Unexpected failure:', err);
    process.exit(1);
  });
