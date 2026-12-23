import express from 'express';
import Product from '../models/Product.js';
import Order, { ORDER_STATUSES, PAYMENT_METHODS } from '../models/Order.js';
import { adminOnly, protect } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { computeShippingFee, isValidId, roundMoney } from '../utils/helpers.js';

const router = express.Router();

const SHIPPING_FIELDS = ['fullName', 'phone', 'line1', 'line2', 'city', 'state', 'pincode'];

function cleanShippingAddress(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const address = {};
  for (const field of SHIPPING_FIELDS) {
    address[field] = typeof source[field] === 'string' ? source[field].trim() : '';
  }
  if (!address.state) address.state = 'Kerala';
  return address;
}

function validateShippingAddress(address) {
  const errors = [];
  if (address.fullName.length < 2) errors.push('full name is required');
  if (!/^[0-9+\-\s()]{8,16}$/.test(address.phone)) errors.push('a valid phone number is required');
  if (address.line1.length < 3) errors.push('address line 1 is required');
  if (address.city.length < 2) errors.push('city is required');
  if (!/^\d{6}$/.test(address.pincode)) errors.push('a valid 6-digit pincode is required');
  if (address.state.length < 2) errors.push('state is required');
  return errors;
}

function generateOrderNumber() {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.floor(100 + Math.random() * 900);
  return `THN-${stamp}-${rand}`;
}

async function restoreStockForOrder(order) {
  for (const item of order.items) {
    await Product.updateOne(
      { _id: item.productId },
      { $inc: { stockCount: item.quantity }, $set: { inStock: true } }
    );
  }
}

/* ------------------------------------------------------------------ */
/* POST /api/orders  (auth)                                            */
/* Prices, stock and totals are ALWAYS computed from MongoDB.          */
/* ------------------------------------------------------------------ */
router.post(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { items: rawItems, shippingAddress: rawAddress, paymentMethod } = req.body || {};

    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      return res.status(400).json({ message: 'Your cart is empty.' });
    }
    if (rawItems.length > 30) {
      return res.status(400).json({ message: 'Too many items in a single order.' });
    }
    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({ message: `paymentMethod must be one of: ${PAYMENT_METHODS.join(', ')}` });
    }

    const shippingAddress = cleanShippingAddress(rawAddress);
    const addressErrors = validateShippingAddress(shippingAddress);
    if (addressErrors.length) {
      return res.status(400).json({ message: `Shipping address: ${addressErrors.join(', ')}.` });
    }

    // 1. Validate requested line items and aggregate quantities per product.
    const requested = [];
    const quantityByProduct = new Map();

    for (const raw of rawItems) {
      const productId = raw && typeof raw.productId === 'string' ? raw.productId.trim() : '';
      const quantity = Number(raw && raw.quantity);
      if (!isValidId(productId)) {
        return res.status(400).json({ message: 'One of the cart items is invalid.' });
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
        return res.status(400).json({ message: 'Each item quantity must be a whole number between 1 and 10.' });
      }
      const size = typeof raw.size === 'string' ? raw.size.trim() : '';
      const color = typeof raw.color === 'string' ? raw.color.trim() : '';
      requested.push({ productId, quantity, size, color });
      quantityByProduct.set(productId, (quantityByProduct.get(productId) || 0) + quantity);
    }

    // 2. Load the authoritative product documents.
    const products = await Product.find({ _id: { $in: [...quantityByProduct.keys()] } });
    const productById = new Map(products.map((p) => [p._id.toString(), p]));

    for (const [productId, totalQuantity] of quantityByProduct.entries()) {
      const product = productById.get(productId);
      if (!product) {
        return res.status(404).json({ message: 'One of the sarees in your cart is no longer available.' });
      }
      if (!product.inStock || product.stockCount <= 0) {
        return res.status(409).json({ message: `"${product.name}" is currently out of stock.` });
      }
      if (product.stockCount < totalQuantity) {
        return res.status(409).json({
          message: `Only ${product.stockCount} unit(s) of "${product.name}" left in stock.`,
        });
      }
    }

    // 3. Build line items using DB prices (client-sent prices are ignored).
    const items = [];
    for (const item of requested) {
      const product = productById.get(item.productId);
      const size = item.size || product.sizes[0] || '5.5m Saree';
      if (Array.isArray(product.sizes) && product.sizes.length && !product.sizes.includes(size)) {
        return res.status(400).json({ message: `Selected length "${size}" is not available for "${product.name}".` });
      }
      let color = item.color;
      if (Array.isArray(product.colors) && product.colors.length) {
        if (!color) color = product.colors[0].name;
        const validColor = product.colors.some((c) => c.name.toLowerCase() === color.toLowerCase());
        if (!validColor) {
          return res.status(400).json({ message: `Selected colour "${color}" is not available for "${product.name}".` });
        }
        color = product.colors.find((c) => c.name.toLowerCase() === color.toLowerCase()).name;
      }
      items.push({
        productId: product._id,
        name: product.name,
        slug: product.slug,
        image: product.image,
        size,
        color,
        price: product.price,
        quantity: item.quantity,
      });
    }

    // 4. Compute totals server-side.
    const subtotal = roundMoney(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
    const shippingFee = computeShippingFee(subtotal);
    const total = roundMoney(subtotal + shippingFee);

    // 5. Atomically decrement stock (with rollback on partial failure).
    const decremented = [];
    try {
      for (const [productId, totalQuantity] of quantityByProduct.entries()) {
        const updated = await Product.findOneAndUpdate(
          { _id: productId, inStock: true, stockCount: { $gte: totalQuantity } },
          { $inc: { stockCount: -totalQuantity } },
          { new: true }
        );
        if (!updated) {
          const conflict = new Error('STOCK_CONFLICT');
          conflict.code = 'STOCK_CONFLICT';
          conflict.productId = productId;
          throw conflict;
        }
        decremented.push({ productId, quantity: totalQuantity });
        if (updated.stockCount <= 0) {
          updated.inStock = false;
          await updated.save();
        }
      }
    } catch (err) {
      for (const done of decremented) {
        await Product.updateOne(
          { _id: done.productId },
          { $inc: { stockCount: done.quantity }, $set: { inStock: true } }
        );
      }
      if (err.code === 'STOCK_CONFLICT') {
        const conflictProduct = productById.get(err.productId);
        return res.status(409).json({
          message: `"${conflictProduct ? conflictProduct.name : 'An item'}" just went out of stock. Please update your cart.`,
        });
      }
      throw err;
    }

    // 6. Create the order; roll back stock if persistence fails.
    let order;
    try {
      order = await Order.create({
        orderNumber: generateOrderNumber(),
        userId: req.user._id,
        items,
        shippingAddress,
        paymentMethod,
        paymentStatus: paymentMethod === 'COD' ? 'Pending' : 'Paid',
        orderStatus: 'Placed',
        subtotal,
        shippingFee,
        total,
      });
    } catch (err) {
      for (const done of decremented) {
        await Product.updateOne(
          { _id: done.productId },
          { $inc: { stockCount: done.quantity }, $set: { inStock: true } }
        );
      }
      throw err;
    }

    return res.status(201).json({ order });
  })
);

