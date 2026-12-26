import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Heart, LogOut, MapPin, Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, formatDate, formatINR } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import ProductCard from '../components/ProductCard.jsx';

const TABS = [
  { id: 'orders', label: 'My Orders', icon: Package },
  { id: 'wishlist', label: 'Wishlist', icon: Heart },
  { id: 'addresses', label: 'Addresses', icon: MapPin },
];

const EMPTY_ADDRESS = {
  label: 'Home',
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: 'Kerala',
  pincode: '',
  isDefault: false,
};

function statusClass(status = '') {
  return `status-badge status-${status.toLowerCase()}`;
}

export default function AccountPage() {
  const { user, logout, refreshUser, wishlist, addresses } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const tab = TABS.some((item) => item.id === rawTab) ? rawTab : 'orders';
  const highlight = searchParams.get('highlight') || '';

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [ordersReloadKey, setOrdersReloadKey] = useState(0);

  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS);
  const [addressError, setAddressError] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);
  const [busyAddressId, setBusyAddressId] = useState('');
  const [editingAddressId, setEditingAddressId] = useState(null);
  const addressFormRef = useRef(null);
  const shouldScrollToAddressForm = useRef(false);

  const setTab = (nextTab) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextTab === 'orders') next.delete('tab');
        else next.set('tab', nextTab);
        next.delete('highlight');
        return next;
      },
      { replace: true }
    );
  };

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    setOrdersError('');
    try {
      const data = await api.get('/orders/my');
      setOrders(data.orders || []);
    } catch (err) {
      setOrdersError(err.message || 'We could not load your orders right now.');
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders, ordersReloadKey]);

  useEffect(() => {
    if (showAddressForm && shouldScrollToAddressForm.current) {
      shouldScrollToAddressForm.current = false;
      addressFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [showAddressForm, editingAddressId]);

  const handleLogout = () => {
    logout();
    toast.info('You have been signed out. See you soon!');
    navigate('/');
  };

  /* ------------------------------ Addresses ---------------------------- */
  const handleAddressChange = (event) => {
    const { name, value, type, checked } = event.target;
    setAddressForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const resetAddressForm = () => {
    setAddressForm({ ...EMPTY_ADDRESS, fullName: user?.name || '', phone: user?.phone || '' });
    setEditingAddressId(null);
    setAddressError('');
  };

  const handleSaveAddress = async (event) => {
    event.preventDefault();
    setAddressError('');
    if (addressForm.fullName.trim().length < 2) return setAddressError('Please enter the full name.');
    if (!/^[0-9+\-\s()]{8,16}$/.test(addressForm.phone.trim())) {
      return setAddressError('Please enter a valid phone number.');
    }
    if (addressForm.line1.trim().length < 3) return setAddressError('Please enter address line 1.');
    if (addressForm.city.trim().length < 2) return setAddressError('Please enter the city.');
    if (!/^\d{6}$/.test(addressForm.pincode.trim())) return setAddressError('Please enter a valid 6-digit PIN code.');

    const wasEditing = Boolean(editingAddressId);
    setSavingAddress(true);
    try {
      const payload = {
        ...addressForm,
        fullName: addressForm.fullName.trim(),
        phone: addressForm.phone.trim(),
        line1: addressForm.line1.trim(),
        line2: addressForm.line2.trim(),
        city: addressForm.city.trim(),
        state: addressForm.state.trim() || 'Kerala',
        pincode: addressForm.pincode.trim(),
        label: addressForm.label.trim() || 'Home',
      };
      if (editingAddressId) {
        await api.put(`/auth/me/address/${editingAddressId}`, payload);
      } else {
        await api.post('/auth/me/address', payload);
      }
      await refreshUser();
      resetAddressForm();
      setShowAddressForm(false);
      toast.success(wasEditing ? 'Address updated.' : 'Address saved.');
    } catch (err) {
      setAddressError(err.message || 'Could not save the address. Please try again.');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleDeleteAddress = async (addressId) => {
    if (!window.confirm('Delete this saved address?')) return;
    setBusyAddressId(addressId);
    try {
      await api.delete(`/auth/me/address/${addressId}`);
      if (editingAddressId === addressId) {
        resetAddressForm();
        setShowAddressForm(false);
      }
      await refreshUser();
      toast.success('Address removed.');
    } catch (err) {
      toast.error(err.message || 'Could not delete the address.');
    } finally {
      setBusyAddressId('');
    }
  };

  const handleMakeDefault = async (addressId) => {
    setBusyAddressId(addressId);
    try {
      await api.put(`/auth/me/address/${addressId}`, { isDefault: true });
      await refreshUser();
      toast.success('Default address updated.');
    } catch (err) {
      toast.error(err.message || 'Could not update the address.');
    } finally {
      setBusyAddressId('');
    }
  };

  const openAddressForm = () => {
    setAddressError('');
    setEditingAddressId(null);
    setAddressForm({
      ...EMPTY_ADDRESS,
      fullName: user?.name || '',
      phone: user?.phone || '',
      isDefault: addresses.length === 0,
    });
    shouldScrollToAddressForm.current = true;
    setShowAddressForm(true);
  };

  const openEditAddressForm = (address) => {
    setAddressError('');
    setEditingAddressId(address.id || address._id);
    setAddressForm({
      label: address.label || 'Home',
      fullName: address.fullName || '',
      phone: address.phone || '',
      line1: address.line1 || '',
      line2: address.line2 || '',
      city: address.city || '',
      state: address.state || 'Kerala',
      pincode: address.pincode || '',
      isDefault: Boolean(address.isDefault),
    });
    shouldScrollToAddressForm.current = true;
    setShowAddressForm(true);
  };

  const firstName = (user?.name || 'Guest').split(' ')[0];
  const wishlistCount = wishlist.length;
  const ordersCount = orders.length;

  return (
    <>
      <section className="page-hero">
        <div className="container account-head">
          <div>
            <span className="eyebrow">My Account</span>
            <h1 className="page-title">Namaskaram, {firstName}</h1>
            <p className="page-sub">
              Manage your orders, wishlist and delivery addresses in one place.{' '}
              {user?.role === 'admin' && (
                <>
                  As an admin, you can also open the <Link to="/admin" style={{ textDecoration: 'underline', fontWeight: 600 }}>Admin Dashboard</Link>.
                </>
              )}
            </p>
          </div>
          <div className="account-head-actions">
            <Link to="/shop" className="btn btn-primary">
              Shop Sarees
            </Link>
            <button type="button" className="btn btn-ghost" onClick={handleLogout}>
              <LogOut size={16} /> Sign Out
            </button>
          </div>
        </div>
      </section>

      <div className="container page-wrap" style={{ paddingTop: 0 }}>
        <div className="account-tabs" role="tablist" aria-label="Account sections">
          {TABS.map((item) => {
            const Icon = item.icon;
            const count = item.id === 'orders' ? ordersCount : item.id === 'wishlist' ? wishlistCount : addresses.length;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={`tab-pill${tab === item.id ? ' active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <Icon size={15} aria-hidden="true" />
                {item.label}
                <span className="pill-count">({count})</span>
              </button>
            );
          })}
        </div>

        {/* ------------------------------- Orders ------------------------------ */}
        {tab === 'orders' && (
          <section aria-label="Order history">
            {highlight && (
              <div className="highlight-banner" role="status">
                <CheckCircle2 size={19} aria-hidden="true" />
                <span>
                  Order <strong>{highlight}</strong> placed successfully. Thank you for shopping with Thanima!
                </span>
              </div>
            )}

            {loadingOrders ? (
              <div className="loader-block" role="status">
                <span className="spinner" aria-hidden="true" /> Loading your orders…
              </div>
            ) : ordersError ? (
              <div className="empty-state">
                <h3>Could not load your orders</h3>
                <p>{ordersError}</p>
                <button type="button" className="btn btn-primary" onClick={() => setOrdersReloadKey((key) => key + 1)}>
                  Try again
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="empty-state">
                <span className="empty-state-icon" aria-hidden="true">
                  <Package size={28} />
                </span>
                <h3>No orders yet</h3>
                <p>When you place your first order, you&apos;ll be able to follow its journey right here.</p>
                <Link to="/shop" className="btn btn-primary">
                  Explore Sarees
                </Link>
              </div>
            ) : (
              <div className="order-list">
                {orders.map((order) => (
                  <article className="order-card" key={order.id || order._id}>
                    <header className="order-card-head">
                      <div>
                        <Link to={`/orders/${order.id || order._id}`} className="order-number">
                          {order.orderNumber}
                        </Link>
                        <div className="order-date">Placed on {formatDate(order.createdAt)}</div>
                      </div>
                      <span className={statusClass(order.orderStatus)}>{order.orderStatus}</span>
                    </header>
                    <div className="order-card-body">
                      <div className="order-items">
                        {order.items.map((item, index) => (
                          <div className="order-item" key={`${item.slug}-${index}`}>
                            <Link to={`/product/${item.slug}`} aria-label={item.name}>
                              <img src={item.image} alt={item.name} />
                            </Link>
                            <div>
                              <Link to={`/product/${item.slug}`}>
                                <div className="order-item-name">{item.name}</div>
                              </Link>
                              <div className="order-item-meta">
                                {item.size}
                                {item.color ? ` · ${item.color}` : ''} · Qty {item.quantity}
                              </div>
                            </div>
                            <span className="order-item-price">{formatINR(item.price * item.quantity)}</span>
                          </div>
                        ))}
                      </div>

                      <div className="order-side">
                        <div>
                          Payment: <strong>{order.paymentMethod}</strong> · {order.paymentStatus}
                        </div>
                        <div>
                          Ship to:{' '}
                          <strong>
                            {order.shippingAddress?.fullName}, {order.shippingAddress?.city}
                          </strong>
                          <br />
                          {order.shippingAddress?.line1}
                          {order.shippingAddress?.line2 ? `, ${order.shippingAddress.line2}` : ''}
                          <br />
                          {order.shippingAddress?.state} — {order.shippingAddress?.pincode}
                          <br />
                          Phone: {order.shippingAddress?.phone}
                        </div>
                        <div className="order-total-row">
                          <span>Order total</span>
                          <strong>{formatINR(order.total)}</strong>
                        </div>
                        <Link
                          to={`/orders/${order.id || order._id}`}
                          className="btn btn-ghost btn-sm"
                          style={{ marginTop: 6, alignSelf: 'flex-start' }}
                        >
                          View Order Details
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ------------------------------ Wishlist ----------------------------- */}
        {tab === 'wishlist' && (
          <section aria-label="Wishlist">
            {wishlist.length === 0 ? (
              <div className="empty-state">
                <span className="empty-state-icon" aria-hidden="true">
                  <Heart size={28} />
                </span>
                <h3>Your wishlist is empty</h3>
                <p>Tap the heart on any saree you love and it will be waiting for you here.</p>
                <Link to="/shop" className="btn btn-primary">
                  Discover Sarees
                </Link>
              </div>
            ) : (
              <div className="product-grid">
                {wishlist.map((product) => (
                  <ProductCard key={product.id || product._id || product} product={product} />
                ))}
              </div>
            )}
          </section>
        )}

        {/* ------------------------------ Addresses ---------------------------- */}
        {tab === 'addresses' && (
          <section aria-label="Saved addresses">
            <div className="admin-toolbar">
              <h2>Saved Addresses</h2>
              {!showAddressForm && (
                <button type="button" className="btn btn-primary" onClick={openAddressForm}>
                  <Plus size={16} /> Add New Address
                </button>
              )}
            </div>

            {addresses.length === 0 && !showAddressForm ? (
              <div className="empty-state">
                <span className="empty-state-icon" aria-hidden="true">
                  <MapPin size={28} />
                </span>
                <h3>No saved addresses yet</h3>
                <p>Save a delivery address to check out faster next time.</p>
                <button type="button" className="btn btn-primary" onClick={openAddressForm}>
                  <Plus size={16} /> Add New Address
                </button>
              </div>
            ) : (
              <div className="address-grid">
                {addresses.map((address) => {
                  const addressId = address.id || address._id;
                  return (
                    <div
                      className={`address-card${address.isDefault ? ' is-default' : ''}`}
                      key={addressId}
                    >
                      <div className="address-card-head">
                        <strong>{address.label || 'Home'}</strong>
                        {address.isDefault && <span className="badge badge-soft">Default</span>}
                      </div>
                      <span>{address.fullName}</span>
                      <span>
                        {address.line1}
                        {address.line2 ? `, ${address.line2}` : ''}
                      </span>
                      <span>
                        {address.city}, {address.state} — {address.pincode}
                      </span>
                      <span>Phone: {address.phone}</span>
                      <div className="address-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => openEditAddressForm(address)}
                          disabled={busyAddressId === addressId}
                        >
                          <Pencil size={14} /> Edit
                        </button>
                        {!address.isDefault && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => handleMakeDefault(addressId)}
                            disabled={busyAddressId === addressId}
                          >
                            Make Default
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteAddress(addressId)}
                          disabled={busyAddressId === addressId}
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {showAddressForm && (
              <form
                className="card"
                onSubmit={handleSaveAddress}
                ref={addressFormRef}
                style={{ scrollMarginTop: 90 }}
                noValidate
              >
                <div className="card-head">
                  <div>
                    <h2>{editingAddressId ? 'Edit Address' : 'Add a New Address'}</h2>
                    <p className="card-lead">
                      {editingAddressId
                        ? 'Update your saved delivery details and save the changes.'
                        : "We'll save this for faster checkout."}
                    </p>
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label htmlFor="addr-label">Address label</label>
                    <input
                      id="addr-label"
                      name="label"
                      className="field-input"
                      placeholder="Home / Work / Parents"
                      value={addressForm.label}
                      onChange={handleAddressChange}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="addr-fullName">Full name</label>
                    <input
                      id="addr-fullName"
                      name="fullName"
                      className="field-input"
                      value={addressForm.fullName}
                      onChange={handleAddressChange}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="addr-phone">Phone number</label>
                    <input
                      id="addr-phone"
                      name="phone"
                      type="tel"
                      className="field-input"
                      value={addressForm.phone}
                      onChange={handleAddressChange}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="addr-city">City / Town</label>
                    <input
                      id="addr-city"
                      name="city"
                      className="field-input"
                      value={addressForm.city}
                      onChange={handleAddressChange}
                      required
                    />
                  </div>
                  <div className="form-field span-2">
                    <label htmlFor="addr-line1">Address line 1</label>
                    <input
                      id="addr-line1"
                      name="line1"
                      className="field-input"
                      placeholder="House / flat number, street"
                      value={addressForm.line1}
                      onChange={handleAddressChange}
                      required
                    />
                  </div>
                  <div className="form-field span-2">
                    <label htmlFor="addr-line2">Address line 2 (optional)</label>
                    <input
                      id="addr-line2"
                      name="line2"
                      className="field-input"
                      placeholder="Landmark, area"
                      value={addressForm.line2}
                      onChange={handleAddressChange}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="addr-state">State</label>
                    <input
                      id="addr-state"
                      name="state"
                      className="field-input"
                      value={addressForm.state}
                      onChange={handleAddressChange}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="addr-pincode">PIN code</label>
                    <input
                      id="addr-pincode"
                      name="pincode"
                      className="field-input"
                      inputMode="numeric"
                      maxLength={6}
                      value={addressForm.pincode}
                      onChange={handleAddressChange}
                      required
                    />
                  </div>
                  <div className="span-2">
                    <label className="check-pill">
                      <input
                        type="checkbox"
                        name="isDefault"
                        checked={addressForm.isDefault}
                        onChange={handleAddressChange}
                      />
                      Set as my default delivery address
                    </label>
                  </div>
                </div>

                {addressError && (
                  <div className="form-error" role="alert" style={{ marginTop: 14 }}>
                    {addressError}
                  </div>
                )}

                <div className="admin-form-actions">
                  <button type="submit" className="btn btn-primary" disabled={savingAddress}>
                    {savingAddress ? (
                      <>
                        <span className="spinner" aria-hidden="true" /> Saving…
                      </>
                    ) : editingAddressId ? (
                      'Save Changes'
                    ) : (
                      'Save Address'
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      resetAddressForm();
                      setShowAddressForm(false);
                    }}
                    disabled={savingAddress}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </div>
    </>
  );
}
