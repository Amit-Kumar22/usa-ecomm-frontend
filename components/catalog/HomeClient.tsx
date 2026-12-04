'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ChevronRight, Leaf, Sparkles, Truck, UtensilsCrossed } from 'lucide-react';
import StoreHeader from '../layout/StoreHeader';
import ProductGrid from './ProductGrid';
import { publicProductService } from '../../services/public/public-product.service';
import {
  bannerLink,
  categoryHref,
  collectionHref,
  type BannerLink,
} from '../../lib/catalog';
import type { Banner, HomeFeed } from '../../types/product.types';
import type { CategoryNode } from '../../types/category.types';

const HOME_SKELETON_CATEGORIES = [0, 1, 2, 3, 4, 5];

function HeroSkeleton() {
  return (
    <section className="hero">
      <div className="wrap hero-inner single">
        <div className="hero-copy">
          <div className="skeleton" style={{ width: 180, height: 26, borderRadius: 999, marginBottom: 18 }} />
          <div className="skeleton" style={{ width: '80%', height: 54, marginBottom: 14 }} />
          <div className="skeleton" style={{ width: '60%', height: 54, marginBottom: 24 }} />
          <div className="skeleton" style={{ width: 260, height: 48, borderRadius: 999 }} />
        </div>
      </div>
    </section>
  );
}

function goToLink(router: ReturnType<typeof useRouter>, link: BannerLink | null) {
  if (!link) {
    router.push('/shop');
    return;
  }
  if (link.external) {
    window.location.href = link.href;
    return;
  }
  router.push(link.href);
}

function BannerCard({ banner }: { banner: Banner }) {
  const link = bannerLink(banner);
  const inner = (
    <>
      <div className="strip-banner-media">
        {banner.imageUrl ? (
          <img src={banner.imageUrl} alt={banner.title || 'Promotion'} loading="lazy" />
        ) : (
          <span className="strip-banner-fallback" aria-hidden>
            <Sparkles size={22} />
          </span>
        )}
      </div>
      <div className="strip-banner-copy">
        {banner.title && <b>{banner.title}</b>}
        {banner.subtitle && <span>{banner.subtitle}</span>}
        {link && (
          <span className="strip-banner-cta">
            Shop now <ArrowRight size={13} />
          </span>
        )}
      </div>
    </>
  );

  if (!link) return <div className="strip-banner">{inner}</div>;
  if (link.external) {
    return (
      <a className="strip-banner" href={link.href} target="_blank" rel="noopener noreferrer">
        {inner}
      </a>
    );
  }
  return <Link className="strip-banner" href={link.href}>{inner}</Link>;
}

function SubcategoryLinks({ category }: { category: CategoryNode }) {
  const children = Array.isArray(category.children) ? category.children : [];
  if (children.length === 0) return null;
  return (
    <div className="home-subcats">
      {children.slice(0, 4).map((child) => (
        <Link key={child.publicId || child.slug} href={categoryHref(child.slug)}>
          {child.name}
        </Link>
      ))}
      {children.length > 4 && (
        <Link href={categoryHref(category.slug)} className="home-subcats-more">
          +{children.length - 4} more
        </Link>
      )}
    </div>
  );
}

