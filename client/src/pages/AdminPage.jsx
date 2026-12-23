import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { api, formatDate, formatINR } from '../api/client.js';
import { CATEGORY_LABELS } from '../data/brand.js';
import { useToast } from '../components/Toast.jsx';

const ORDER_STATUSES = ['Placed', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];

const EMPTY_PRODUCT = {
  name: '',
  shortName: '',
  slug: '',
  category: 'kasavu-sarees',
  price: '',
  compareAtPrice: '',
  stockCount: '10',
  image: '',
  hoverImage: '',
  fabric: 'Handloom Cotton / Silk-Cotton',
  weaveOrigin: 'Kerala, India',
  description: '',
  isNewArrival: true,
};

export default function AdminPage() {
  const { toast } = useToast();

  const [tab, setTab] = useState('products');

  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState('');

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [productFormError, setProductFormError] = useState('');
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [busyProductId, setBusyProductId] = useState('');
  const [busyOrderId, setBusyOrderId] = useState('');

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    setProductsError('');
    try {
      const data = await api.get('/products?limit=48&sort=newest');
      setProducts(data.products || []);
    } catch (err) {
      setProductsError(err.message || 'Could not load products.');
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    setOrdersError('');
    try {
      const data = await api.get('/orders');
      setOrders(data.orders || []);
    } catch (err) {
      setOrdersError(err.message || 'Could not load orders.');
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
    loadOrders();
  }, [loadProducts, loadOrders]);

  const stats = useMemo(() => {
    const inStock = products.filter((product) => product.inStock).length;
    const activeOrders = orders.filter((order) => order.orderStatus !== 'Cancelled');
    const revenue = activeOrders.reduce((sum, order) => sum + Number(order.total || 0), 0);
    return { inStock, revenue, orders: orders.length };
  }, [products, orders]);

  /* --------------------------- Product handlers -------------------------- */
  const handleFormChange = (event) => {
    const { name, value, type, checked } = event.target;
    setProductForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleCreateProduct = async (event) => {
    event.preventDefault();
    setProductFormError('');

    if (productForm.name.trim().length < 3) return setProductFormError('Product name must be at least 3 characters.');
    const price = Number(productForm.price);
    if (!Number.isFinite(price) || price <= 0) return setProductFormError('Please enter a valid price greater than 0.');
    const stockCount = Number(productForm.stockCount);
    if (!Number.isInteger(stockCount) || stockCount < 0) {
      return setProductFormError('Stock count must be a whole number (0 or more).');
    }
    if (!productForm.image.trim()) return setProductFormError('Please provide a product image URL.');
    if (productForm.description.trim().length < 10) {
      return setProductFormError('Please write a description of at least 10 characters.');
    }
    let compareAtPrice = null;
    if (productForm.compareAtPrice !== '') {
      compareAtPrice = Number(productForm.compareAtPrice);
      if (!Number.isFinite(compareAtPrice) || compareAtPrice < 0) {
        return setProductFormError('Compare-at price must be a non-negative number.');
      }
    }

    setCreatingProduct(true);
    try {
      const data = await api.post('/products', {
        name: productForm.name.trim(),
        shortName: productForm.shortName.trim() || productForm.name.trim(),
        slug: productForm.slug.trim() || undefined,
        category: productForm.category,
        price,
        compareAtPrice,
        stockCount,
        inStock: stockCount > 0,
        image: productForm.image.trim(),
        hoverImage: productForm.hoverImage.trim(),
        fabric: productForm.fabric.trim(),
        weaveOrigin: productForm.weaveOrigin.trim(),
        description: productForm.description.trim(),
        isNewArrival: productForm.isNewArrival,
      });
      setProducts((prev) => [data.product, ...prev]);
      setProductForm(EMPTY_PRODUCT);
      setShowForm(false);
      toast.success(`"${data.product.shortName}" was added to the catalogue.`);
    } catch (err) {
      setProductFormError(err.message || 'Could not create the product.');
    } finally {
      setCreatingProduct(false);
    }
  };

  const handleToggleStock = async (product) => {
    const productId = product.id || product._id;
    setBusyProductId(productId);
    try {
      const nextInStock = !product.inStock;
      const body = nextInStock
        ? { inStock: true, stockCount: Number(product.stockCount) > 0 ? Number(product.stockCount) : 5 }
        : { inStock: false };
      const data = await api.put(`/products/${productId}`, body);
      setProducts((prev) => prev.map((item) => (item.id === productId ? data.product : item)));
      toast.success(
        nextInStock ? `"${product.shortName}" is now available in stock.` : `"${product.shortName}" marked out of stock.`
      );
    } catch (err) {
      toast.error(err.message || 'Could not update stock.');
    } finally {
      setBusyProductId('');
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.name}" from the catalogue? This also removes its reviews.`)) return;
    const productId = product.id || product._id;
    setBusyProductId(productId);
    try {
      await api.delete(`/products/${productId}`);
      setProducts((prev) => prev.filter((item) => (item.id || item._id) !== productId));
      toast.success(`"${product.shortName}" was deleted.`);
    } catch (err) {
      toast.error(err.message || 'Could not delete the product.');
    } finally {
      setBusyProductId('');
    }
  };

  /* ---------------------------- Order handlers --------------------------- */
  const handleStatusChange = async (order, orderStatus) => {
    const orderId = order.id || order._id;
    setBusyOrderId(orderId);
    try {
      const data = await api.patch(`/orders/${orderId}/status`, { orderStatus });
      setOrders((prev) => prev.map((item) => ((item.id || item._id) === orderId ? data.order : item)));
      toast.success(`Order ${order.orderNumber} updated to "${orderStatus}".`);
      if (orderStatus === 'Cancelled') loadProducts();
    } catch (err) {
      toast.error(err.message || 'Could not update the order status.');
    } finally {
      setBusyOrderId('');
    }
  };

  return (
    <>
      <section className="page-hero">
        <div className="container account-head">
          <div>
            <span className="eyebrow">Admin Dashboard</span>
            <h1 className="page-title">Manage the Thanima store</h1>
            <p className="page-sub">
              Add new sarees to the catalogue, manage stock availability and keep customer orders moving.
            </p>
          </div>
          <div className="account-head-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                loadProducts();
                loadOrders();
              }}
            >
              <RefreshCw size={15} /> Refresh Data
            </button>
          </div>
        </div>
      </section>

      <div className="container page-wrap" style={{ paddingTop: 0 }}>
        <div className="admin-stats">
          <div className="stat-card">
            <span>Total Sarees</span>
            <strong>{products.length}</strong>
          </div>
          <div className="stat-card">
            <span>In Stock</span>
            <strong>{stats.inStock}</strong>
          </div>
          <div className="stat-card">
            <span>Total Orders</span>
            <strong>{stats.orders}</strong>
          </div>
          <div className="stat-card">
            <span>Order Value</span>
            <strong>{formatINR(stats.revenue)}</strong>
          </div>
        </div>

        <div className="account-tabs" role="tablist" aria-label="Admin sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'products'}
            className={`tab-pill${tab === 'products' ? ' active' : ''}`}
            onClick={() => setTab('products')}
          >
            Products <span className="pill-count">({products.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'orders'}
            className={`tab-pill${tab === 'orders' ? ' active' : ''}`}
            onClick={() => setTab('orders')}
          >
            Orders <span className="pill-count">({orders.length})</span>
          </button>
        </div>

        {/* ------------------------------ Products ----------------------------- */}
        {tab === 'products' && (
          <section aria-label="Manage products">
            <div className="admin-toolbar">
              <h2>Catalogue</h2>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setShowForm((open) => !open);
                  setProductFormError('');
                }}
              >
                {showForm ? (
                  <>
                    <X size={16} /> Close Form
                  </>
                ) : (
                  <>
                    <Plus size={16} /> Add New Saree
                  </>
                )}
              </button>
            </div>

            {showForm && (
              <form className="card admin-form-card" onSubmit={handleCreateProduct} noValidate>
                <div className="card-head">
                  <div>
                    <h2>Add a New Saree</h2>
                    <p className="card-lead">
                      New sarees appear in the shop immediately. The slug is generated from the name if left blank.
                    </p>
                  </div>
                </div>

                <div className="admin-form-grid">
                  <div className="form-field span-2">
                    <label htmlFor="p-name">Product name</label>
                    <input
                      id="p-name"
                      name="name"
                      className="field-input"
                      placeholder="e.g. Kuthampully Emerald Temple Border Silk Saree"
                      value={productForm.name}
                      onChange={handleFormChange}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="p-shortName">Short name</label>
                    <input
                      id="p-shortName"
                      name="shortName"
                      className="field-input"
                      placeholder="e.g. Emerald Silk Saree"
                      value={productForm.shortName}
                      onChange={handleFormChange}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="p-category">Category</label>
                    <select
                      id="p-category"
                      name="category"
                      className="select-input"
                      style={{ width: '100%', borderRadius: 'var(--radius-sm)' }}
                      value={productForm.category}
                      onChange={handleFormChange}
                    >
                      {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="p-price">Price (₹)</label>
                    <input
                      id="p-price"
                      name="price"
                      type="number"
                      min="0"
                      step="1"
                      className="field-input"
                      placeholder="e.g. 5200"
                      value={productForm.price}
                      onChange={handleFormChange}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="p-compare">Compare-at price (₹, optional)</label>
                    <input
                      id="p-compare"
                      name="compareAtPrice"
                      type="number"
                      min="0"
                      step="1"
                      className="field-input"
                      placeholder="e.g. 5999"
                      value={productForm.compareAtPrice}
                      onChange={handleFormChange}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="p-stock">Stock count</label>
                    <input
                      id="p-stock"
                      name="stockCount"
                      type="number"
                      min="0"
                      step="1"
                      className="field-input"
                      value={productForm.stockCount}
                      onChange={handleFormChange}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="p-fabric">Fabric</label>
                    <input
                      id="p-fabric"
                      name="fabric"
                      className="field-input"
                      value={productForm.fabric}
                      onChange={handleFormChange}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="p-origin">Weave origin</label>
                    <input
                      id="p-origin"
                      name="weaveOrigin"
                      className="field-input"
                      value={productForm.weaveOrigin}
                      onChange={handleFormChange}
                    />
                  </div>
                  <div className="form-field span-2">
                    <label htmlFor="p-image">Image URL</label>
                    <input
                      id="p-image"
                      name="image"
                      type="url"
                      className="field-input"
                      placeholder="https://…"
                      value={productForm.image}
                      onChange={handleFormChange}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="p-hover">Hover image URL (optional)</label>
                    <input
                      id="p-hover"
                      name="hoverImage"
                      type="url"
                      className="field-input"
                      placeholder="https://…"
                      value={productForm.hoverImage}
                      onChange={handleFormChange}
                    />
                  </div>
                  <div className="form-field span-3">
                    <label htmlFor="p-desc">Description</label>
                    <textarea
                      id="p-desc"
                      name="description"
                      className="field-textarea"
                      rows={3}
                      placeholder="Describe the weave, border, pallu and occasion…"
                      value={productForm.description}
                      onChange={handleFormChange}
                      required
                    />
                  </div>
                  <div className="form-field span-2">
                    <label htmlFor="p-slug">Slug (optional)</label>
                    <input
                      id="p-slug"
                      name="slug"
                      className="field-input"
                      placeholder="auto-generated-from-name"
                      value={productForm.slug}
                      onChange={handleFormChange}
                    />
                  </div>
                  <div className="form-field" style={{ justifyContent: 'flex-end' }}>
                    <label className="check-pill" style={{ width: 'fit-content' }}>
                      <input
                        type="checkbox"
                        name="isNewArrival"
                        checked={productForm.isNewArrival}
                        onChange={handleFormChange}
                      />
                      Mark as new arrival
                    </label>
                  </div>
                </div>

                {productFormError && (
                  <div className="form-error" role="alert" style={{ marginTop: 14 }}>
                    {productFormError}
                  </div>
                )}

                <div className="admin-form-actions">
                  <button type="submit" className="btn btn-primary" disabled={creatingProduct}>
                    {creatingProduct ? (
                      <>
                        <span className="spinner" aria-hidden="true" /> Creating…
                      </>
                    ) : (
                      <>
                        <Plus size={16} /> Create Product
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setShowForm(false);
                      setProductForm(EMPTY_PRODUCT);
                      setProductFormError('');
                    }}
                    disabled={creatingProduct}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {loadingProducts ? (
              <div className="loader-block" role="status">
                <span className="spinner" aria-hidden="true" /> Loading catalogue…
              </div>
            ) : productsError ? (
              <div className="empty-state">
                <h3>Could not load the catalogue</h3>
                <p>{productsError}</p>
                <button type="button" className="btn btn-primary" onClick={loadProducts}>
                  Try again
                </button>
              </div>
            ) : products.length === 0 ? (
              <div className="empty-state">
                <h3>No sarees in the catalogue</h3>
                <p>Run the seed script or add your first saree using the form above.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Saree</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product) => {
                      const productId = product.id || product._id;
                      const busy = busyProductId === productId;
                      return (
                        <tr key={productId}>
                          <td>
                            <div className="table-product">
                              <img src={product.image} alt={product.name} loading="lazy" />
                              <div>
                                <strong>{product.shortName || product.name}</strong>
                                <span>{product.slug}</span>
                              </div>
                            </div>
                          </td>
                          <td>{product.categoryLabel}</td>
                          <td>
                            <strong>{formatINR(product.price)}</strong>
                          </td>
                          <td>
                            <span className={`status-badge ${product.inStock ? 'status-delivered' : 'status-cancelled'}`}>
                              {product.inStock ? `In stock · ${product.stockCount}` : 'Out of stock'}
                            </span>
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleToggleStock(product)}
                                disabled={busy}
                              >
                                {product.inStock ? 'Mark Out' : 'Restock'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDeleteProduct(product)}
                                disabled={busy}
                              >
                                <Trash2 size={14} /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ------------------------------- Orders ------------------------------ */}
        {tab === 'orders' && (
          <section aria-label="Manage orders">
            <div className="admin-toolbar">
              <h2>Customer Orders</h2>
            </div>

            {loadingOrders ? (
              <div className="loader-block" role="status">
                <span className="spinner" aria-hidden="true" /> Loading orders…
              </div>
            ) : ordersError ? (
              <div className="empty-state">
                <h3>Could not load orders</h3>
                <p>{ordersError}</p>
                <button type="button" className="btn btn-primary" onClick={loadOrders}>
                  Try again
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="empty-state">
                <h3>No orders yet</h3>
                <p>When customers place orders they will appear here for you to confirm, ship and deliver.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Customer</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Payment</th>
                      <th>Order Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => {
                      const orderId = order.id || order._id;
                      const busy = busyOrderId === orderId;
                      const customer = order.userId && typeof order.userId === 'object' ? order.userId : null;
                      const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
                      return (
                        <tr key={orderId}>
                          <td>
                            <strong>{order.orderNumber}</strong>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {formatDate(order.createdAt)}
                            </div>
                          </td>
                          <td>
                            <div className="admin-order-customer">
                              <strong>{customer?.name || 'Customer'}</strong>
                              <span>{customer?.email || '—'}</span>
                            </div>
                          </td>
                          <td>
                            {itemCount} {itemCount === 1 ? 'item' : 'items'}
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {order.items[0]?.shortName || order.items[0]?.name}
                              {order.items.length > 1 ? ` +${order.items.length - 1} more` : ''}
                            </div>
                          </td>
                          <td>
                            <strong>{formatINR(order.total)}</strong>
                          </td>
                          <td>
                            {order.paymentMethod}
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{order.paymentStatus}</div>
                          </td>
                          <td>
                            <div className="table-actions">
                              <select
                                className="table-select"
                                value={order.orderStatus}
                                onChange={(event) => handleStatusChange(order, event.target.value)}
                                disabled={busy}
                                aria-label={`Update status for order ${order.orderNumber}`}
                              >
                                {ORDER_STATUSES.map((status) => (
                                  <option key={status} value={status}>
                                    {status}
                                  </option>
                                ))}
                              </select>
                              {busy && <span className="spinner" aria-hidden="true" />}
                            </div>
                            {order.orderStatus === 'Delivered' && (
                              <div style={{ fontSize: 11.5, color: 'var(--status-success)', marginTop: 4 }}>
                                <CheckCircle2 size={12} style={{ display: 'inline', verticalAlign: '-2px' }} /> Completed
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}
