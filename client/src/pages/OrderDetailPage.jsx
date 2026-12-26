import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { api, formatDate, formatINR } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

function statusClass(status = '') {
  return `status-badge status-${status.toLowerCase()}`;
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [errorStatus, setErrorStatus] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadOrder = async () => {
      if (!id) {
        if (!cancelled) {
          setOrder(null);
          setErrorStatus(404);
          setError('Order not found.');
          setLoading(false);
        }
        return;
      }
      setLoading(true);
      setError('');
      setErrorStatus(0);
      try {
        const data = await api.get(`/orders/${encodeURIComponent(id)}`);
        if (!cancelled) setOrder(data.order);
      } catch (err) {
        if (!cancelled) {
          setOrder(null);
          setErrorStatus(err.status || 0);
          setError(err.message || 'We could not load this order right now.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadOrder();
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  const backLinks = (
    <>
      <Link to="/account?tab=orders" className="btn btn-primary">
        <ArrowLeft size={16} /> Back to My Orders
      </Link>
      {isAdmin && (
        <Link to="/admin" className="btn btn-ghost">
          Admin Dashboard
        </Link>
      )}
    </>
  );

  if (loading) {
    return (
      <div className="page-wrap">
        <div className="container">
          <div className="loader-block" role="status">
            <span className="spinner" aria-hidden="true" /> Loading your order…
          </div>
        </div>
      </div>
    );
  }

  if (error || !order) {
    const isForbidden = errorStatus === 403;
    const isNotFound = errorStatus === 404;
    const canRetry = !isForbidden && !isNotFound;
    return (
      <div className="page-wrap">
        <div className="container">
          <div className="empty-state" style={{ marginTop: 40 }}>
            <h3>
              {isForbidden
                ? "You can't view this order"
                : isNotFound
                  ? 'Order not found'
                  : 'Something went wrong'}
            </h3>
            <p>{error || 'We could not load this order right now.'}</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              {canRetry && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setReloadKey((key) => key + 1)}
                >
                  <RefreshCw size={15} /> Try again
                </button>
              )}
              {backLinks}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const shippingAddress = order.shippingAddress || {};
  const shippingFee = Number(order.shippingFee) || 0;

  return (
    <div className="page-wrap">
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/account?tab=orders">My Orders</Link>
          <span aria-hidden="true">/</span>
          <span className="current">{order.orderNumber}</span>
        </nav>

        <div className="account-head" style={{ marginBottom: 22, marginTop: 10 }}>
          <div>
            <span className="eyebrow">Order Details</span>
            <h1 className="page-title">{order.orderNumber}</h1>
            <p className="page-sub">Placed on {formatDate(order.createdAt)}</p>
          </div>
          <div className="account-head-actions" style={{ alignItems: 'center' }}>
            <span className={statusClass(order.orderStatus)}>{order.orderStatus}</span>
            {backLinks}
          </div>
        </div>

        <article className="order-card">
          <div className="order-card-body">
            <div className="order-items">
              {order.items.map((item, index) => (
                <div
                  className="order-item"
                  key={`${item.productId}-${item.size}-${item.color}-${index}`}
                >
                  <Link to={`/product/${item.slug}`} aria-label={item.name}>
                    <img src={item.image} alt={item.name} />
                  </Link>
                  <div>
                    <Link to={`/product/${item.slug}`}>
                      <div className="order-item-name">{item.name}</div>
                    </Link>
                    <div className="order-item-meta">
                      Size: {item.size}
                      {item.color ? ` · Colour: ${item.color}` : ''} · Qty: {item.quantity}
                      {item.quantity > 1 ? ` · ${formatINR(item.price)} each` : ''}
                    </div>
                  </div>
                  <span className="order-item-price">{formatINR(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>

            <div className="order-side">
              <div>
                <strong>Payment</strong>
                <br />
                {order.paymentMethod} · {order.paymentStatus}
              </div>

              <div style={{ marginTop: 8 }}>
                <strong>Shipping Address</strong>
                <br />
                {shippingAddress.fullName}
                <br />
                {shippingAddress.line1}
                {shippingAddress.line2 ? `, ${shippingAddress.line2}` : ''}
                <br />
                {shippingAddress.city}, {shippingAddress.state} — {shippingAddress.pincode}
                <br />
                Phone: {shippingAddress.phone}
              </div>

              <div
                style={{
                  marginTop: 8,
                  paddingTop: 8,
                  borderTop: '1px dashed var(--line-warm-strong)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <span>Subtotal</span>
                  <span>{formatINR(order.subtotal)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                  <span>Shipping</span>
                  <span>{shippingFee === 0 ? 'Free' : formatINR(shippingFee)}</span>
                </div>
              </div>

              <div className="order-total-row">
                <span>Total</span>
                <strong>{formatINR(order.total)}</strong>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
