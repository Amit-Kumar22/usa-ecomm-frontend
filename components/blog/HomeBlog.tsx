'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, RotateCw } from 'lucide-react';
import BlogCard, { BlogCardSkeletons } from './BlogCard';
import { BLOG_PATH } from '../../lib/blog';
import { publicBlogService } from '../../services/public/public-blog.service';
import type { BlogPostSummary } from '../../types/blog.types';
import './blog.css';

const SHOWN = 4;

/** Homepage: the newest posts. Shows nothing until something has been published. */
export default function HomeBlog() {
  const [posts, setPosts] = useState<BlogPostSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    return publicBlogService.list({ page: 0, size: SHOWN })
      .then((res) => setPosts(res.content), () => setFailed(true));
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (posts && posts.length === 0) return null;

  return (
    <section className="section home-blog" aria-labelledby="home-blog-title" aria-busy={!posts && !failed}>
      <div className="wrap">
        <div className="home-blog-head">
          <div>
            <p className="blog-label">FROM OUR KITCHEN</p>
            <h2 id="home-blog-title">Stories, Recipes &amp; Traditions</h2>
            <p>Discover authentic Bihari recipes, food stories, and traditions.</p>
          </div>
          <Link className="blog-button" href={BLOG_PATH}>View All Blogs <ArrowRight size={14} aria-hidden="true" /></Link>
        </div>
        {posts?.length === 1 ? (
          // One small card would leave the row empty.
          <BlogCard post={posts[0]} variant="lead" />
        ) : posts ? (
          <div className="blog-grid is-compact">
            {posts.map((post) => <BlogCard key={post.slug} post={post} variant="compact" />)}
          </div>
        ) : failed ? (
          <div className="blog-inline-error" role="alert">
            <span>We couldn&apos;t load the latest posts right now.</span>
            <button type="button" onClick={load}><RotateCw size={14} aria-hidden="true" /> Try again</button>
          </div>
        ) : <BlogCardSkeletons count={SHOWN} compact />}
      </div>
    </section>
  );
}
