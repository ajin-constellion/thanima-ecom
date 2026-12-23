import { Link } from 'react-router-dom';
import { Clock, Facebook, Instagram, Mail, MapPin, Phone, Youtube } from 'lucide-react';
import { CATEGORIES } from '../data/brand.js';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link to="/" className="brand" aria-label="Thanima — home">
            <span className="brand-mark" aria-hidden="true">
              ത
            </span>
            <span className="brand-text">
              <span className="brand-name">Thanima</span>
              <span className="brand-tagline">Draped in Kerala Heritage</span>
            </span>
          </Link>
          <p>
            Handwoven Kasavu, Kuthampully silk and mural sarees from master looms across Kerala — crafted for
            weddings, temple festivals and everyday grace.
          </p>
          <div className="footer-socials">
            <a href="https://instagram.com" target="_blank" rel="noreferrer" aria-label="Thanima on Instagram">
              <Instagram size={17} />
            </a>
            <a href="https://facebook.com" target="_blank" rel="noreferrer" aria-label="Thanima on Facebook">
              <Facebook size={17} />
            </a>
            <a href="https://youtube.com" target="_blank" rel="noreferrer" aria-label="Thanima on YouTube">
              <Youtube size={18} />
            </a>
          </div>
        </div>

        <div className="footer-col">
          <h4>Shop by Weave</h4>
          <ul>
            <li>
              <Link to="/shop">All Sarees</Link>
            </li>
            {CATEGORIES.map((category) => (
              <li key={category.id}>
                <Link to={`/shop?category=${category.id}`}>{category.title}</Link>
              </li>
            ))}
            <li>
              <Link to="/#heritage">Our Loom Stories</Link>
            </li>
          </ul>
        </div>

        <div className="footer-col">
          <h4>Your Account</h4>
          <ul>
            <li>
              <Link to="/account">My Account</Link>
            </li>
            <li>
              <Link to="/account?tab=orders">Order History</Link>
            </li>
            <li>
              <Link to="/account?tab=wishlist">Wishlist</Link>
            </li>
            <li>
              <Link to="/login">Sign In</Link>
            </li>
            <li>
              <Link to="/register">Create Account</Link>
            </li>
          </ul>
        </div>

        <div className="footer-col">
          <h4>Visit the Loom</h4>
          <address>
            <div className="footer-line">
              <MapPin size={15} />
              <span>
                <strong>Thanima Handlooms</strong>
                <br />
                Kuthampully, Thrissur District
                <br />
                Kerala 680631, India
              </span>
            </div>
            <div className="footer-line">
              <Phone size={15} />
              <span>+91 98470 12345</span>
            </div>
            <div className="footer-line">
              <Mail size={15} />
              <span>care@thanima.in</span>
            </div>
            <div className="footer-line">
              <Clock size={15} />
              <span>Mon – Sat, 10:00 am – 7:00 pm IST</span>
            </div>
          </address>
        </div>
      </div>

      <div className="container footer-bottom">
        <span>© {year} Thanima Handlooms. Woven with care in Kerala. Demo store for learning purposes.</span>
        <span className="pay-note">Secure payments · UPI · Cards · Cash on Delivery</span>
      </div>
    </footer>
  );
}
