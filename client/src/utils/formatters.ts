import React from 'react';
import {
  Utensils,
  Bus,
  ShoppingBag,
  GraduationCap,
  Film,
  Stethoscope,
  Smartphone,
  Tv,
  UserCheck,
  MoreHorizontal,
  Wallet,
  Briefcase,
  Laptop,
  Gift,
  Tag,
  CircleDollarSign,
  type LucideIcon,
} from 'lucide-react';

export function formatCurrency(amount: number, currency: string = 'INR'): string {
  const symbols: Record<string, string> = {
    INR: '₹',
    USD: '$',
    EUR: '€',
    GBP: '£',
    JPY: '¥',
    CAD: 'CA$',
    AUD: 'AU$',
  };

  const symbol = symbols[currency] || currency + ' ';
  const safeAmount = Math.round((amount + Number.EPSILON) * 100) / 100;
  return `${symbol}${safeAmount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const ICON_MAP: Record<string, LucideIcon> = {
  Utensils,
  Bus,
  ShoppingBag,
  GraduationCap,
  Film,
  Stethoscope,
  Smartphone,
  Tv,
  UserCheck,
  MoreHorizontal,
  Wallet,
  Briefcase,
  Laptop,
  Gift,
  Tag,
  CircleDollarSign,
};

export function getCategoryIcon(iconName: string): LucideIcon {
  return ICON_MAP[iconName] || Tag;
}
