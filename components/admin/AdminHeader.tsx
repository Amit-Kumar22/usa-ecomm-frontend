'use client';

import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'next/navigation';

export default function AdminHeader() {
  const { user, logout } = useAuth();
  const router = useRouter();
  return (
    <header className="admin-header">
      <div className="admin-header-title">Admin Panel</div>
      <div className="admin-header-actions">
        <span className="admin-user">{user?.fullName || user?.email}</span>
        <button className="btn ghost small" onClick={() => { logout(); router.push('/'); }}>Logout</button>
      </div>
    </header>
  );
}