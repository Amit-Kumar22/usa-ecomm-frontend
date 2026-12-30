'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles, Truck, UtensilsCrossed } from 'lucide-react';
import StoreHeader from '../layout/StoreHeader';
import HomeBlog from '../blog/HomeBlog';
import ProductGrid from './ProductGrid';
import HomeSectionHead from './HomeSectionHead';
import { HomeComboOffers } from '../combos/ComboOffers';
import HomeSales from '../sales/HomeSales';
import HomeSubscriptions from '../subscriptions/HomeSubscriptions';
import RecentlyViewedSection from '../recently-viewed/RecentlyViewedSection';
import { publicProductService } from '../../services/public/public-product.service';
import { bannerLink, categoryHref, collectionHref, moneyNumber } from '../../lib/catalog';
import { useCurrency } from '../../context/CurrencyContext';
import { useStoreInfo } from '../../context/StoreInfoContext';
import { useSales } from '../../context/SaleContext';
import type { Banner, HomeCollection, HomeFeed } from '../../types/product.types';
import type { CategoryNode } from '../../types/category.types';
import './home.css';
import './home-deals.css';

const SKELETON_CATS = [0, 1, 2, 3, 4, 5];

function DiyaIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 2.5c-1.6 2.2-3.1 4.1-3.1 6.4 0 1.9 1.3 3.2 3.1 3.2s3.1-1.3 3.1-3.2c0-2.3-1.5-4.2-3.1-6.4Z" fill="#F2C14E" />
      <path d="M16 5.2c-.7 1.2-1.3 2.2-1.3 3.3 0 .8.5 1.3 1.3 1.3s1.3-.5 1.3-1.3c0-1.1-.6-2.1-1.3-3.3Z" fill="#FFF2B0" />
      <path d="M15.2 11.6h1.6v3.7h-1.6z" fill="#D6A64E" />
      <path d="M3.3 17.1c1.4 6.3 5.9 10.1 12.7 10.1s11.3-3.8 12.7-10.1H3.3Z" fill="#D6A64E" />
      <path d="M4 17.2c3.1 2.6 20.9 2.6 24 0" fill="none" stroke="#F6D991" strokeLinecap="round" strokeWidth="1.5" />
      <path d="M8 28.5h16" fill="none" stroke="#E8C06F" strokeLinecap="round" strokeWidth="1.5" />
    </svg>
  );
}

function HeroSkeleton() {
  return (
    <section className="hero hero-template">
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <div className="skeleton" style={{ width: 220, height: 22, borderRadius: 999, marginBottom: 18 }} />
          <div className="skeleton" style={{ width: '78%', height: 46, marginBottom: 10 }} />
          <div className="skeleton" style={{ width: '58%', height: 46, marginBottom: 20 }} />
          <div className="skeleton" style={{ width: '72%', height: 14, marginBottom: 8 }} />
          <div className="skeleton" style={{ width: '64%', height: 14, marginBottom: 24 }} />
          <div style={{ display: 'flex', gap: 12 }}>
            <div className="skeleton" style={{ width: 170, height: 44, borderRadius: 999 }} />
            <div className="skeleton" style={{ width: 150, height: 44, borderRadius: 999 }} />
          </div>
        </div>
        <div className="hero-visual"><div className="skeleton hero-visual-skeleton" /></div>
      </div>
    </section>
  );
}

function ArchCategoryCard({ category }: { category: CategoryNode }) {
  return (
    <Link className="arch-category" href={categoryHref(category.slug)}>
      <span className="arch-category-frame">
        <span className="arch-category-media">
          {category.imageUrl ? (
            <img src={category.imageUrl} alt={category.name} loading="lazy" />
          ) : (
            <span className="arch-category-fallback" aria-hidden><UtensilsCrossed size={28} strokeWidth={1.2} /></span>
          )}
        </span>
      </span>
      <span className="arch-category-name">{category.name}</span>
    </Link>
  );
}

