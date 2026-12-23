import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, RefreshCw, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { api } from '../api/client.js';
import {
  BRIDAL_SLIDESHOW,
  CATEGORIES,
  HERO_DATA,
  IMAGE_BREAKERS,
  KASAVU_SLIDESHOW,
  REVIEWS,
  USP_FEATURES,
} from '../data/brand.js';
import ProductCard from '../components/ProductCard.jsx';
import Stars from '../components/Stars.jsx';

const USP_ICONS = {
  truck: Truck,
  sparkles: Sparkles,
  refresh: RefreshCw,
  shield: ShieldCheck,
};

const TRUST_ITEMS = [
  { icon: Truck, title: 'Fast Dispatch', text: 'Within 48 hours, tracked' },
  { icon: Sparkles, title: 'Authentic Handloom', text: 'Balaramapuram & Kuthampully' },
  { icon: RefreshCw, title: 'Easy Returns', text: '7-day return window' },
  { icon: ShieldCheck, title: 'Secure Payments', text: 'UPI · Cards · COD' },
];

function ProductSkeletons({ count = 8 }) {
  return (
    <div className="product-grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div className="skeleton-card" key={index}>
          <div className="skeleton media" />
          <div className="skeleton line" style={{ width: '35%' }} />
          <div className="skeleton line" style={{ width: '85%', height: 18 }} />
          <div className="skeleton line" style={{ width: '45%' }} />
        </div>
      ))}
    </div>
  );
}

