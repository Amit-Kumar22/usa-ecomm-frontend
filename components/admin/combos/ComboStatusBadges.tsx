import React from 'react';
import type { Combo } from '../../../types/combo.types';

/** Active (admin switch) and Available (every item buyable now) are separate facts. */
export default function ComboStatusBadges({ combo, only }: { combo: Pick<Combo, 'active' | 'available'>; only?: 'active' | 'available' }) {
  return (
    <>
      {only !== 'available' && (
        <span className={`badge ${combo.active ? 'green' : 'gray'}`}>{combo.active ? 'Active' : 'Inactive'}</span>
      )}
      {only !== 'active' && (
        <span className={`badge ${combo.available ? 'blue' : 'red'}`}>{combo.available ? 'Available' : 'Unavailable'}</span>
      )}
    </>
  );
}
