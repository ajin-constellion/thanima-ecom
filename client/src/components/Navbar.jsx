import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Menu, Search, ShieldCheck, ShoppingBag, Sparkles, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

const CATEGORY_LINKS = [
  { label: 'Kasavu Sarees', category: 'kasavu-sarees' },
  { label: 'Kuthampully Silk', category: 'kuthampully-silk' },
  { label: 'Tissue & Mural', category: 'tissue-mural' },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAdmin, wishlistIds } = useAuth();
  const { count, openCart } = useCart();

  const params = new URLSearchParams(location.search);
  const activeCategory = location.pathname === '/shop' ? params.get('category') : null;
  const shopAllActive = location.pathname === '/shop' && !activeCategory;
  const currentPath = `${location.pathname}${location.search}`;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const linkClass = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;

  const handleSearchClick = () => {
    setMobileOpen(false);
    if (location.pathname !== '/shop') navigate('/shop');
  };

  const wishlistTarget = user ? '/account?tab=wishlist' : '/login';

  return (
    <>
      <div className="announcement-bar">
        <div className="container announcement-inner">
          <Sparkles size={13} aria-hidden="true" />
          <span>
            Complimentary shipping across India on orders above <strong>₹2,999</strong>
          </span>
          <span className="announcement-dot announcement-hide-sm" aria-hidden="true">
            •
          </span>
          <span className="announcement-hide-sm">Handwoven in Kerala, delivered with care</span>
        </div>
      </div>

      <header className="navbar">
        <div className="container navbar-inner">
          <Link to="/" className="brand" aria-label="Thanima — home">
            <span className="brand-mark" aria-hidden="true">
              ത
            </span>
            <span className="brand-text">
              <span className="brand-name">Thanima</span>
              <span className="brand-tagline">Draped in Kerala Heritage</span>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Primary">
            <NavLink to="/" end className={linkClass}>
              Home
            </NavLink>
            <Link to="/shop" className={`nav-link${shopAllActive ? ' active' : ''}`}>
              Shop All
            </Link>
            {CATEGORY_LINKS.map((item) => (
              <Link
                key={item.category}
                to={`/shop?category=${item.category}`}
                className={`nav-link${activeCategory === item.category ? ' active' : ''}`}
              >
                {item.label}
              </Link>
            ))}
            <Link to="/#heritage" className={`nav-link${location.hash === '#heritage' ? ' active' : ''}`}>
              Our Heritage
            </Link>
          </nav>

          <div className="nav-actions">
            <Link to="/shop" className="icon-btn" aria-label="Search sarees" onClick={handleSearchClick}>
              <Search size={19} />
            </Link>
            <Link
              to={wishlistTarget}
              state={!user ? { from: currentPath } : undefined}
              className="icon-btn"
              aria-label={`Wishlist${wishlistIds.length ? ` (${wishlistIds.length} items)` : ''}`}
            >
              <Heart size={19} />
              {wishlistIds.length > 0 && <span className="badge-count">{wishlistIds.length}</span>}
            </Link>
            <Link
              to={user ? '/account' : '/login'}
              state={!user ? { from: currentPath } : undefined}
              className="icon-btn"
              aria-label={user ? 'My account' : 'Sign in'}
            >
              <User size={19} />
            </Link>
            {isAdmin && (
              <Link to="/admin" className="icon-btn" aria-label="Admin dashboard" title="Admin dashboard">
                <ShieldCheck size={19} />
              </Link>
            )}
            <button type="button" className="icon-btn" onClick={openCart} aria-label={`Open shopping bag (${count} items)`}>
              <ShoppingBag size={19} />
              {count > 0 && <span className="badge-count">{count}</span>}
            </button>
            <button
              type="button"
              className="icon-btn nav-toggle"
              onClick={() => setMobileOpen((open) => !open)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
            >
              {mobileOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>

        <div id="mobile-menu" className={`mobile-menu${mobileOpen ? ' open' : ''}`}>
          <nav className="mobile-links" aria-label="Mobile">
            <NavLink to="/" end className={linkClass}>
              Home
            </NavLink>
            <Link to="/shop" className={`nav-link${shopAllActive ? ' active' : ''}`}>
              Shop All Sarees
            </Link>
            {CATEGORY_LINKS.map((item) => (
              <Link
                key={item.category}
                to={`/shop?category=${item.category}`}
                className={`nav-link${activeCategory === item.category ? ' active' : ''}`}
              >
                {item.label}
              </Link>
            ))}
            <Link to="/#heritage" className="nav-link">
              Our Heritage
            </Link>
          </nav>
          <div className="mobile-menu-foot">
            <Link to={user ? '/account' : '/login'} className="btn btn-primary btn-sm" state={!user ? { from: currentPath } : undefined}>
              {user ? `Hi, ${user.name.split(' ')[0]}` : 'Sign In'}
            </Link>
            {isAdmin && (
              <Link to="/admin" className="btn btn-secondary btn-sm">
                Admin Dashboard
              </Link>
            )}
            {user && (
              <Link to="/account?tab=wishlist" className="btn btn-ghost btn-sm">
                Wishlist ({wishlistIds.length})
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
