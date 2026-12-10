import type { Timestamp } from 'firebase/firestore';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'rajatyadav0401@gmail.com';

export const EXPENSE_CATEGORIES = [
  'Housing',
  'Food & Dining',
  'Transportation',
  'Utilities',
  'Healthcare',
  'Entertainment',
  'Shopping',
  'Travel',
  'Education',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const BUDGET_DURATIONS = ['Weekly', 'Monthly', 'Quarterly', 'Annual'] as const;
export type BudgetDuration = (typeof BUDGET_DURATIONS)[number];

export const CURRENCY_CODES = ['USD', 'EUR', 'GBP', 'JPY', 'CAD', 'INR'] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];

export const BOOKING_SERVICES = [
  'Financial Planning Review',
  'Tax & Expense Audit',
  'Budget Strategy Session',
  'Goal & Investment Advisory',
] as const;
export type BookingService = (typeof BOOKING_SERVICES)[number];

export const BOOKING_ADVISORS = [
  'Elena Vance, CFP',
  'Marcus Chen, CPA',
  'Priya Nair, CFA',
] as const;
export type BookingAdvisor = (typeof BOOKING_ADVISORS)[number];

export const BOOKING_TIME_SLOTS = [
  '09:00 AM',
  '10:30 AM',
  '01:00 PM',
  '02:30 PM',
  '04:00 PM',
] as const;
export type BookingTimeSlot = (typeof BOOKING_TIME_SLOTS)[number];

export type BookingStatus = 'confirmed' | 'cancelled' | 'completed';

export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'suspended' | 'pending';
export type GoalStatus = 'active' | 'achieved';
export type EncryptionStandard = 'AES-256-GCM' | 'ChaCha20-Poly1305';
export type AuditLoggingLevel = 'standard' | 'strict' | 'forensic';
export type AuditCategory =
  | 'user_management'
  | 'security_policy'
  | 'system_settings'
  | 'compliance_event';
export type AuditSeverity = 'info' | 'warning' | 'critical';

export const SCHEMA_LIMITS = {
  id: { minLength: 1, maxLength: 128, pattern: /^[a-zA-Z0-9_-]+$/ },
  userName: { minLength: 1, maxLength: 100 },
  email: { minLength: 3, maxLength: 150, pattern: /^[^@\s]+@[^@\s]+\.[^@\s]+$/ },
  expenseTitle: { minLength: 1, maxLength: 120 },
  expenseNotes: { minLength: 0, maxLength: 300 },
  expenseAmount: { min: 0.01, max: 10000000 },
  date: { length: 10, pattern: /^\d{4}-\d{2}-\d{2}$/ },
  budgetAmount: { min: 0.01, max: 10000000 },
  alertThreshold: { min: 50, max: 100 },
  goalDescription: { minLength: 1, maxLength: 140 },
  goalTargetAmount: { min: 0.01, max: 100000000 },
  goalCurrentAmount: { min: 0, max: 100000000 },
  bookingNotes: { minLength: 0, maxLength: 300 },
  sessionTimeoutMinutes: { min: 5, max: 1440 },
  fiscalMonthStartDay: { min: 1, max: 28 },
  retentionDays: { min: 30, max: 3650 },
  auditAction: { minLength: 1, maxLength: 100 },
  auditSummary: { minLength: 1, maxLength: 300 },
} as const;

export interface UserAccount {
  id: string;
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Expense {
  id: string;
  userId: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  date: string;
  notes: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Budget {
  id: string;
  userId: string;
  category: ExpenseCategory;
  amount: number;
  duration: BudgetDuration;
  alertThreshold: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface FinancialGoal {
  id: string;
  userId: string;
  description: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  status: GoalStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AppointmentBooking {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  serviceType: BookingService;
  advisorName: BookingAdvisor;
  date: string;
  timeSlot: BookingTimeSlot;
  notes: string;
  status: BookingStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface SecuritySettings {
  encryptionStandard: EncryptionStandard;
  requireMfaForAdmins: boolean;
  sessionTimeoutMinutes: number;
  ipAllowlistEnabled: boolean;
  auditLoggingLevel: AuditLoggingLevel;
  dataMaskingEnabled: boolean;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export interface SystemSettings {
  defaultCurrency: CurrencyCode;
  fiscalMonthStartDay: number;
  budgetAlertsEnabled: boolean;
  goalAutoMilestoneEnabled: boolean;
  maintenanceMode: boolean;
  allowNewRegistrations: boolean;
  retentionDays: number;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  category: AuditCategory;
  action: string;
  summary: string;
  severity: AuditSeverity;
  createdAt: Timestamp | null;
}

export const DEFAULT_SECURITY_SETTINGS: Omit<SecuritySettings, 'updatedBy' | 'updatedAt'> = {
  encryptionStandard: 'AES-256-GCM',
  requireMfaForAdmins: true,
  sessionTimeoutMinutes: 30,
  ipAllowlistEnabled: false,
  auditLoggingLevel: 'strict',
  dataMaskingEnabled: false,
};

export const DEFAULT_SYSTEM_SETTINGS: Omit<SystemSettings, 'updatedBy' | 'updatedAt'> = {
  defaultCurrency: 'USD',
  fiscalMonthStartDay: 1,
  budgetAlertsEnabled: true,
  goalAutoMilestoneEnabled: true,
  maintenanceMode: false,
  allowNewRegistrations: true,
  retentionDays: 365,
};
