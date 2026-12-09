'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, MapPin, PackageCheck, Plane, Sparkles, UtensilsCrossed } from 'lucide-react';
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

  if (loading && !home) {
    return (
      <main className="home-page">
        <StoreHeader showSubNav showLocation />
        <div className="home-hero-skeleton"><HeroSkeleton /></div>
        <section className="wrap section home-categories">
          <div className="section-head"><div className="skeleton" style={{ width: 180, height: 24 }} /></div>
          <div className="home-category-grid">
            {HOME_SKELETON_CATEGORIES.map((n) => (
              <div key={n} className="home-category">
                <div className="skeleton home-category-skeleton" />
                <div className="skeleton" style={{ width: '72%', height: 12, margin: '9px auto' }} />
              </div>
            ))}
          </div>
        </section>
        <section className="wrap section home-products">
          <ProductGrid products={[]} loading skeletonCount={4} gridClassName="product-grid" />
        </section>
      </main>
    );
  }

  if (error && !home) {
    return (
      <main className="home-page">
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
    <main className="home-page">
      <StoreHeader showSubNav showLocation />

      {heroes.length > 0 ? (
        <section className="hero home-hero">
          <div className="hero-bg" aria-hidden>
            {activeHero?.imageUrl && <img src={activeHero.imageUrl} alt="" />}
          </div>

          <div className="wrap hero-inner">
            <div className="hero-copy">
              <span className="hero-badge"><Sparkles size={13} /> FROM BIHAR, WITH LOVE</span>
              <h1>{activeHero?.title || 'The taste of Bihar, delivered across the USA'}</h1>
              <p className="hero-desc">
                {activeHero?.subtitle || 'Discover thekua, khaja, sattu and other regional favourites, carefully selected from trusted makers.'}
              </p>
              <div className="hero-actions">
                <button type="button" className="btn primary" onClick={() => goToLink(router, activeLink)}>
                  Shop classics <ArrowRight size={15} />
                </button>
                <Link className="btn ghost" href="#shipping-steps">How shipping works</Link>
              </div>
            </div>

            <div className="hero-visual">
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
        </section>
      ) : (
        <section className="hero home-hero hero-static">
          <div className="wrap hero-inner single">
            <div className="hero-copy">
              <span className="hero-badge"><Sparkles size={13} /> FROM BIHAR, WITH LOVE</span>
              <h1>The taste of Bihar, delivered across the USA</h1>
              <p className="hero-desc">
                Discover thekua, khaja, sattu and other regional favourites, carefully selected from trusted makers.
              </p>
              <div className="hero-actions">
                <Link className="btn primary" href="/shop">Shop classics <ArrowRight size={15} /></Link>
                <Link className="btn ghost" href="#shipping-steps">How shipping works</Link>
              </div>
            </div>
            <div className="hero-visual">
              <div className="hero-main home-hero-placeholder" aria-hidden>
                <UtensilsCrossed size={42} strokeWidth={1.2} />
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

      <section className="section categories-section home-categories" id="categories">
        <div className="wrap">
          <div className="section-head categories-head">
            <div>
              <h2>Shop by category</h2>
            </div>
            <Link className="text-link" href="/categories">View all <ArrowRight size={15} /></Link>
          </div>

          {topCategories.length > 0 ? (
            <div className="category-grid home-category-grid">
              {topCategories.map((category) => (
                <div className="home-category" key={category.publicId || category.slug}>
                  <Link className="home-category-link" href={categoryHref(category.slug)}>
                    <span className="home-category-image">
                    {category.imageUrl ? (
                      <img src={category.imageUrl} alt={category.name} loading="lazy" />
                    ) : (
                      <span className="home-category-fallback" aria-hidden />
                    )}
                    </span>
                    <span className="home-category-name">{category.name}</span>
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

      <section className="section products-section home-products" id="products">
        <div className="wrap">
          <div className="section-head">
            <div>
              <h2>Bestsellers</h2>
            </div>
            <Link className="text-link" href="/shop?sort=popular">View all <ArrowRight size={15} /></Link>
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

      <section className="home-steps-section" id="shipping-steps">
        <span id="story" className="home-story-anchor" aria-hidden />
        <div className="wrap home-steps">
          {[
            { title: 'Made in Bihar', text: 'Regional favourites made by trusted makers and artisans.', Icon: MapPin },
            { title: 'Checked and packed', text: 'Carefully packed to help every order arrive in great shape.', Icon: PackageCheck },
            { title: 'Shipped to the USA', text: 'Traditional flavours delivered to your doorstep.', Icon: Plane },
          ].map(({ title, text, Icon }, index) => (
            <article className="home-step" key={title}>
              <span className="home-step-number">{index + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
              <Icon className="home-step-icon" size={21} strokeWidth={1.7} aria-hidden />
            </article>
          ))}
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

    </main>
  );
}
