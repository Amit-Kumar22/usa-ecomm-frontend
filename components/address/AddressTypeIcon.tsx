'use client';

import React from 'react';
import { Briefcase, Home, MapPin } from 'lucide-react';
import type { AddressType } from '../../types/address.types';

const ICONS = {
  HOME: Home,
  WORK: Briefcase,
  OTHER: MapPin,
} as const;

interface AddressTypeIconProps {
  size?: number;
  type?: AddressType;
}

export default function AddressTypeIcon({ size = 18, type = 'OTHER' }: AddressTypeIconProps) {
  const Icon = ICONS[type] || MapPin;
  return <Icon size={size} aria-hidden />;
}
