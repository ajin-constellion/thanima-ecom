import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Truck,
} from 'lucide-react';
import { api, formatINR } from '../api/client.js';
import { FREE_SHIPPING_THRESHOLD } from '../data/brand.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../components/Toast.jsx';

const PAYMENT_METHODS = [
  {
    id: 'UPI',
    title: 'UPI',
    description: 'Google Pay, PhonePe, Paytm or any UPI app',
    icon: Smartphone,
  },
  {
    id: 'Card',
    title: 'Credit / Debit Card',
    description: 'Visa, Mastercard, RuPay & more',
    icon: CreditCard,
  },
  {
    id: 'COD',
    title: 'Cash on Delivery',
    description: 'Pay in cash when your saree arrives',
    icon: Banknote,
  },
];

const EMPTY_FORM = {
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: 'Kerala',
  pincode: '',
};

export default function CheckoutPage() {
  const { user, addresses } = useAuth();
  const { items, subtotal, shippingFee, total, amountForFreeShipping, clearCart } = useCart();
  const { toast } = useToast();

  const [form, setForm] = useState(EMPTY_FORM);
  const [payment, setPayment] = useState('UPI');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);

  // Prefill from the default saved address (or account details).
  useEffect(() => {
    const defaultAddress = addresses.find((address) => address.isDefault) || addresses[0];
    if (defaultAddress) {
      setForm({
        fullName: defaultAddress.fullName || user?.name || '',
        phone: defaultAddress.phone || user?.phone || '',
        line1: defaultAddress.line1 || '',
        line2: defaultAddress.line2 || '',
        city: defaultAddress.city || '',
        state: defaultAddress.state || 'Kerala',
        pincode: defaultAddress.pincode || '',
      });
    } else {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName || user?.name || '',
        phone: prev.phone || user?.phone || '',
      }));
    }
  }, [addresses, user]);

  const useSavedAddress = (address) => {
    setForm({
      fullName: address.fullName || user?.name || '',
      phone: address.phone || '',
      line1: address.line1 || '',
      line2: address.line2 || '',
      city: address.city || '',
      state: address.state || 'Kerala',
      pincode: address.pincode || '',
    });
    setError('');
    toast.info(`Using your ${address.label || 'saved'} address.`);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const validate = () => {
    if (form.fullName.trim().length < 2) return 'Please enter the full name for delivery.';
    if (!/^[0-9+\-\s()]{8,16}$/.test(form.phone.trim())) return 'Please enter a valid phone number.';
    if (form.line1.trim().length < 3) return 'Please enter your street address.';
    if (form.city.trim().length < 2) return 'Please enter your city.';
    if (form.state.trim().length < 2) return 'Please enter your state.';
    if (!/^\d{6}$/.test(form.pincode.trim())) return 'Please enter a valid 6-digit PIN code.';
    return '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    setPlacing(true);
    try {
      const data = await api.post('/orders', {
        items: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          size: item.size,
          color: item.color,
        })),
        shippingAddress: {
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          line1: form.line1.trim(),
          line2: form.line2.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          pincode: form.pincode.trim(),
        },
        paymentMethod: payment,
      });
      setPlacedOrder(data.order);
      clearCart();
      toast.success('Order placed successfully!');
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err.message || 'We could not place your order. Please try again.');
      toast.error(err.message || 'Order could not be placed.');
    } finally {
      setPlacing(false);
    }
  };

  /* --------------------------- Success screen -------------------------- */
  if (placedOrder) {
    return (
      <div className="page-wrap">
        <div className="container">
          <div className="order-success">
            <span className="order-success-icon" aria-hidden="true">
              <CheckCircle2 size={40} />
            </span>
            <h1>Thank you — your order is placed!</h1>
            <p>
              We&apos;ve received your order. Our team will wrap your saree in breathable muslin and dispatch it
              within 48 hours.
            </p>
            <div className="order-success-meta">
              <div>
                Order Number
                <strong>{placedOrder.orderNumber}</strong>
              </div>
              <div>
                Order Total
                <strong>{formatINR(placedOrder.total)}</strong>
              </div>
              <div>
                Payment
                <strong>
                  {placedOrder.paymentMethod} · {placedOrder.paymentStatus}
                </strong>
              </div>
            </div>
            <div className="hero-cta" style={{ justifyContent: 'center' }}>
              <Link
                to={`/account?tab=orders&highlight=${encodeURIComponent(placedOrder.orderNumber)}`}
                className="btn btn-primary btn-lg"
              >
                View My Orders
              </Link>
              <Link to="/shop" className="btn btn-secondary btn-lg">
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ----------------------------- Empty bag ----------------------------- */
  if (items.length === 0) {
    return (
      <div className="page-wrap">
        <div className="container">
          <div className="empty-state" style={{ marginTop: 36 }}>
            <span className="empty-state-icon" aria-hidden="true">
              <ShoppingBag size={28} />
            </span>
            <h3>Your bag is empty</h3>
            <p>Add a handwoven saree to your bag before heading to checkout.</p>
            <Link to="/shop" className="btn btn-primary">
              Explore Sarees
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">Secure Checkout</span>
          <h1 className="page-title">Complete your order</h1>
          <p className="page-sub">
            Enter your shipping details and choose how you&apos;d like to pay. Your saree will be reserved as soon
            as the order is confirmed.
          </p>
        </div>
      </section>

      <section className="section shop-section">
        <div className="container">
          <form className="checkout-grid" onSubmit={handleSubmit} noValidate>
            <div className="checkout-main">
              {/* Shipping address */}
              <section className="card">
                <div className="card-head">
                  <div>
                    <h2>Shipping Address</h2>
                    <p className="card-lead">Where should we send your saree?</p>
                  </div>
                </div>

                {addresses.length > 0 && (
                  <div className="saved-addresses">
                    {addresses.map((address) => (
                      <button
                        key={address.id || address._id}
                        type="button"
                        className="saved-address-chip"
                        onClick={() => useSavedAddress(address)}
                      >
                        <CheckCircle2 size={13} aria-hidden="true" />
                        Use {address.label || 'saved'}: {address.city}
                        {address.isDefault ? ' (default)' : ''}
                      </button>
                    ))}
                  </div>
                )}

                <div className="form-grid" style={{ marginTop: 8 }}>
                  <div className="form-field">
                    <label htmlFor="fullName">Full name</label>
                    <input
                      id="fullName"
                      name="fullName"
                      className="field-input"
                      autoComplete="name"
                      placeholder="e.g. Ananya Menon"
                      value={form.fullName}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="phone">Phone number</label>
                    <input
                      id="phone"
                      name="phone"
                      type="tel"
                      className="field-input"
                      autoComplete="tel"
                      placeholder="10-digit mobile number"
                      value={form.phone}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div className="form-field span-2">
                    <label htmlFor="line1">Address line 1</label>
                    <input
                      id="line1"
                      name="line1"
                      className="field-input"
                      autoComplete="address-line1"
                      placeholder="House / flat number, street"
                      value={form.line1}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div className="form-field span-2">
                    <label htmlFor="line2">Address line 2 (optional)</label>
                    <input
                      id="line2"
                      name="line2"
                      className="field-input"
                      autoComplete="address-line2"
                      placeholder="Landmark, area"
                      value={form.line2}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="city">City / Town</label>
                    <input
                      id="city"
                      name="city"
                      className="field-input"
                      autoComplete="address-level2"
                      placeholder="e.g. Kochi"
                      value={form.city}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="state">State</label>
                    <input
                      id="state"
                      name="state"
                      className="field-input"
                      autoComplete="address-level1"
                      placeholder="Kerala"
                      value={form.state}
                      onChange={handleChange}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="pincode">PIN code</label>
                    <input
                      id="pincode"
                      name="pincode"
                      className="field-input"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      maxLength={6}
                      placeholder="6-digit PIN code"
                      value={form.pincode}
                      onChange={handleChange}
                      required
                    />
                  </div>
                </div>
              </section>

              {/* Payment method */}
              <section className="card">
                <div className="card-head">
                  <div>
                    <h2>Payment Method</h2>
                    <p className="card-lead">Choose how you would like to pay.</p>
                  </div>
                </div>

                <div className="payment-options" role="radiogroup" aria-label="Payment method">
                  {PAYMENT_METHODS.map((method) => {
                    const Icon = method.icon;
                    return (
                      <label
                        key={method.id}
                        className={`payment-option${payment === method.id ? ' active' : ''}`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={method.id}
                          checked={payment === method.id}
                          onChange={() => setPayment(method.id)}
                        />
                        <span className="payment-option-head">
                          <strong>{method.title}</strong>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                            <Icon size={19} aria-hidden="true" />
                            <span className="payment-radio" aria-hidden="true" />
                          </span>
                        </span>
                        <p>{method.description}</p>
                      </label>
                    );
                  })}
                </div>

                <div className="payment-note">
                  This is a demo store. UPI and Card payments are simulated and marked as Paid instantly. Cash on
                  Delivery orders stay marked Pending until you pay at your doorstep.
                </div>
              </section>
            </div>

            {/* Order summary */}
            <aside className="checkout-summary card">
              <div className="card-head" style={{ marginBottom: 4 }}>
                <h2>Order Summary</h2>
                <span className="badge badge-soft">
                  {items.reduce((sum, item) => sum + item.quantity, 0)}{' '}
                  {items.reduce((sum, item) => sum + item.quantity, 0) === 1 ? 'item' : 'items'}
                </span>
              </div>

              <div className="summary-items">
                {items.map((item) => (
                  <div className="summary-item" key={`${item.productId}-${item.size}-${item.color}`}>
                    <img src={item.image} alt={item.name} />
                    <div>
                      <div className="summary-item-name">{item.name}</div>
                      <div className="summary-item-meta">
                        {item.size}
                        {item.color ? ` · ${item.color}` : ''} · Qty {item.quantity}
                      </div>
                    </div>
                    <span className="summary-item-price">{formatINR(item.price * item.quantity)}</span>
                  </div>
                ))}
              </div>

              <hr className="divider" />

              <div className="summary-row">
                <span>Subtotal</span>
                <strong>{formatINR(subtotal)}</strong>
              </div>
              <div className="summary-row">
                <span>Shipping</span>
                <strong>{shippingFee === 0 ? 'Free' : formatINR(shippingFee)}</strong>
              </div>
              {amountForFreeShipping > 0 ? (
                <p className="free-ship-note" style={{ color: 'var(--accent-saddle)' }}>
                  Add {formatINR(amountForFreeShipping)} more for free shipping (orders above{' '}
                  {formatINR(FREE_SHIPPING_THRESHOLD)}).
                </p>
              ) : (
                <p className="free-ship-note">
                  <Truck size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                  You&apos;ve unlocked complimentary shipping.
                </p>
              )}
              <div className="summary-row total">
                <span>Total</span>
                <strong>{formatINR(total)}</strong>
              </div>

              {error && (
                <div className="form-error" role="alert">
                  {error}
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={placing}>
                {placing ? (
                  <>
                    <span className="spinner" aria-hidden="true" /> Placing your order…
                  </>
                ) : (
                  <>
                    <ShieldCheck size={18} aria-hidden="true" /> Place Order · {formatINR(total)}
                  </>
                )}
              </button>
              <div className="secure-note">
                <ShieldCheck size={13} aria-hidden="true" /> Secure checkout · Your details are encrypted
              </div>
            </aside>
          </form>
        </div>
      </section>
    </>
  );
}