export default function HomePage() {
  const [newArrivals, setNewArrivals] = useState([]);
  const [bestsellers, setBestsellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [fresh, loved] = await Promise.all([
        api.get('/products?sort=newest&limit=8'),
        api.get('/products?sort=rating&limit=4'),
      ]);
      setNewArrivals(fresh.products || []);
      setBestsellers(loved.products || []);
    } catch (err) {
      setError(err.message || 'We could not load the collection right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  return (
    <>
      {/* ------------------------------- Hero ------------------------------ */}
      <section className="vastra-hero">
        <div className="vastra-hero-bg-wrap">
          <img
            src={HERO_DATA.heroImage}
            alt={HERO_DATA.heroAlt}
            className="vastra-hero-bg"
            fetchPriority="high"
          />
        </div>
        <div className="vastra-hero-gradient" />

        <div className="container vastra-hero-content">
          <div className="vastra-hero-intro">
            <p className="vastra-hero-subtitle">{HERO_DATA.subtitle}</p>
            <Link to="/shop" className="vastra-hero-cta">
              <span>{HERO_DATA.ctaText}</span>
              <ArrowRight size={17} />
            </Link>
          </div>

          <h1 className="vastra-hero-wordmark">THANIMA</h1>
        </div>
      </section>

      {/* ---------------------------- Trust strip -------------------------- */}
      <div className="trust-strip">
        <div className="container trust-grid">
          {TRUST_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div className="trust-item" key={item.title}>
                <span className="trust-icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.text}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ----------------------------- Categories -------------------------- */}
      <section className="section" id="collections">
        <div className="container">
          <div className="section-head">
            <div className="section-copy">
              <span className="eyebrow">Shop by Weave</span>
              <h2 className="section-title">Three looms, one heritage</h2>
              <p className="section-sub">
                From the unbleached ivory of Balaramapuram to the temple borders of Kuthampully and glowing
                tissue silks — choose the weave that tells your story.
              </p>
            </div>
            <Link to="/shop" className="section-link">
              View all sarees <ArrowRight size={15} />
            </Link>
          </div>

          <div className="category-grid">
            {CATEGORIES.map((category) => (
              <Link to={category.path} className="category-card" key={category.id}>
                <img src={category.image} alt={category.alt} loading="lazy" />
                <div className="category-card-body">
                  <div>
                    <h3>{category.title}</h3>
                    <p>{category.subtitle}</p>
                  </div>
                  <span className="category-arrow" aria-hidden="true">
                    <ArrowUpRight size={19} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------- New arrivals ------------------------- */}
      <section className="section section-alt" id="new-arrivals">
        <div className="container">
          <div className="section-head">
            <div className="section-copy">
              <span className="eyebrow">Fresh off the loom</span>
              <h2 className="section-title">New arrivals</h2>
              <p className="section-sub">
                Newly finished sarees from our weaving partners — each one checked by hand before it reaches you.
              </p>
            </div>
            <Link to="/shop?sort=newest" className="section-link">
              Shop all new arrivals <ArrowRight size={15} />
            </Link>
          </div>

          {loading ? (
            <ProductSkeletons count={8} />
          ) : error ? (
            <div className="empty-state">
              <h3>We couldn&apos;t load the collection</h3>
              <p>{error}</p>
              <button type="button" className="btn btn-primary" onClick={loadProducts}>
                Try again
              </button>
            </div>
          ) : newArrivals.length === 0 ? (
            <div className="empty-state">
              <h3>New sarees are on the loom</h3>
              <p>Our weavers are finishing the next batch. Please check back shortly.</p>
              <Link to="/shop" className="btn btn-primary">
                Browse the shop
              </Link>
            </div>
          ) : (
            <div className="product-grid">
              {newArrivals.map((product) => (
                <ProductCard key={product.id || product._id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ------------------------------ Editorial -------------------------- */}
      <section className="section editorial-band">
        <div className="container editorial-grid">
          <div className="editorial-copy">
            <span className="eyebrow">The Bridal Edit</span>
            <h2 className="section-title">Sarees for the moments you&apos;ll retell</h2>
            <p>
              Temple borders dipped in antique gold zari, rose-gold tissue that catches every lamp, and
              heirloom pattu kept aside for the next wedding in the family.
            </p>
            <p className="editorial-quote">“Six yards of handwoven gold, kept for the next generation.”</p>
            <div className="hero-cta">
              <Link to="/shop?category=kuthampully-silk" className="btn btn-light btn-lg">
                Explore Bridal Silks
                <ArrowRight size={17} />
              </Link>
              <Link to="/shop?category=tissue-mural" className="btn btn-secondary btn-lg">
                Tissue &amp; Mural Sarees
              </Link>
            </div>
          </div>
          <div className="editorial-media">
            <figure>
              <img src={IMAGE_BREAKERS.breaker1.src} alt={IMAGE_BREAKERS.breaker1.alt} loading="lazy" />
            </figure>
            <figure>
              <img src={IMAGE_BREAKERS.breaker2.src} alt={IMAGE_BREAKERS.breaker2.alt} loading="lazy" />
            </figure>
          </div>
        </div>
      </section>

      {/* ------------------------------ Heritage --------------------------- */}
      <section className="section" id="heritage">
        <div className="container">
          <div className="heritage-grid">
            <div className="heritage-copy">
              <span className="eyebrow">Our Heritage</span>
              <h2 className="section-title">Woven slowly, on looms that outlast trends</h2>
              <p>
                Thanima works directly with handloom families in Balaramapuram, Kuthampully and Chendamangalam.
                Every saree is warped, woven and finished on traditional looms — no power looms, no shortcuts.
              </p>
              <ul className="heritage-points">
                <li>
                  <Check size={17} aria-hidden="true" /> Pure mulberry silk, cotton and zari sourced from trusted
                  Kerala mills
                </li>
                <li>
                  <Check size={17} aria-hidden="true" /> Traditional kasavu, temple kara and mural motifs woven by
                  hand
                </li>
                <li>
                  <Check size={17} aria-hidden="true" /> Fair, direct payment to artisan families — no middlemen
                </li>
                <li>
                  <Check size={17} aria-hidden="true" /> Every saree hand-inspected and wrapped in breathable
                  muslin
                </li>
              </ul>
              <Link to="/shop" className="btn btn-secondary btn-lg">
                Discover the Collection
                <ArrowRight size={17} />
              </Link>
            </div>

            <div className="heritage-collage">
              <figure>
                <img src={BRIDAL_SLIDESHOW[0].src} alt={BRIDAL_SLIDESHOW[0].alt} loading="lazy" />
              </figure>
              <figure>
                <img src={KASAVU_SLIDESHOW[0].src} alt={KASAVU_SLIDESHOW[0].alt} loading="lazy" />
              </figure>
              <div className="heritage-badge" aria-hidden="true">
                <span>Kerala</span>
                <span>Handloom</span>
                <small>Woven with care</small>
              </div>
            </div>
          </div>

          <div className="usp-grid">
            {USP_FEATURES.map((feature) => {
              const Icon = USP_ICONS[feature.icon] || Sparkles;
              return (
                <div className="usp-card" key={feature.id}>
                  <span className="usp-icon" aria-hidden="true">
                    <Icon size={20} />
                  </span>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------------------- Most loved --------------------------- */}
      {(loading || bestsellers.length > 0) && (
        <section className="section section-alt">
          <div className="container">
            <div className="section-head">
              <div className="section-copy">
                <span className="eyebrow">Most Loved</span>
                <h2 className="section-title">Adored by our Thanima family</h2>
                <p className="section-sub">
                  The sarees our customers reach for again and again — for weddings, Onam, Vishu and everything
                  in between.
                </p>
              </div>
              <Link to="/shop?sort=rating" className="section-link">
                Shop top rated <ArrowRight size={15} />
              </Link>
            </div>
            {loading ? (
              <ProductSkeletons count={4} />
            ) : (
              <div className="product-grid">
                {bestsellers.map((product) => (
                  <ProductCard key={product.id || product._id} product={product} />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ---------------------------- Testimonials ------------------------- */}
      <section className="section">
        <div className="container">
          <div className="section-head section-head-center">
            <div className="section-copy">
              <span className="eyebrow centered">Kind Words</span>
              <h2 className="section-title">From our Thanima family</h2>
              <p className="section-sub">
                Real notes from the women who drape our weaves for their most cherished days.
              </p>
            </div>
          </div>
          <div className="testimonial-grid">
            {REVIEWS.map((review) => (
              <article className="testimonial-card" key={review.id}>
                <div className="testimonial-top">
                  <img className="testimonial-avatar" src={review.image} alt={review.alt} loading="lazy" />
                  <div>
                    <strong>{review.name}</strong>
                    <span>Verified buyer · {review.date}</span>
                  </div>
                </div>
                <Stars rating={review.rating} size={15} />
                <blockquote>{review.quote}</blockquote>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------ CTA band --------------------------- */}
      <section className="cta-band">
        <div className="container cta-inner">
          <div>
            <h2>Your next saree is waiting on the loom.</h2>
            <p>
              Create an account to save favourites, track orders and check out faster — or explore the full
              collection first.
            </p>
          </div>
          <div className="cta-actions">
            <Link to="/shop" className="btn btn-light btn-lg">
              Shop All Sarees
              <ArrowRight size={17} />
            </Link>
            <Link to="/register" className="btn btn-secondary btn-lg">
              Create an Account
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