export default function HomeClient() {
  const router = useRouter();
  const [home, setHome] = useState<HomeFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [heroIndex, setHeroIndex] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    publicProductService
      .home()
      .then((data) => {
        if (!cancelled) setHome(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load homepage');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const heroes = useMemo(() => home?.heroBanners || [], [home]);
  const stripBanners = useMemo(() => home?.stripBanners || [], [home]);
  const topCategories = useMemo(() => home?.categories || [], [home]);
  const collections = useMemo(() => home?.collections || [], [home]);
  const bestSellers = useMemo(() => home?.bestSellers || [], [home]);

  useEffect(() => {
    if (heroes.length <= 1) return;
    const timer = setInterval(() => setHeroIndex((i) => (i + 1) % heroes.length), 6000);
    return () => clearInterval(timer);
  }, [heroes.length]);

  useEffect(() => {
    if (heroIndex >= heroes.length) setHeroIndex(0);
  }, [heroes.length, heroIndex]);

  const activeHero = heroes.length > 0 ? heroes[heroIndex % heroes.length] : null;
  const activeLink = bannerLink(activeHero);

  const marqueeItems = useMemo(() => {
    const names = new Set<string>();
    topCategories.forEach((c) => c.name && names.add(c.name));
    bestSellers.forEach((p) => p.name && names.add(p.name));
    return Array.from(names).slice(0, 10);
  }, [topCategories, bestSellers]);

  if (loading && !home) {
    return (
      <main>
        <StoreHeader showSubNav showLocation />
        <HeroSkeleton />
        <section className="wrap section">
          <div className="category-grid">
            {HOME_SKELETON_CATEGORIES.map((n) => (
              <div key={n} className="category category-skeleton">
                <div className="skeleton" style={{ width: '100%', height: '100%', borderRadius: 'inherit' }} />
              </div>
            ))}
          </div>
        </section>
        <section className="wrap section">
          <ProductGrid products={[]} loading skeletonCount={4} gridClassName="product-grid" />
        </section>
      </main>
    );
  }

  if (error && !home) {
    return (
      <main>
        <StoreHeader showSubNav showLocation />
        <div className="wrap page-loading">
          <h1>We could not load the store right now</h1>
          <p>{error}</p>
          <button type="button" className="btn primary" onClick={() => setReloadKey((k) => k + 1)}>
            Try again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main>
      <StoreHeader showSubNav showLocation />

      {heroes.length > 0 ? (
        <section className="hero">
          <div className="hero-bg" aria-hidden>
            {activeHero?.imageUrl && <img src={activeHero.imageUrl} alt="" />}
            <span className="hero-veil" />
          </div>
          <span className="hero-pattern" aria-hidden />
          <span className="hero-orb one" aria-hidden />
          <span className="hero-orb two" aria-hidden />

          <div className="wrap hero-inner">
            <div className="hero-copy">
              <span className="hero-badge"><Sparkles size={14} /> Authentic Bihari Flavours</span>
              <h1>{activeHero?.title || 'Taste the Soul of Bihar'}</h1>
              <p className="hero-desc">
                {activeHero?.subtitle || 'Handpicked regional foods, sweets and snacks delivered fresh across the USA.'}
              </p>
              <div className="hero-actions">
                <button type="button" className="btn primary" onClick={() => goToLink(router, activeLink)}>
                  Shop now <ArrowRight size={17} />
                </button>
                <Link className="btn ghost" href="/categories">Browse categories</Link>
              </div>
              <div className="hero-trust">
                <div className="hero-trust-text">
                  <span className="hero-stars">★★★★★</span>
                  <small><b>4.9/5</b> loved by 2,000+ families</small>
                </div>
              </div>
            </div>

            <div className="hero-visual">
              <span className="hero-ring" aria-hidden />
              <div
                className="hero-main"
                role="button"
                tabIndex={0}
                onClick={() => goToLink(router, activeLink)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    goToLink(router, activeLink);
                  }
                }}
              >
                {activeHero?.imageUrl ? (
                  <img src={activeHero.imageUrl} alt={activeHero.title || 'Featured products'} />
                ) : (
                  <div className="hero-main-fallback"><UtensilsCrossed size={46} strokeWidth={1.2} /></div>
                )}
                <div className="hero-float card-a">
                  <span className="ico"><Leaf size={18} /></span>
                  <div><b>Farm-sourced</b><small>100% authentic</small></div>
                </div>
                <div className="hero-float card-b">
                  <span className="ico"><Truck size={18} /></span>
                  <div><b>Fast shipping</b><small>Across the USA</small></div>
                </div>
              </div>

              {heroes.length > 1 && (
                <div className="hero-dots">
                  {heroes.map((h, i) => (
                    <button
                      key={h.publicId || i}
                      type="button"
                      className={`hero-dot ${i === heroIndex ? 'active' : ''}`}
                      aria-label={`Go to slide ${i + 1}`}
                      onClick={() => setHeroIndex(i)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {marqueeItems.length > 0 && (
            <div className="hero-marquee" aria-hidden>
              <div className="hero-marquee-track">
                {[0, 1].map((group) => (
                  <div className="hero-marquee-group" key={group}>
                    {marqueeItems.map((item) => (
                      <span key={`${group}-${item}`}><Sparkles size={13} /> {item}</span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="hero hero-static">
          <span className="hero-pattern" aria-hidden />
          <span className="hero-orb one" aria-hidden />
          <span className="hero-orb two" aria-hidden />
          <div className="wrap hero-inner single">
            <div className="hero-copy">
              <span className="hero-badge"><Sparkles size={14} /> Authentic Bihari Flavours</span>
              <h1>Taste the Soul of Bihar</h1>
              <p className="hero-desc">
                Handpicked regional foods, sweets and snacks sourced from trusted makers and delivered across the USA.
              </p>
              <div className="hero-actions">
                <Link className="btn primary" href="/shop">Shop all products <ArrowRight size={17} /></Link>
                <Link className="btn ghost" href="/categories">Browse categories</Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {stripBanners.length > 0 && (
        <section className="wrap strip-banners-section">
          <div className={`strip-banners${stripBanners.length === 1 ? ' single' : ''}`}>
            {stripBanners.map((banner, i) => (
              <BannerCard key={banner.publicId || i} banner={banner} />
            ))}
          </div>
        </section>
      )}

      <section className="section categories-section" id="categories">
        <div className="wrap">
          <div className="section-head categories-head">
            <div>
              <p className="eyebrow categories-eyebrow"><Sparkles size={13} /> EXPLORE OUR COLLECTION</p>
              <h2>Shop by <em>category</em></h2>
              <p className="section-sub">Curated regional staples, festive sweets and homestyle snacks from across Bihar.</p>
            </div>
            <Link className="btn-outline-pill" href="/categories">
              View all categories <ArrowRight size={15} />
            </Link>
          </div>

          {topCategories.length > 0 ? (
            <div className="category-grid home-category-grid">
              {topCategories.map((category) => (
                <div className="home-category" key={category.publicId || category.slug}>
                  <Link className="category" href={categoryHref(category.slug)}>
                    {category.imageUrl ? (
                      <img src={category.imageUrl} alt={category.name} loading="lazy" />
                    ) : (
                      <div className="category-fallback" aria-hidden>
                        <UtensilsCrossed size={24} strokeWidth={1.5} />
                      </div>
                    )}
                    <span className="category-scrim" aria-hidden />
                    <div className="category-overlay">
                      <div className="category-top">
                        <span className="category-arrow" aria-hidden>
                          <ChevronRight size={13} />
                        </span>
                      </div>
                      <div className="category-content">
                        <h3>{category.name}</h3>
                        {category.description && <p className="category-desc">{category.description}</p>}
                        <span className="category-cta">Explore <ArrowRight size={12} /></span>
                      </div>
                    </div>
                  </Link>
                  <SubcategoryLinks category={category} />
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">No categories available.</div>
          )}
        </div>
      </section>

      {collections.map((collection) => (
        <section className="section wrap home-collection" key={collection.slug}>
          <div className={`home-collection-head${collection.imageUrl ? ' has-image' : ''}`}>
            {collection.imageUrl && (
              <Link href={collectionHref(collection.slug)} className="home-collection-image">
                <img src={collection.imageUrl} alt={collection.name} loading="lazy" />
              </Link>
            )}
            <div className="home-collection-copy">
              <p className="eyebrow">Collection</p>
              <h2>{collection.name}</h2>
              {collection.description && <p className="section-sub">{collection.description}</p>}
              <Link className="btn ghost small" href={collectionHref(collection.slug)}>
                View collection <ArrowRight size={15} />
              </Link>
            </div>
          </div>
          {collection.products && collection.products.length > 0 ? (
            <ProductGrid products={collection.products.slice(0, 8)} gridClassName="product-grid" />
          ) : (
            <div className="empty-state">No products in this collection yet.</div>
          )}
        </section>
      ))}

      <section className="section products-section" id="products">
        <div className="wrap">
          <div className="section-head">
            <div>
              <p className="eyebrow">HANDPICKED FOR YOU</p>
              <h2>Best sellers</h2>
            </div>
            <Link className="text-link" href="/shop?sort=popular">View all <ArrowRight size={16} /></Link>
          </div>
          <ProductGrid
            products={bestSellers}
            gridClassName="product-grid"
            emptyTitle="No products available"
            emptyText="Please check back soon for new arrivals."
            emptyAction={<Link className="btn primary" href="/shop">Browse the shop</Link>}
          />
        </div>
      </section>

      <section className="story wrap" id="story">
        <div className="story-copy">
          <p className="eyebrow">THE BIHAR BASKET STORY</p>
          <h2>Bringing the authentic taste of Bihar to America</h2>
          <p>
            Every product carries the flavour, tradition and heritage of Bihar. We bring carefully selected regional
            food products from trusted producers in Bihar directly to customers across the United States.
          </p>
          <div className="stats">
            <div><b>40+</b><span>Regional<br />favourites</span></div>
            <div><b>12</b><span>Trusted artisan<br />partners</span></div>
            <div><b>50</b><span>States we<br />deliver to</span></div>
          </div>
        </div>
      </section>

      <section className="benefits">
        <div className="wrap benefit-grid">
          {[
            ['Authentic products', 'Sourced from the heart of Bihar'],
            ['Carefully selected', 'Quality you can taste'],
            ['Secure payments', 'Shop with confidence'],
            ['Doorstep delivery', 'Across all 50 states'],
          ].map(([title, text]) => (
            <div className="benefit" key={title}>
              <i aria-hidden><Leaf size={18} /></i>
              <div><b>{title}</b><span>{text}</span></div>
            </div>
          ))}
        </div>
      </section>

      <footer id="footer">
        <div className="wrap footer-grid">
          <div className="footer-brand">
            <div className="brand">
              <span className="brand-mark">BB</span>
              <div><strong>BIHAR</strong><small>BASKET</small></div>
            </div>
            <p>Authentic flavours.<br />Shared with love.</p>
          </div>
          <div>
            <h4>Shop</h4>
            <Link href="/shop">All Products</Link>
            <Link href="/categories">Categories</Link>
            <Link href="/shop?sort=popular">Best sellers</Link>
          </div>
          <div>
            <h4>About</h4>
            <Link href="/#story">Our story</Link>
          </div>
          <div>
            <h4>Help</h4>
            <a href="#footer">Shipping &amp; delivery</a>
            <a href="#footer">Returns &amp; refunds</a>
            <a href="#footer">FAQ</a>
          </div>
          <div className="footer-contact">
            <h4>Questions?</h4>
            <p>hello@biharbasket.com<br />+1 (800) 247-4247</p>
            <small>Mon-Fri, 9am-5pm EST</small>
          </div>
        </div>
        <div className="wrap footer-bottom">
          <span>© 2024 Bihar Basket. Made with love from Bihar.</span>
          <span>USD · English · Terms</span>
        </div>
      </footer>
    </main>
  );
}
