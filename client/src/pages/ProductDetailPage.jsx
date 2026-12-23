import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Heart,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import { api, formatDate, formatINR } from '../api/client.js';
import { FREE_SHIPPING_THRESHOLD } from '../data/brand.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../components/Toast.jsx';
import Stars from '../components/Stars.jsx';
import ProductCard from '../components/ProductCard.jsx';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isInWishlist, toggleWishlist } = useAuth();
  const { addItem, openCart } = useCart();
  const { toast } = useToast();

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [activeImage, setActiveImage] = useState(0);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      setNotFound(false);
      setProduct(null);
      setReviews([]);
      setRelated([]);
      try {
        const data = await api.get(`/products/${encodeURIComponent(slug)}`);
        if (cancelled) return;
        const loaded = data.product;
        setProduct(loaded);
        setReviews(data.reviews || []);
        setActiveImage(0);
        setSelectedColor(loaded.colors?.[0]?.name || '');
        setSelectedSize(loaded.sizes?.[0] || '5.5m Saree');
        setQuantity(1);
        setReviewRating(5);
        setReviewComment('');
        setReviewError('');

        try {
          const rel = await api.get(
            `/products?category=${encodeURIComponent(loaded.category)}&limit=5&sort=featured`
          );
          if (!cancelled) {
            setRelated((rel.products || []).filter((item) => item.slug !== loaded.slug).slice(0, 4));
          }
        } catch {
          /* related products are a nice-to-have */
        }
      } catch (err) {
        if (cancelled) return;
        if (err.status === 404) setNotFound(true);
        else setError(err.message || 'We could not load this saree right now.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, reloadKey]);

  const images = useMemo(() => {
    if (!product) return [];
    return [...new Set([product.image, product.hoverImage].filter(Boolean))];
  }, [product]);

  const productId = product ? String(product.id || product._id) : '';
  const wishlisted = productId ? isInWishlist(productId) : false;
  const outOfStock = product ? product.inStock === false || Number(product.stockCount) === 0 : false;
  const stockCount = Number(product?.stockCount ?? 0);
  const maxQty = Math.max(1, Math.min(10, stockCount || 1));
  const compareAt = Number(product?.compareAtPrice) || 0;
  const price = Number(product?.price) || 0;
  const discount = compareAt > price ? Math.round((1 - price / compareAt) * 100) : 0;
  const rating = Number(product?.rating) || 0;
  const hasReviewed = Boolean(
    user && reviews.some((review) => String(review.userId) === String(user.id))
  );

  const handleWishlist = async () => {
    if (!product) return;
    if (!user) {
      toast.info('Please sign in to save sarees to your wishlist.');
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    try {
      const data = await toggleWishlist(productId);
      toast.success(data.message || 'Wishlist updated.');
    } catch (err) {
      toast.error(err.message || 'Could not update your wishlist.');
    }
  };

  const addToBag = (buyNow = false) => {
    if (!product || outOfStock) return;
    if (quantity > stockCount) {
      toast.error(`Only ${stockCount} unit(s) of this saree are available.`);
      return;
    }
    addItem(product, { size: selectedSize, color: selectedColor, quantity });
    if (buyNow) {
      toast.success(`${product.shortName || product.name} added — let's complete your order.`);
      navigate('/checkout');
    } else {
      toast.success(`${product.shortName || product.name} added to your bag.`);
      openCart();
    }
  };

  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    if (!product) return;
    if (reviewComment.trim().length < 2) {
      setReviewError('Please write a short review before submitting.');
      return;
    }
    setSubmittingReview(true);
    setReviewError('');
    try {
      const data = await api.post(`/products/${product.id}/reviews`, {
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviews((prev) => [data.review, ...prev]);
      setProduct((prev) =>
        prev ? { ...prev, rating: data.product.rating, reviewCount: data.product.reviewCount } : prev
      );
      setReviewComment('');
      setReviewRating(5);
      toast.success('Thank you! Your review has been posted.');
    } catch (err) {
      setReviewError(err.message || 'Could not submit your review. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  /* ----------------------------- Loading ----------------------------- */
  if (loading) {
    return (
      <div className="page-wrap">
        <div className="container">
          <div className="loader-block" role="status">
            <span className="spinner" aria-hidden="true" /> Unfolding the saree…
          </div>
        </div>
      </div>
    );
  }

  /* --------------------------- Not found ----------------------------- */
  if (notFound) {
    return (
      <div className="page-wrap">
        <div className="container">
          <div className="empty-state" style={{ marginTop: 40 }}>
            <h3>We couldn&apos;t find that saree</h3>
            <p>It may have been removed from the collection, or the link might be incorrect.</p>
            <Link to="/shop" className="btn btn-primary">
              <ArrowLeft size={16} /> Back to the Collection
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------ Error ------------------------------ */
  if (error || !product) {
    return (
      <div className="page-wrap">
        <div className="container">
          <div className="empty-state" style={{ marginTop: 40 }}>
            <h3>Something went wrong</h3>
            <p>{error || 'We could not load this saree right now.'}</p>
            <button type="button" className="btn btn-primary" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------ Detail ----------------------------- */
  return (
    <div className="page-wrap">
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link to="/shop">Shop</Link>
          <span aria-hidden="true">/</span>
          <Link to={`/shop?category=${product.category}`}>{product.categoryLabel}</Link>
          <span aria-hidden="true">/</span>
          <span className="current">{product.shortName}</span>
        </nav>

        <div className="pd-grid">
          {/* Gallery */}
          <div className="pd-gallery">
            <div className="pd-main-image">
              <img src={images[activeImage] || product.image} alt={product.alt || product.name} />
            </div>
            {images.length > 1 && (
              <div className="pd-thumbs" role="group" aria-label="Product images">
                {images.map((src, index) => (
                  <button
                    key={src}
                    type="button"
                    className={`pd-thumb${activeImage === index ? ' active' : ''}`}
                    onClick={() => setActiveImage(index)}
                    aria-label={`View image ${index + 1} of ${images.length}`}
                    aria-pressed={activeImage === index}
                  >
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="pd-info">
            <span className="eyebrow">{product.categoryLabel}</span>
            <h1 className="pd-title">{product.name}</h1>

            <div className="pd-meta-row">
              {rating > 0 && (
                <>
                  <Stars rating={rating} size={15} />
                  <span>
                    <span className="rating-text">{rating.toFixed(1)}</span>
                    {product.reviewCount ? ` · ${product.reviewCount} ratings` : ''}
                  </span>
                </>
              )}
              <span className={`stock-pill${outOfStock ? ' out' : ''}`}>
                {outOfStock
                  ? 'Currently sold out'
                  : stockCount <= 5
                    ? `Only ${stockCount} left in stock`
                    : 'In stock — ready to dispatch'}
              </span>
            </div>

            <div className="pd-price-row">
              <span className="pd-price">{formatINR(price)}</span>
              {discount > 0 && (
                <>
                  <span className="pd-compare">{formatINR(compareAt)}</span>
                  <span className="pd-discount">{discount}% off</span>
                </>
              )}
              <span className="pd-tax-note">Inclusive of all taxes</span>
            </div>

            <p className="pd-desc">{product.description}</p>

            <div className="pd-fabric-grid">
              <div className="pd-fabric-card">
                <span>Fabric</span>
                <strong>{product.fabric || 'Handloom'}</strong>
              </div>
              <div className="pd-fabric-card">
                <span>Weave Origin</span>
                <strong>{product.weaveOrigin || 'Kerala, India'}</strong>
              </div>
            </div>

            {Array.isArray(product.colors) && product.colors.length > 0 && (
              <div className="option-group">
                <div className="option-head">
                  Colour: <strong>{selectedColor}</strong>
                </div>
                <div className="swatch-list" role="group" aria-label="Choose colour">
                  {product.colors.map((color) => (
                    <button
                      key={color.name}
                      type="button"
                      className={`swatch-btn${selectedColor === color.name ? ' active' : ''}`}
                      onClick={() => setSelectedColor(color.name)}
                      aria-pressed={selectedColor === color.name}
                    >
                      <span className="color-dot" style={{ backgroundColor: color.hex }} aria-hidden="true" />
                      {color.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(product.sizes) && product.sizes.length > 0 && (
              <div className="option-group">
                <div className="option-head">
                  Length / Size: <strong>{selectedSize}</strong>
                </div>
                <div className="size-list" role="group" aria-label="Choose length">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={`size-btn${selectedSize === size ? ' active' : ''}`}
                      onClick={() => setSelectedSize(size)}
                      aria-pressed={selectedSize === size}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!outOfStock && (
              <div className="option-group">
                <div className="option-head">
                  Quantity: <strong>{quantity}</strong>
                </div>
                <div className="qty-stepper lg" aria-label="Choose quantity">
                  <button
                    type="button"
                    onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                    disabled={quantity <= 1}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={16} />
                  </button>
                  <span aria-live="polite">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((value) => Math.min(maxQty, value + 1))}
                    disabled={quantity >= maxQty}
                    aria-label="Increase quantity"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            )}

            <div className="pd-buy-row">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => addToBag(false)}
                disabled={outOfStock}
              >
                <ShoppingBag size={18} />
                {outOfStock ? 'Sold Out' : 'Add to Cart'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-lg"
                onClick={() => addToBag(true)}
                disabled={outOfStock}
              >
                Buy Now
              </button>
              <button
                type="button"
                className={`pd-wish-btn${wishlisted ? ' active' : ''}`}
                onClick={handleWishlist}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                aria-pressed={wishlisted}
              >
                <Heart size={20} fill={wishlisted ? 'currentColor' : 'none'} />
              </button>
            </div>
            <p className="pd-buy-note">
              Free shipping on orders above {formatINR(FREE_SHIPPING_THRESHOLD)} · Dispatched within 48 hours
            </p>

            <ul className="pd-perks">
              <li>
                <Truck size={17} aria-hidden="true" /> Carefully wrapped and dispatched within 48 hours with live
                tracking
              </li>
              <li>
                <RefreshCw size={17} aria-hidden="true" /> Easy 7-day returns &amp; exchanges on unused sarees
              </li>
              <li>
                <ShieldCheck size={17} aria-hidden="true" /> Secure checkout with UPI, cards or cash on delivery
              </li>
            </ul>
          </div>
        </div>

        {/* Reviews */}
        <section className="pd-reviews" id="reviews">
          <div className="section-head">
            <div className="section-copy">
              <span className="eyebrow">Customer Reviews</span>
              <h2 className="section-title">Loved by our customers</h2>
              <p className="section-sub">
                {reviews.length > 0
                  ? `${reviews.length} ${reviews.length === 1 ? 'review' : 'reviews'} for ${product.shortName}`
                  : `Be the first to review ${product.shortName}.`}
              </p>
            </div>
            {rating > 0 && (
              <div className="product-rating" style={{ fontSize: 14 }}>
                <Stars rating={rating} size={17} />
                <span>
                  {rating.toFixed(1)} / 5 · {product.reviewCount || reviews.length} ratings
                </span>
              </div>
            )}
          </div>

          <div className="reviews-grid">
            <div className="reviews-list">
              {reviews.length === 0 ? (
                <div className="review-card">
                  <p>
                    No written reviews yet. If you&apos;ve draped this saree, share your experience to help other
                    shoppers choose.
                  </p>
                </div>
              ) : (
                reviews.map((review) => (
                  <article className="review-card" key={review.id || review._id}>
                    <div className="review-card-head">
                      <div className="review-author">
                        <span className="review-avatar" aria-hidden="true">
                          {(review.authorName || 'T').charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <strong>{review.authorName}</strong>
                          <span>Verified buyer · {formatDate(review.createdAt)}</span>
                        </div>
                      </div>
                      <Stars rating={review.rating} size={14} />
                    </div>
                    <p>{review.comment}</p>
                  </article>
                ))
              )}
            </div>

            <div className="review-form-card">
              {!user ? (
                <div className="review-login-prompt">
                  <h3>Share your review</h3>
                  <p>Sign in to your Thanima account to rate and review this saree.</p>
                  <Link
                    to="/login"
                    state={{ from: location.pathname }}
                    className="btn btn-primary"
                  >
                    Sign In to Review
                  </Link>
                </div>
              ) : hasReviewed ? (
                <div className="review-login-prompt">
                  <h3>Thank you for your review!</h3>
                  <p>You have already shared your thoughts on {product.shortName}. We&apos;re grateful.</p>
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} noValidate>
                  <h3 style={{ marginBottom: 8 }}>Write a review</h3>
                  <p style={{ marginBottom: 14 }}>How did this saree feel and drape? Your note helps our community.</p>

                  <div className="form-field" style={{ marginBottom: 14 }}>
                    <label htmlFor="review-rating">Your rating</label>
                    <div className="star-picker" id="review-rating" role="group" aria-label="Choose a rating">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          className={value <= reviewRating ? 'filled' : ''}
                          onClick={() => setReviewRating(value)}
                          aria-label={`${value} star${value > 1 ? 's' : ''}`}
                          aria-pressed={value === reviewRating}
                        >
                          <Star size={22} fill={value <= reviewRating ? 'currentColor' : 'none'} />
                        </button>
                      ))}
                      <span className="star-picker-label">{reviewRating} / 5</span>
                    </div>
                  </div>

                  <div className="form-field" style={{ marginBottom: 14 }}>
                    <label htmlFor="review-comment">Your review</label>
                    <textarea
                      id="review-comment"
                      className="field-textarea"
                      rows={4}
                      maxLength={1200}
                      placeholder="Tell us about the fabric, border, drape and how you styled it…"
                      value={reviewComment}
                      onChange={(event) => setReviewComment(event.target.value)}
                      required
                    />
                    <span className="field-hint">{reviewComment.trim().length} / 1200 characters</span>
                  </div>

                  {reviewError && (
                    <div className="form-error" role="alert" style={{ marginBottom: 14 }}>
                      {reviewError}
                    </div>
                  )}

                  <button type="submit" className="btn btn-primary btn-block" disabled={submittingReview}>
                    {submittingReview ? (
                      <>
                        <span className="spinner" aria-hidden="true" /> Posting…
                      </>
                    ) : (
                      'Post Review'
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Related */}
        {related.length > 0 && (
          <section className="related-section">
            <div className="section-head">
              <div className="section-copy">
                <span className="eyebrow">More from {product.categoryLabel}</span>
                <h2 className="section-title">You may also love</h2>
              </div>
              <Link to={`/shop?category=${product.category}`} className="section-link">
                View category
              </Link>
            </div>
            <div className="product-grid">
              {related.map((item) => (
                <ProductCard key={item.id || item._id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
