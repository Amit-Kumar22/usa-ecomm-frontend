'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ChevronDown, Heart, MapPin, Menu, Search, ShoppingBag, Truck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { AuthNavbarLink } from '../components/auth/AuthNavbarLink';
import { publicProductService } from '../services/public/public-product.service';
import ProductCard from '../components/catalog/ProductCard';
import type { HomeFeed, Banner, CategoryNode, HomeCollection } from '../types/product.types';

const img = (id: string, width = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;

export default function Home() {
  const { count: cartCount } = useCart();
  const { requireAuth } = useAuth();
  const router = useRouter();
  const [home, setHome] = useState<HomeFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const [heroIndex, setHeroIndex] = useState(0);

  useEffect(() => {
    publicProductService
      .home()
      .then((data) => setHome(data))
      .catch(() => setHome(null))
      .finally(() => setLoading(false));
  }, []);

  const heroBanners = home?.heroBanners || [];
  useEffect(() => {
    if (heroBanners.length <= 1) return;
    const t = setInterval(() => setHeroIndex((i) => (i + 1) % heroBanners.length), 5000);
    return () => clearInterval(t);
  }, [heroBanners.length]);

  const handleBannerClick = (b: Banner) => {
    if (b.linkType === 'COLLECTION' && b.linkTarget) router.push(`/products?collection=${encodeURIComponent(b.linkTarget)}`);
    else if (b.linkType === 'CATEGORY' && b.linkTarget) router.push(`/products?category=${encodeURIComponent(b.linkTarget)}`);
    else if (b.linkType === 'PRODUCT' && b.linkTarget) router.push(`/products/${encodeURIComponent(b.linkTarget)}`);
    else if (b.linkType === 'URL' && b.linkTarget) window.location.href = b.linkTarget;
  };

  const categories = home?.categories || [];
  const collections = home?.collections || [];
  const bestSellers = home?.bestSellers || [];
  const stripBanners = home?.stripBanners || [];

  const visible = useMemo(() => bestSellers, [bestSellers]);

  return (
    <main>
      <header className="site-header">
        <div className="topbar wrap">
          <button className="mobile-menu" onClick={() => setMenu(!menu)} aria-label="Open menu">{menu ? <X /> : <Menu />}</button>
          <div className="brand"><span className="brand-mark">BB</span><div><strong>BIHAR</strong><small>BASKET</small></div></div>
          <button className="location"><MapPin size={16} /><span><small>Deliver to</small><b>United States</b></span><ChevronDown size={14} /></button>
          <div className="search"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search authentic Bihari foods..." /><kbd>⌘ K</kbd></div>
          <div className="actions">
            <button aria-label="Wishlist" onClick={() => requireAuth(() => router.push('/account/wishlist'))}><Heart size={20} /><span>Wishlist</span></button>
            <AuthNavbarLink />
            <Link className="bag" href="/cart" aria-label="Shopping cart"><ShoppingBag size={21} /><i>{cartCount}</i><span>Cart</span></Link>
          </div>
        </div>
        <nav className={`nav ${menu ? 'show' : ''}`}><div className="wrap nav-inner"><div className="nav-links"><a href="#categories">Shop by Category</a><Link href="/products">All Products</Link><a href="#products">Best Sellers</a><a href="#festival">Festival Specials</a><a href="#story">About Us</a></div><span className="promo">Authentic Bihari Flavours — Delivered Across USA</span></div></nav>
      </header>

      {heroBanners.length > 0 && (
        <section className="hero wrap" style={{ cursor: 'pointer' }} onClick={() => handleBannerClick(heroBanners[heroIndex])}>
          <div className="hero-copy">
            <p className="eyebrow">{heroBanners[heroIndex].subtitle || 'PROMOTION'}</p>
            <h1>{heroBanners[heroIndex].title || 'Welcome'}</h1>
            <p className="hero-desc">{heroBanners[heroIndex].subtitle || ''}</p>
            <div className="hero-actions"><a className="btn primary" href="#products">Explore Products <ArrowRight size={17} /></a></div>
          </div>
          <div className="hero-image">
            {heroBanners[heroIndex].imageUrl && <img src={heroBanners[heroIndex].imageUrl} alt={heroBanners[heroIndex].title || 'Banner'} />}
          </div>
        </section>
      )}

      {stripBanners.length > 0 && (
        <section className="wrap" style={{ padding: '12px 0' }}>
          {stripBanners.map((b) => (
            <div key={b.publicId} onClick={() => handleBannerClick(b)} style={{ cursor: b.linkType !== 'NONE' ? 'pointer' : 'default', marginBottom: 8 }}>
              {b.imageUrl && <img src={b.imageUrl} alt={b.title || 'Promo'} style={{ width: '100%', borderRadius: 12 }} />}
              {b.title && <div style={{ fontWeight: 600, marginTop: 4 }}>{b.title}</div>}
            </div>
          ))}
        </section>
      )}

      <section className="section wrap" id="categories">
        <div className="section-head"><div><p className="eyebrow">EXPLORE OUR COLLECTION</p><h2>Shop by category</h2></div><Link className="text-link" href="/products">View all <ArrowRight size={16} /></Link></div>
        <div className="category-grid">
          {categories.slice(0, 8).map((c, i) => (
            <Link className="category" href={`/products?category=${encodeURIComponent(c.slug)}`} key={c.publicId}>
              {c.imageUrl ? <img src={c.imageUrl} alt={c.name} /> : <div style={{ width: '100%', height: 200, background: 'var(--cream)' }} />}
              <div className="category-overlay"><span>{String(i + 1).padStart(2, '0')}</span><h3>{c.name}</h3><ArrowRight size={20} /></div>
            </Link>
          ))}
        </div>
        {categories.length === 0 && !loading && <div className="empty-state">No categories available.</div>}
      </section>

      {collections.map((col: HomeCollection) => (
        <section className="section wrap" key={col.slug}>
          <div className="section-head"><div><p className="eyebrow">COLLECTION</p><h2>{col.name}</h2></div><Link className="text-link" href={`/products?collection=${encodeURIComponent(col.slug)}`}>View all <ArrowRight size={16} /></Link></div>
          {col.description && <p className="muted" style={{ marginBottom: 12 }}>{col.description}</p>}
          <div className="product-grid">
            {col.products?.map((p) => <ProductCard key={p.publicId || p.slug} product={p} />)}
          </div>
        </section>
      ))}

      <section className="section products-section" id="products">
        <div className="wrap">
          <div className="section-head"><div><p className="eyebrow">HANDPICKED FOR YOU</p><h2>Best sellers</h2></div><Link className="text-link" href="/products">View all <ArrowRight size={16} /></Link></div>
          {loading ? <div className="listing-state"><b>Loading products...</b></div> : (
            <div className="product-grid">
              {visible.map((p) => <ProductCard key={p.publicId || p.slug} product={p} />)}
            </div>
          )}
          {!loading && visible.length === 0 && <div className="empty-state">No products available.</div>}
        </div>
      </section>

      <section className="story wrap" id="story"><div className="story-img"><img src={img('photo-1601050690597-df0568f70950', 1000)} alt="Traditional Bihari sweets" /><span className="story-label">EST. 2024 · PATNA TO USA</span></div><div className="story-copy"><p className="eyebrow">THE BIHAR BASKET STORY</p><h2>Bringing the authentic taste of Bihar to America</h2><p>Every product carries the flavour, tradition and heritage of Bihar. We bring carefully selected regional food products directly from trusted producers in Bihar to customers across the United States.</p><div className="stats"><div><b>40+</b><span>Regional<br />favourites</span></div><div><b>12</b><span>Trusted artisan<br />partners</span></div><div><b>50</b><span>States we<br />deliver to</span></div></div></div></section>

      <section className="benefits"><div className="wrap benefit-grid">{[['✦', 'Authentic products', 'Sourced from the heart of Bihar'], ['◌', 'Carefully selected', 'Quality you can taste'], ['⌁', 'Secure payments', 'Shop with confidence'], ['↗', 'Doorstep delivery', 'Across all 50 states']].map(([icon, title, text]) => <div className="benefit" key={title}><i>{icon}</i><div><b>{title}</b><span>{text}</span></div></div>)}</div></section>

      <footer id="footer"><div className="wrap footer-grid"><div className="footer-brand"><div className="brand"><span className="brand-mark">BB</span><div><strong>BIHAR</strong><small>BASKET</small></div></div><p>Authentic flavours.<br />Shared with love.</p></div><div><h4>Shop</h4><Link href="/products">All Products</Link><a href="#categories">Categories</a><a href="#products">Best sellers</a></div><div><h4>About</h4><a href="#story">Our story</a></div><div><h4>Help</h4><a href="#footer">Shipping & delivery</a><a href="#footer">Returns & refunds</a><a href="#footer">FAQ</a></div><div className="footer-contact"><h4>Questions?</h4><p>hello@biharbasket.com<br />+1 (800) 247-4247</p><small>Mon–Fri, 9am–5pm EST</small></div></div><div className="wrap footer-bottom"><span>© 2024 Bihar Basket. Made with love from Bihar.</span><span>USD · English · Terms</span></div></footer>
      {toast && <div className="toast">✓ &nbsp; {toast}</div>}
    </main>
  );
}
