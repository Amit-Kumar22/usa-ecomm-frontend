import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, MapPin } from 'lucide-react';

export default function StoreFooter() {
  return (
    <footer className="store-footer">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <Link href="/" className="brand" aria-label="Bihar Basket home">
            <span className="brand-mark">BB</span>
            <div><strong>BIHAR</strong><small>BASKET</small></div>
          </Link>
          <p>Authentic flavours from Bihar, shared with homes across America.</p>
          <span className="footer-origin"><MapPin size={14} /> From Bihar, with love</span>
        </div>
        <div>
          <h4>Discover</h4>
          <Link href="/shop">Shop all products</Link>
          <Link href="/categories">Shop by category</Link>
          <Link href="/shop?sort=popular">Best sellers</Link>
          <Link href="/#story">Our story</Link>
        </div>
        <div>
          <h4>Your account</h4>
          <Link href="/account">My profile</Link>
          <Link href="/account/orders">Order history</Link>
          <Link href="/account/addresses">Saved addresses</Link>
          <Link href="/account/wishlist">Wishlist</Link>
        </div>
        <div className="footer-contact">
          <h4>We’re here to help</h4>
          <p>Questions about an order or our products?</p>
          <a className="footer-email" href="mailto:hello@biharbasket.com">
            hello@biharbasket.com <ArrowUpRight size={14} />
          </a>
          <small>We’d love to hear from you.</small>
        </div>
      </div>
      <div className="wrap footer-bottom">
        <span>© {new Date().getFullYear()} Bihar Basket</span>
        <span>Authentic flavours. Shared with love.</span>
      </div>
    </footer>
  );
}