/* ------------------------------------------------------------------ */
/* GET /api/orders/my  (auth)                                          */
/* ------------------------------------------------------------------ */
router.get(
  '/my',
  protect,
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ userId: req.user._id }).sort({ createdAt: -1 });
    return res.json({ orders });
  })
);

/* ------------------------------------------------------------------ */
/* GET /api/orders  (admin)                                            */
/* ------------------------------------------------------------------ */
router.get(
  '/',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status) {
      if (!ORDER_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ message: `status must be one of: ${ORDER_STATUSES.join(', ')}` });
      }
      filter.orderStatus = req.query.status;
    }
    const orders = await Order.find(filter).sort({ createdAt: -1 }).populate('userId', 'name email');
    return res.json({ orders });
  })
);

/* ------------------------------------------------------------------ */
/* GET /api/orders/:id  (owner or admin)                               */
/* ------------------------------------------------------------------ */
router.get(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    const isOwner = order.userId.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You do not have permission to view this order.' });
    }
    return res.json({ order });
  })
);

/* ------------------------------------------------------------------ */
/* PATCH /api/orders/:id/status  (admin)                               */
/* ------------------------------------------------------------------ */
router.patch(
  '/:id/status',
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { orderStatus } = req.body || {};

    if (!isValidId(id)) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    if (!ORDER_STATUSES.includes(orderStatus)) {
      return res.status(400).json({ message: `orderStatus must be one of: ${ORDER_STATUSES.join(', ')}` });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    if (order.orderStatus === orderStatus) {
      return res.json({ order });
    }
    if (order.orderStatus === 'Cancelled' && orderStatus !== 'Cancelled') {
      return res.status(400).json({ message: 'Cancelled orders cannot be reopened. Please place a new order.' });
    }

    if (orderStatus === 'Cancelled') {
      await restoreStockForOrder(order);
      if (order.paymentStatus === 'Paid') {
        order.paymentStatus = 'Pending';
      }
    }

    order.orderStatus = orderStatus;
    await order.save();
    return res.json({ order });
  })
);

export default router;