function PromoBannerCard({ banner, collections }: { banner: Banner; collections: HomeCollection[] }) {
  const link = bannerLink(banner, collections);
  const content = (
    <>
      <div className="promo-collection-media">
        {banner.imageUrl ? <img src={banner.imageUrl} alt={banner.title || 'Collection'} loading="lazy" /> : <span className="promo-collection-fallback"><Sparkles size={24} /></span>}
      </div>
      <div className="promo-collection-copy">
        <span className="promo-collection-tag">Curated</span>
        <h3>{banner.title || 'Festive Collection'}</h3>
        {banner.subtitle && <p>{banner.subtitle}</p>}
        {link && <span className="promo-collection-cta">Shop now <ArrowRight size={13} /></span>}
      </div>
    </>
  );
  if (!link) return <div className="promo-collection-card">{content}</div>;
  if (link.external) return <a className="promo-collection-card" href={link.href} target="_blank" rel="noopener noreferrer">{content}</a>;
  return <Link className="promo-collection-card" href={link.href}>{content}</Link>;
}

export default function HomeClient() {
  const { format: formatMoney } = useCurrency();
  const store = useStoreInfo();
  // A failure only hides the sales section.
  const { sales, loading: salesLoading } = useSales();
  const freeShippingFrom = store?.freeShippingThreshold ? formatMoney(store.freeShippingThreshold) : '';
  const [home, setHome] = useState<HomeFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [heroIndex, setHeroIndex] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    publicProductService.home()
      .then((data) => { if (!cancelled) setHome(data); })
      .catch((err: unknown) => { if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load homepage'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [reloadKey]);

  const heroes = useMemo(() => home?.heroBanners || [], [home]);
  const stripBanners = useMemo(() => home?.stripBanners || [], [home]);
  const topCategories = useMemo(() => home?.categories || [], [home]);
  const collections = useMemo(() => home?.collections || [], [home]);
  const bestSellers = useMemo(() => home?.bestSellers || [], [home]);
  const featuredCollection = collections[0] || null;
  // Cheapest product price in the featured collection, for the "From $x" label.
  const featuredFrom = useMemo(() => {
    let best: { n: number; money: NonNullable<HomeFeed['bestSellers'][number]['price']> } | null = null;
    for (const p of featuredCollection?.products || []) {
      const n = moneyNumber(p.price);
      if (p.price && n !== null && (!best || n < best.n)) best = { n, money: p.price };
    }
    return best?.money ?? null;
  }, [featuredCollection]);
  const promoCards = (stripBanners.length > 0 ? stripBanners : []).slice(0, 3);
  const promoCount = promoCards.length || Math.min(collections.length, 3) || 1;

  useEffect(() => {
    if (heroes.length <= 1) return;
    const timer = setInterval(() => setHeroIndex((i) => (i + 1) % heroes.length), 6000);
    return () => clearInterval(timer);
  }, [heroes.length]);
  useEffect(() => { if (heroIndex >= heroes.length) setHeroIndex(0); }, [heroes.length, heroIndex]);

  const activeHero = heroes.length > 0 ? heroes[heroIndex % heroes.length] : null;
  const heroTitle = activeHero?.title || 'Shaadi Ki Mithaas,\nStraight From Bihar';
  const heroDesc = activeHero?.subtitle || 'Discover authentic Thekua, Khaja, Tilkut and traditional Bihari delicacies, carefully prepared in Bihar and delivered across the USA.';
  const heroTitleParts = heroTitle.split('\n');

  if (loading && !home) {
    return (
      <main className="home-page">
        <StoreHeader showSubNav />
        <HeroSkeleton />
        <section className="section categories-section"><div className="wrap"><div className="section-head section-head-center"><div className="skeleton" style={{ width: 220, height: 28, margin: '0 auto' }} /></div><div className="arch-category-grid">{SKELETON_CATS.map((n) => <div key={n} className="arch-category"><div className="skeleton arch-skeleton" /><div className="skeleton" style={{ width: 70, height: 10, margin: '10px auto 0' }} /></div>)}</div></div></section>
        <section className="section"><div className="wrap"><ProductGrid products={[]} loading skeletonCount={4} gridClassName="product-grid" /></div></section>
      </main>
    );
  }

  if (error && !home) {
    return (
      <main className="home-page">
        <StoreHeader showSubNav />
        <div className="wrap page-loading">
          <h1>We could not load the store right now</h1>
          <p>{error}</p>
          <button type="button" className="btn primary" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>
        </div>
      </main>
    );
  }

  return (
    <main className="home-page">
      <StoreHeader showSubNav />

      <section className="hero hero-template">
        <div className="hero-pattern" aria-hidden />
        <div className="hero-gold-border hero-gold-border-top" aria-hidden />
        <div className="hero-gold-border hero-gold-border-bottom" aria-hidden />
        <div className="wrap hero-inner">
          <div className="hero-copy">
            <span className="hero-badge"><span className="hero-badge-dot" aria-hidden />Wedding Season – Shagun Boxes Now Open</span>
            <h1>
              {heroTitleParts[0]}
              {heroTitleParts[1] && <><br /><em>{heroTitleParts.slice(1).join(' ')}</em></>}
            </h1>
            <p className="hero-desc">{heroDesc}</p>
            <div className="hero-actions">
              {/* The hero always opens the full Shop page, unfiltered (it used to search "shagun", which matched nothing). */}
              <Link className="btn primary hero-cta" href="/shop">
                Shop Now <ArrowRight size={15} />
              </Link>
              <Link className="btn ghost hero-cta-ghost" href="/shop">All Sweets &amp; Snacks</Link>
            </div>
            <p className="hero-note"><Truck size={14} /> {freeShippingFrom ? `Free shipping on orders over ${freeShippingFrom} · ` : ''}Delivered across the USA</p>
          </div>

          <div className="hero-visual">
            <div className="hero-frame">
              <div className="hero-frame-arch" aria-hidden />
              {/* Every hero image opens the main Shop page. */}
              <Link className="hero-main" href="/shop" aria-label="Shop all products">
                {activeHero?.imageUrl ? (
                  <img src={activeHero.imageUrl} alt={activeHero.title || 'Bihari delicacies'} />
                ) : (
                  <div className="hero-main-fallback">
                    <div className="hero-fallback-art">
                      <span className="hero-fallback-motif">❖</span>
                      <UtensilsCrossed size={54} strokeWidth={1.1} />
                      <span className="hero-fallback-label">Authentic Flavours of Bihar</span>
                    </div>
                  </div>
                )}
              </Link>
              {heroes.length > 1 && (
                <div className="hero-dots">
                  {heroes.map((h, i) => (
                    <button key={h.publicId || i} type="button" className={`hero-dot ${i === heroIndex ? 'active' : ''}`} aria-label={`Go to slide ${i + 1}`} onClick={() => setHeroIndex(i)} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <HomeSales sales={sales} loading={salesLoading} />

      <section className="section categories-section" id="categories">
        <div className="wrap">
          <div className="section-head section-head-center">
            <p className="eyebrow">Handpicked Traditions</p>
            <h2>Shop by <em>Category</em></h2>
            <span className="section-ornament" aria-hidden><span /></span>
          </div>
          {topCategories.length > 0 ? (
            <div className="arch-category-grid">
              {topCategories.slice(0, 6).map((category) => <ArchCategoryCard key={category.publicId || category.slug} category={category} />)}
            </div>
          ) : (
            <div className="empty-state">No categories available.</div>
          )}
        </div>
      </section>

      <HomeComboOffers />

      <section className="section promo-collections-section">
        <div className="promo-collections-pattern" aria-hidden />
        <div className="wrap promo-collections-layout" data-count={promoCount}>
          <div className="promo-feature-card">
            <div className="promo-feature-media">
              {featuredCollection?.imageUrl ? (
                <img src={featuredCollection.imageUrl} alt={featuredCollection.name} loading="lazy" />
              ) : bestSellers[0]?.imageUrl ? (
                <img src={bestSellers[0].imageUrl} alt={featuredCollection?.name || 'Festive collection'} loading="lazy" />
              ) : (
                <div className="promo-feature-fallback"><span className="promo-fallback-motif">✺</span><UtensilsCrossed size={40} strokeWidth={1} /></div>
              )}
            </div>
            <div className="promo-feature-copy">
              <p className="eyebrow">Wedding &amp; Festive Specials</p>
              <h2>{featuredCollection?.name || 'Shaadi Ka Shagun Box'}</h2>
              <p>{featuredCollection?.description || 'Beautifully curated traditional gift boxes filled with authentic Bihari sweets and snacks — perfect for weddings, festivals and celebrations.'}</p>
              <div className="promo-feature-actions">
                <Link className="btn primary" href={featuredCollection ? collectionHref(featuredCollection.slug) : '/shop'}>Explore Collection</Link>
                {featuredFrom && <span className="promo-feature-price">From {formatMoney(featuredFrom)}</span>}
              </div>
            </div>
          </div>

          <div className="promo-collection-list">
            {promoCards.length > 0 ? promoCards.map((banner, i) => <PromoBannerCard key={banner.publicId || i} banner={banner} collections={collections} />) : (
              collections.slice(0, 3).map((col) => (
                <Link key={col.slug} className="promo-collection-card" href={collectionHref(col.slug)}>
                  <div className="promo-collection-media">
                    {col.imageUrl ? <img src={col.imageUrl} alt={col.name} loading="lazy" /> : <span className="promo-collection-fallback"><Sparkles size={22} /></span>}
                  </div>
                  <div className="promo-collection-copy">
                    <span className="promo-collection-tag">Collection</span>
                    <h3>{col.name}</h3>
                    {col.description && <p>{col.description}</p>}
                    <span className="promo-collection-cta">Shop now <ArrowRight size={13} /></span>
                  </div>
                </Link>
              ))
            )}
            {promoCards.length === 0 && collections.length === 0 && (
              <Link className="promo-collection-card promo-collection-card-empty" href="/shop">
                <div className="promo-collection-copy">
                  <span className="promo-collection-tag">SanskarVirasat</span>
                  <h3>Discover our range</h3>
                  <p>Authentic sweets, snacks and pickles made in Bihar.</p>
                  <span className="promo-collection-cta">Shop all <ArrowRight size={13} /></span>
                </div>
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="section products-section home-products" id="products">
        <div className="wrap">
          <HomeSectionHead eyebrow="Our Most Loved" title="Bestsellers" href="/shop?sort=popular" />
          <ProductGrid
            products={bestSellers}
            gridClassName="product-grid"
            emptyTitle="No products available"
            emptyText="Please check back soon for new arrivals."
            emptyAction={<Link className="btn primary" href="/shop">Browse the shop</Link>}
          />
        </div>
      </section>

      <div className="wrap deal-panels">
        <HomeSubscriptions />
      </div>

      {/* The slider's compact cards are styled for the product page. */}
      <div className="wrap product-page home-recently-viewed">
        <RecentlyViewedSection />
      </div>

      <HomeBlog />

      <section className="home-benefits" id="shipping-steps">
        <span id="story" className="home-story-anchor" aria-hidden />
        <div className="home-benefits-pattern" aria-hidden />
        <div className="wrap home-benefits-inner">
          {[
            { title: 'Made in Bihar', text: 'Sourced directly from traditional makers and artisan families across Bihar.' },
            { title: 'Checked & Packed', text: 'Every order is quality-checked and carefully packed to preserve freshness.' },
            { title: 'Shipped Across the USA', text: 'Delivered safely to your doorstep anywhere in the United States.' },
          ].map(({ title, text }) => (
            <article className="home-benefit" key={title}>
              <span className="home-benefit-icon"><DiyaIcon /></span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {collections.map((collection, index) => (
        <section
          className="section wrap home-collection"
          key={collection.slug}
          style={{ '--cards': Math.min(collection.products?.length ?? 0, 4) } as React.CSSProperties}
        >
          <div className={`home-collection-head${collection.imageUrl && index > 0 ? ' has-image' : ''}`}>
            {collection.imageUrl && index > 0 && (
              <Link href={collectionHref(collection.slug)} className="home-collection-image">
                <img src={collection.imageUrl} alt={collection.name} loading="lazy" />
              </Link>
            )}
            <div className="home-collection-copy">
              <p className="eyebrow">Collection</p>
              <h2>{collection.name}</h2>
              {collection.description && <p className="section-sub">{collection.description}</p>}
              <Link className="btn ghost small" href={collectionHref(collection.slug)}>View collection <ArrowRight size={15} /></Link>
            </div>
          </div>
          {collection.products && collection.products.length > 0 ? (
            <ProductGrid products={collection.products.slice(0, 4)} gridClassName="product-grid" />
          ) : (
            <div className="empty-state">No products in this collection yet.</div>
          )}
        </section>
      ))}
    </main>
  );
}
