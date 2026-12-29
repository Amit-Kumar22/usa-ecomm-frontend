import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

interface HomeSectionHeadProps {
  /** Id of the heading, for the section's aria-labelledby. */
  id?: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  /** Shown beside the title, e.g. the LIVE badge. */
  badge?: React.ReactNode;
  /** Where "View All" goes; no link without it. */
  href?: string;
  linkLabel?: string;
}

/** The one heading style of the homepage's sections (components/catalog/home.css). */
export default function HomeSectionHead({ id, eyebrow, title, subtitle, badge, href, linkLabel = 'View All' }: HomeSectionHeadProps) {
  return (
    <div className="section-head home-head">
      <div className="home-head-text">
        <p className="eyebrow">{eyebrow}</p>
        <div className="home-head-title"><h2 id={id}>{title}</h2>{badge}</div>
        {subtitle && <p className="home-head-sub">{subtitle}</p>}
      </div>
      {href && <Link className="text-link section-link" href={href}>{linkLabel} <ArrowRight size={15} aria-hidden="true" /></Link>}
    </div>
  );
}
