import type { Timestamp } from 'firebase/firestore';
import {
  type BudgetDuration,
  type CurrencyCode,
  type Expense,
  SCHEMA_LIMITS,
} from '../types/finance';

export function formatCurrency(amount: number, currency: CurrencyCode = 'USD'): string {
  const localeMap: Record<CurrencyCode, string> = {
    USD: 'en-US',
    EUR: 'de-DE',
    GBP: 'en-GB',
    JPY: 'ja-JP',
    CAD: 'en-CA',
    INR: 'en-IN',
  };
  return new Intl.NumberFormat(localeMap[currency] || 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: currency === 'JPY' ? 0 : 2,
    maximumFractionDigits: currency === 'JPY' ? 0 : 2,
  }).format(amount);
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(isoDate: string): string {
  if (!SCHEMA_LIMITS.date.pattern.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTimestamp(ts: Timestamp | null | undefined): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function daysUntilDate(isoDate: string): number {
  if (!SCHEMA_LIMITS.date.pattern.test(isoDate)) return 0;
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getCycleWindowStart(duration: BudgetDuration, fiscalStartDay = 1): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();

  let start: Date;
  if (duration === 'Weekly') {
    const dayOfWeek = now.getDay();
    start = new Date(year, month, day - dayOfWeek);
  } else if (duration === 'Monthly') {
    if (day >= fiscalStartDay) {
      start = new Date(year, month, fiscalStartDay);
    } else {
      start = new Date(year, month - 1, fiscalStartDay);
    }
  } else if (duration === 'Quarterly') {
    const qStartMonth = Math.floor(month / 3) * 3;
    start = new Date(year, qStartMonth, 1);
  } else {
    start = new Date(year, 0, 1);
  }

  const sy = start.getFullYear();
  const sm = String(start.getMonth() + 1).padStart(2, '0');
  const sd = String(start.getDate()).padStart(2, '0');
  return `${sy}-${sm}-${sd}`;
}

export function maskEmail(email: string, shouldMask: boolean): string {
  if (!shouldMask) return email;
  const parts = email.split('@');
  if (parts.length !== 2) return email;
  const [local, domain] = parts;
  if (local.length <= 2) return `${local[0] ?? '*'}*@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(6, local.length - 2))}@${domain}`;
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function exportExpensesToCsv(expenses: Expense[], filename = 'clearledger-expenses.csv'): void {
  const escape = (val: string | number) => {
    const str = String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const header = ['Date', 'Title', 'Category', 'Amount', 'Notes'].join(',');
  const rows = expenses.map((e) =>
    [escape(e.date), escape(e.title), escape(e.category), escape(e.amount.toFixed(2)), escape(e.notes)].join(','),
  );
  const csv = [header, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
