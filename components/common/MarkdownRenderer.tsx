import React from 'react';
import Link from 'next/link';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export function sanitizeMarkdownUrl(raw: string): string {
  const url = (raw || '').trim();
  if (!url) return '';
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  if (url.startsWith('#')) return url;
  try {
    const parsed = new URL(url);
    if (['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol)) {
      return url;
    }
    return '';
  } catch {
    return '';
  }
}

export default function MarkdownRenderer({ content }: { content: string }) {
  return (
    <div className="markdown-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={(uri) => sanitizeMarkdownUrl(uri)}
        components={{
          a: ({ href, title, children }) => {
            const safeHref = sanitizeMarkdownUrl(href || '');
            if (!safeHref) {
              return <span>{children}</span>;
            }
            if (safeHref.startsWith('/')) {
              return (
                <Link href={safeHref} title={title}>
                  {children}
                </Link>
              );
            }
            const isExternal =
              safeHref.startsWith('http://') || safeHref.startsWith('https://');
            return (
              <a
                href={safeHref}
                title={title}
                target={isExternal ? '_blank' : undefined}
                rel={isExternal ? 'noopener noreferrer' : undefined}
              >
                {children}
              </a>
            );
          },
          img: ({ src, alt, title }) => {
            const safeSrc = sanitizeMarkdownUrl(typeof src === 'string' ? src : '');
            if (
              !safeSrc ||
              !(
                safeSrc.startsWith('https://') ||
                safeSrc.startsWith('http://') ||
                safeSrc.startsWith('/')
              )
            ) {
              return null;
            }
            return (
              <img
                src={safeSrc}
                alt={alt || ''}
                title={title}
                loading="lazy"
                style={{ maxWidth: '100%', borderRadius: 10 }}
              />
            );
          },
          table: ({ children }) => (
            <div className="markdown-table-wrap">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {content || ''}
      </ReactMarkdown>
    </div>
  );
}
