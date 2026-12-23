import { Link } from 'react-router-dom';
import { ArrowLeft, Home } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <section className="not-found">
      <div className="not-found-code" aria-hidden="true">
        404
      </div>
      <span className="eyebrow centered">Lost in the weave?</span>
      <h1>We couldn&apos;t find that page</h1>
      <p>
        The page you&apos;re looking for may have moved. Explore our handloom collection instead — your next
        favourite saree is waiting.
      </p>
      <div className="hero-cta" style={{ justifyContent: 'center' }}>
        <Link to="/" className="btn btn-primary btn-lg">
          <Home size={17} /> Back Home
        </Link>
        <Link to="/shop" className="btn btn-secondary btn-lg">
          <ArrowLeft size={17} /> Browse Sarees
        </Link>
      </div>
    </section>
  );
}
