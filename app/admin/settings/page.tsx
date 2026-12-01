'use client';

import React from 'react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';

function SettingsInner() {
  const { user, logout, logoutAll } = useAuth();
  return (
    <>
      <h1 className="page-title">Settings</h1>
      <p className="page-sub">Account and store preferences.</p>
      <div className="panel" style={{ maxWidth: 640 }}>
        <div className="panel-head"><h3>Admin account</h3></div>
        <div className="data-list">
          <div className="data-row"><div><b>{user?.fullName || 'Administrator'}</b><small>{user?.email}</small></div><span className="badge green">{user?.role}</span></div>
        </div>
        <div className="btn-row">
          <button className="btn danger" style={{ background: '#fdecec', color: '#b42318' }} onClick={() => logoutAll()}>Logout all devices</button>
          <button className="btn ghost" onClick={logout}>Logout</button>
        </div>
      </div>
      <div className="panel" style={{ maxWidth: 640 }}>
        <div className="panel-head"><h3>Store</h3></div>
        <p className="muted">Store configuration (currency, shipping, tax) will be available once the settings API is confirmed.</p>
      </div>
    </>
  );
}

export default function AdminSettingsPage() {
  return <AdminLayout><SettingsInner /></AdminLayout>;
}