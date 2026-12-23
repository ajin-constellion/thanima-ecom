import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Heart, Plus } from 'lucide-react';
import { formatINR } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from './Toast.jsx';
import Stars from './Stars.jsx';

export default function ProductCard({ product }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isInWishlist, toggleWishlist } = useAuth();
  const { addItem, openCart } = useCart();
  const { toast } = useToast();

  const productId = String(product.id || product._id);
  const wishlisted = isInWishlist(productId);
  const outOfStock = product.inStock === false || Number(product.stockCount) === 0;
  const price = Number(product.price);
  const compareAt = Number(product.compareAtPrice) || 0;
  const discount = compareAt > price ? Math.round((1 - price / compareAt) * 100) : 0;
  const rating = Number(product.rating) || 0;
  const detailsPath = `/product/${product.slug}`;

  const handleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast.info('Please sign in to save sarees to your wishlist.');
      navigate('/login', { state: { from: `${location.pathname}${location.search}` } });
      return;
    }
    try {
      const data = await toggleWishlist(productId);
      toast.success(data.message || 'Wishlist updated.');
    } catch (err) {
      toast.error(err.message || 'Could not update your wishlist.');
    }
  };

  const handleQuickAdd = () => {
    if (outOfStock) return;
    addItem(product, { quantity: 1 });
    toast.success(`${product.shortName || product.name} added to your bag.`);
    openCart();
  };

  return (
    <article className="product-card">
      <Link to={detailsPath} className="product-media" aria-label={`View ${product.name}`}>
        <img className="product-img primary" src={product.image} alt={product.alt || product.name} loading="lazy" />
        {product.hoverImage && (
          <img className="product-img secondary" src={product.hoverImage} alt="" loading="lazy" aria-hidden="true" />
        )}
        <div className="product-badges">
          {outOfStock ? (
            <span className="badge badge-sold">Sold out</span>
          ) : (
            product.isNewArrival && <span className="badge badge-new">New</span>
          )}
          {discount > 0 && <span className="badge badge-sale">{discount}% off</span>}
        </div>
      </Link>

      <button
        type="button"
        className={`wish-btn${wishlisted ? ' active' : ''}`}
        onClick={handleWishlist}
        aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
        aria-pressed={wishlisted}
      >
        <Heart size={17} fill={wishlisted ? 'currentColor' : 'none'} />
      </button>

      <div className="product-info">
        <span className="product-cat">{product.categoryLabel}</span>
        <Link to={detailsPath}>
          <h3 className="product-name">{product.name}</h3>
        </Link>

        {rating > 0 && (
          <div className="product-rating">
            <Stars rating={rating} size={12} />
            <span>
              {rating.toFixed(1)}
              {product.reviewCount ? ` (${product.reviewCount})` : ''}
            </span>
          </div>
        )}

        <div className="product-bottom">
          <div className="product-prices">
            <span className="product-price">{formatINR(price)}</span>
            {discount > 0 && <span className="product-compare">{formatINR(compareAt)}</span>}
          </div>
          <button
            type="button"
            className="quick-add-btn"
            onClick={handleQuickAdd}
            disabled={outOfStock}
            aria-label={outOfStock ? `${product.name} is sold out` : `Add ${product.name} to bag`}
          >
            <Plus size={13} aria-hidden="true" />
            {outOfStock ? 'Sold out' : 'Add'}
          </button>
        </div>

        {Array.isArray(product.colors) && product.colors.length > 0 && (
          <div className="product-colors" aria-label="Available colours">
            {product.colors.slice(0, 4).map((color) => (
              <span
                key={color.name}
                className="color-dot"
                style={{ backgroundColor: color.hex }}
                title={color.name}
                aria-hidden="true"
              />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
