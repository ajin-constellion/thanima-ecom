import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { formatINR } from '../api/client.js';
import { FREE_SHIPPING_THRESHOLD } from '../data/brand.js';
import { lineKey, useCart } from '../context/CartContext.jsx';

export default function CartDrawer() {
  const {
    items,
    count,
    subtotal,
    amountForFreeShipping,
    isOpen,
    closeCart,
    updateQuantity,
    removeItem,
  } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeCart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  const progress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  const goToCheckout = () => {
    closeCart();
    navigate('/checkout');
  };

  return (
    <>
      <div className="drawer-overlay" onClick={closeCart} aria-hidden="true" />
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping bag">
        <header className="drawer-head">
          <h2>
            Your Bag <span>{count} {count === 1 ? 'saree' : 'sarees'}</span>
          </h2>
          <button type="button" className="icon-btn" onClick={closeCart} aria-label="Close shopping bag">
            <X size={20} />
          </button>
        </header>

        {items.length === 0 ? (
          <div className="drawer-body">
            <div className="drawer-empty">
              <span className="drawer-empty-icon">
                <ShoppingBag size={30} />
              </span>
              <h3>Your bag is feeling light</h3>
              <p>Explore handwoven Kasavu, Kuthampully silk and mural sarees to find your next drape.</p>
              <Link to="/shop" className="btn btn-primary" onClick={closeCart}>
                Explore Sarees
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="drawer-body">
              {items.map((item) => {
                const key = lineKey(item);
                const cap = Math.max(1, Number(item.stockCount ?? 10));
                return (
                  <div className="cart-item" key={key}>
                    <Link to={`/product/${item.slug}`} onClick={closeCart} aria-label={item.name}>
                      <img className="cart-item-img" src={item.image} alt={item.name} />
                    </Link>
                    <div className="cart-item-info">
                      <Link to={`/product/${item.slug}`} className="cart-item-name" onClick={closeCart}>
                        {item.name}
                      </Link>
                      <span className="cart-item-meta">
                        {item.size}
                        {item.color ? ` · ${item.color}` : ''}
                      </span>
                      <span className="cart-item-price">{formatINR(item.price)}</span>
                      <div className="qty-stepper sm" aria-label={`Quantity for ${item.name}`}>
                        <button
                          type="button"
                          onClick={() => updateQuantity(key, item.quantity - 1)}
                          aria-label="Decrease quantity"
                        >
                          <Minus size={13} />
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(key, item.quantity + 1)}
                          disabled={item.quantity >= cap}
                          aria-label="Increase quantity"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    </div>
                    <div className="cart-item-side">
                      <button
                        type="button"
                        className="cart-remove"
                        onClick={() => removeItem(key)}
                        aria-label={`Remove ${item.name} from bag`}
                      >
                        <Trash2 size={16} />
                      </button>
                      <strong className="cart-item-price" style={{ marginTop: 'auto' }}>
                        {formatINR(item.price * item.quantity)}
                      </strong>
                    </div>
                  </div>
                );
              })}
            </div>

            <footer className="drawer-foot">
              <div className="ship-progress">
                {amountForFreeShipping > 0 ? (
                  <span>
                    Add <strong>{formatINR(amountForFreeShipping)}</strong> more for complimentary shipping
                  </span>
                ) : (
                  <span>
                    <strong>You&apos;ve unlocked complimentary shipping!</strong>
                  </span>
                )}
                <div className="progress-track" aria-hidden="true">
                  <span style={{ width: `${items.length ? progress : 0}%` }} />
                </div>
              </div>

              <div className="summary-row">
                <span>Subtotal</span>
                <strong>{formatINR(subtotal)}</strong>
              </div>
              <p className="drawer-note">Shipping &amp; taxes are confirmed at checkout.</p>
              <button type="button" className="btn btn-primary btn-block btn-lg" onClick={goToCheckout}>
                Proceed to Checkout
                <ArrowRight size={17} />
              </button>
              <button type="button" className="btn btn-ghost btn-block" onClick={closeCart}>
                Continue Shopping
              </button>
              <div className="secure-note">
                <ShieldCheck size={13} aria-hidden="true" /> Secure checkout · UPI, Cards &amp; COD
              </div>
              <span className="sr-only">
                <Truck aria-hidden="true" /> Free shipping over {formatINR(FREE_SHIPPING_THRESHOLD)}
              </span>
            </footer>
          </>
        )}
      </aside>
    </>
  );
}
