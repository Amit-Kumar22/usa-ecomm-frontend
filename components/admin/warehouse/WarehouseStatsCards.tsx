'use client';

import React from 'react';
import {
  BellRing,
  CheckCircle2,
  ClipboardList,
  FileWarning,
  Package,
  PackageCheck,
  Plane,
  Repeat,
  ScanLine,
  Ship,
  Truck,
} from 'lucide-react';
import type { WarehouseDashboardStats } from '../../../types/warehouse.types';

interface WarehouseStatsCardsProps {
  stats: WarehouseDashboardStats;
  loading?: boolean;
  limited?: boolean;
}

const cards = [
  { key: 'pendingOrders', label: 'Pending orders', icon: ClipboardList, tone: 'saffron' },
  { key: 'readyForPicking', label: 'Ready for picking', icon: Package, tone: 'blue' },
  { key: 'pickingInProgress', label: 'Picking in progress', icon: ScanLine, tone: 'saffron' },
  { key: 'readyForPacking', label: 'Ready for packing', icon: PackageCheck, tone: 'blue' },
  { key: 'readyToShip', label: 'Ready to ship', icon: Truck, tone: 'green' },
  { key: 'shippedOrders', label: 'Shipped orders', icon: Plane, tone: 'blue' },
  { key: 'replacementShipments', label: 'Replacement shipments', icon: Repeat, tone: 'red' },
  { key: 'inTransit', label: 'In transit', icon: Ship, tone: 'blue' },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2, tone: 'green' },
  { key: 'priorNoticeRequired', label: 'Prior notice needed', icon: BellRing, tone: 'red' },
  { key: 'documentsRequired', label: 'Documents needed', icon: FileWarning, tone: 'red' },
] as const;

export default function WarehouseStatsCards({ stats, loading, limited }: WarehouseStatsCardsProps) {
  return (
    <>
      <div className="warehouse-stats">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div className={`warehouse-stat tone-${card.tone}`} key={card.key}>
              <span className="warehouse-stat-icon"><Icon size={15} /></span>
              <div>
                <span>{card.label}</span>
                {loading ? (
                  <span className="skeleton" style={{ display: 'block', width: 32, height: 16, marginTop: 5 }} />
                ) : (
                  <b>{stats[card.key].toLocaleString()}</b>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {limited && (
        <p className="warehouse-note">
          Some derived counts use a capped scan of the queue. Open the fulfillment queue for exact per-order details.
        </p>
      )}
    </>
  );
}
