import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { api } from '../api/client.js';
import { CATEGORY_LABELS } from '../data/brand.js';
import ProductCard from '../components/ProductCard.jsx';

const CATEGORY_TABS = [
  { id: 'all', label: 'All Sarees' },
  { id: 'kasavu-sarees', label: 'Kasavu Sarees' },
  { id: 'kuthampully-silk', label: 'Kuthampully Silk' },
  { id: 'tissue-mural', label: 'Tissue & Mural' },
];

const PRICE_FILTERS = {
  all: { label: 'All prices' },
  'under-3000': { label: 'Under ₹3,000', maxPrice: 3000 },
  '3000-5000': { label: '₹3,000 – ₹5,000', minPrice: 3000, maxPrice: 5000 },
  '5000-7000': { label: '₹5,000 – ₹7,000', minPrice: 5000, maxPrice: 7000 },
  'above-7000': { label: 'Above ₹7,000', minPrice: 7000 },
};

const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top rated' },
  { value: 'name_asc', label: 'Name: A – Z' },
];

const PAGE_SIZE = 12;

function GridSkeleton() {
  return (
    <div className="product-grid" aria-hidden="true">
      {Array.from({ length: 8 }).map((_, index) => (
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

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawCategory = searchParams.get('category') || 'all';
  const category = CATEGORY_TABS.some((tab) => tab.id === rawCategory) ? rawCategory : 'all';
  const q = searchParams.get('q') || '';
  const rawPrice = searchParams.get('price') || 'all';
  const price = PRICE_FILTERS[rawPrice] ? rawPrice : 'all';
  const rawSort = searchParams.get('sort') || 'featured';
  const sort = SORT_OPTIONS.some((option) => option.value === rawSort) ? rawSort : 'featured';
  const inStock = searchParams.get('inStock') === 'true';
  const newArrival = searchParams.get('newArrival') === 'true';
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(q);
  const [data, setData] = useState({ products: [], total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const updateParams = useCallback(
    (patch) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([key, value]) => {
            const isDefault =
              value === null ||
              value === undefined ||
              value === '' ||
              value === false ||
              value === 'all' ||
              (key === 'sort' && value === 'featured') ||
              (key === 'page' && Number(value) <= 1);
            if (isDefault) next.delete(key);
            else next.set(key, String(value));
          });
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  // Reflect external URL changes (e.g. navbar category links) in the search box.
  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  // Debounced search -> URL.
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === q) return undefined;
    const timer = setTimeout(() => {
      updateParams({ q: trimmed || null, page: null });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, q, updateParams]);

  // Fetch products whenever filters change.
  useEffect(() => {
    const controller = new AbortController();
    const priceDef = PRICE_FILTERS[price] || PRICE_FILTERS.all;
    const query = new URLSearchParams();
    query.set('limit', String(PAGE_SIZE));
    query.set('page', String(page));
    query.set('sort', sort);
    if (category !== 'all') query.set('category', category);
    if (q.trim()) query.set('q', q.trim());
    if (priceDef.minPrice !== undefined) query.set('minPrice', String(priceDef.minPrice));
    if (priceDef.maxPrice !== undefined) query.set('maxPrice', String(priceDef.maxPrice));
    if (inStock) query.set('inStock', 'true');
    if (newArrival) query.set('newArrival', 'true');

    setLoading(true);
    setError('');
    api
      .get(`/products?${query.toString()}`, { signal: controller.signal })
      .then((result) => {
        setData({
          products: result.products || [],
          total: result.total || 0,
          page: result.page || 1,
          pages: result.pages || 1,
        });
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setError(err.message || 'We could not load the collection right now.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [category, q, price, sort, inStock, newArrival, page, reloadKey]);

  const hasActiveFilters = category !== 'all' || Boolean(q) || price !== 'all' || inStock || newArrival;

  const clearAll = () => {
    setSearchInput('');
    updateParams({ category: null, q: null, price: null, inStock: null, newArrival: null, page: null });
  };

  const goToPage = (nextPage) => {
    if (nextPage < 1 || nextPage > data.pages) return;
    updateParams({ page: nextPage <= 1 ? null : nextPage });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pageNumbers = Array.from({ length: data.pages }, (_, index) => index + 1);
  const activeCategoryLabel = category === 'all' ? 'All Sarees' : CATEGORY_LABELS[category] || category;
  const activePriceLabel = PRICE_FILTERS[price]?.label || 'All prices';

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">The Collection</span>
          <h1 className="page-title">Handloom sarees for every occasion</h1>
          <p className="page-sub">
            Browse Kasavu classics, temple-border Kuthampully silks and hand-painted tissue sarees — filter by
            weave, price or search for your favourite.
          </p>
        </div>
      </section>

      <section className="section shop-section">
        <div className="container">
          <div className="shop-tabs" role="tablist" aria-label="Saree categories">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={category === tab.id}
                className={`tab-pill${category === tab.id ? ' active' : ''}`}
                onClick={() => updateParams({ category: tab.id === 'all' ? null : tab.id, page: null })}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="shop-controls">
            <div className="search-field">
              <Search size={17} aria-hidden="true" />
              <label htmlFor="shop-search" className="sr-only">
                Search sarees
              </label>
              <input
                id="shop-search"
                type="search"
                placeholder="Search by name, weave or colour…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                autoComplete="off"
              />
              {searchInput && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => {
                    setSearchInput('');
                    updateParams({ q: null, page: null });
                  }}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <label htmlFor="shop-price" className="sr-only">
              Filter by price
            </label>
            <select
              id="shop-price"
              className="select-input"
              value={price}
              onChange={(event) => updateParams({ price: event.target.value, page: null })}
            >
              {Object.entries(PRICE_FILTERS).map(([value, option]) => (
                <option key={value} value={value}>
                  {option.label}
                </option>
              ))}
            </select>

            <label htmlFor="shop-sort" className="sr-only">
              Sort sarees
            </label>
            <select
              id="shop-sort"
              className="select-input"
              value={sort}
              onChange={(event) => updateParams({ sort: event.target.value, page: null })}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <label className="check-pill">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(event) => updateParams({ inStock: event.target.checked ? 'true' : null, page: null })}
              />
              In stock only
            </label>
            <label className="check-pill">
              <input
                type="checkbox"
                checked={newArrival}
                onChange={(event) =>
                  updateParams({ newArrival: event.target.checked ? 'true' : null, page: null })
                }
              />
              New arrivals only
            </label>
          </div>

          <div className="shop-summary">
            <span>
              {loading ? (
                'Loading sarees…'
              ) : (
                <>
                  Showing <strong>{data.total}</strong> {data.total === 1 ? 'saree' : 'sarees'} in{' '}
                  <strong>{activeCategoryLabel}</strong>
                  {page > 1 ? ` · page ${data.page} of ${data.pages}` : ''}
                </>
              )}
            </span>
            {hasActiveFilters && (
              <div className="chip-row">
                {category !== 'all' && (
                  <span className="filter-chip">
                    {CATEGORY_LABELS[category]}
                    <button
                      type="button"
                      onClick={() => updateParams({ category: null, page: null })}
                      aria-label="Remove category filter"
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                {q && (
                  <span className="filter-chip">
                    “{q}”
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        updateParams({ q: null, page: null });
                      }}
                      aria-label="Remove search filter"
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                {price !== 'all' && (
                  <span className="filter-chip">
                    {activePriceLabel}
                    <button
                      type="button"
                      onClick={() => updateParams({ price: null, page: null })}
                      aria-label="Remove price filter"
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                {inStock && (
                  <span className="filter-chip">
                    In stock only
                    <button
                      type="button"
                      onClick={() => updateParams({ inStock: null, page: null })}
                      aria-label="Remove in-stock filter"
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                {newArrival && (
                  <span className="filter-chip">
                    New arrivals only
                    <button
                      type="button"
                      onClick={() => updateParams({ newArrival: null, page: null })}
                      aria-label="Remove new-arrivals filter"
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                <button type="button" className="clear-filters" onClick={clearAll}>
                  Clear all
                </button>
              </div>
            )}
          </div>

          {loading ? (
            <GridSkeleton />
          ) : error ? (
            <div className="empty-state">
              <h3>Something went wrong while loading sarees</h3>
              <p>{error}</p>
              <button type="button" className="btn btn-primary" onClick={() => setReloadKey((key) => key + 1)}>
                Try again
              </button>
            </div>
          ) : data.products.length === 0 ? (
            <div className="empty-state">
              <h3>No sarees match these filters</h3>
              <p>Try a different weave, widen the price range, or clear the search to see the full collection.</p>
              <button type="button" className="btn btn-primary" onClick={clearAll}>
                Clear all filters
              </button>
            </div>
          ) : (
            <>
              <div className="product-grid">
                {data.products.map((product) => (
                  <ProductCard key={product.id || product._id} product={product} />
                ))}
              </div>

              {data.pages > 1 && (
                <nav className="pagination" aria-label="Product pages">
                  <button
                    type="button"
                    className="page-btn"
                    onClick={() => goToPage(page - 1)}
                    disabled={page <= 1}
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={17} />
                  </button>
                  {pageNumbers.map((number) => (
                    <button
                      key={number}
                      type="button"
                      className={`page-btn${number === page ? ' active' : ''}`}
                      onClick={() => goToPage(number)}
                      aria-current={number === page ? 'page' : undefined}
                      aria-label={`Page ${number}`}
                    >
                      {number}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="page-btn"
                    onClick={() => goToPage(page + 1)}
                    disabled={page >= data.pages}
                    aria-label="Next page"
                  >
                    <ChevronRight size={17} />
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
