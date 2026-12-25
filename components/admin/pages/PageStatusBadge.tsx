import React from 'react';

interface PageStatusBadgeProps {
  exists: boolean;
  published: boolean;
}

export default function PageStatusBadge({
  exists,
  published,
}: PageStatusBadgeProps) {
  if (!exists) {
    return (
      <span
        className="badge"
        style={{ background: '#eceae4', color: '#4b5563' }}
      >
        Not Created
      </span>
    );
  }
  if (published) {
    return <span className="badge green">Published</span>;
  }
  return <span className="badge saffron">Unpublished</span>;
}
