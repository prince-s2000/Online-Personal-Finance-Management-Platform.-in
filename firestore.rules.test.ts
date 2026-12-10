/**
 * Payload-First Security Test Suite for ClearLedger Firestore Rules.
 * Covers the "Dirty Dozen" adversarial payloads and expected valid paths.
 */

export interface DirtyDozenCase {
  id: string;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  actor: 'standard_user' | 'other_user' | 'unverified_admin_email' | 'admin';
  payload: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    name: 'Self-Privilege Escalation on User Create',
    collection: '/users/user_abc',
    operation: 'create',
    actor: 'standard_user',
    payload: {
      uid: 'user_abc',
      name: 'Mallory',
      email: 'mallory@example.com',
      role: 'admin',
      status: 'active',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Role Tampering on User Update',
    collection: '/users/user_abc',
    operation: 'update',
    actor: 'standard_user',
    payload: { role: 'admin', status: 'active' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Ghost / Shadow Field Injection on Expense',
    collection: '/expenses/exp_01',
    operation: 'create',
    actor: 'standard_user',
    payload: {
      userId: 'user_abc',
      title: 'Coffee',
      amount: 5.5,
      category: 'Food & Dining',
      date: '2026-12-10',
      notes: '',
      isVerified: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Cross-User Spoofing on Expense Create',
    collection: '/expenses/exp_02',
    operation: 'create',
    actor: 'standard_user',
    payload: {
      userId: 'user_victim',
      title: 'Rent',
      amount: 1200,
      category: 'Housing',
      date: '2026-12-10',
      notes: '',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Cross-User List Scraping on Expenses',
    collection: '/expenses',
    operation: 'list',
    actor: 'other_user',
    payload: { queryUserId: 'user_victim' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'PII Directory Scraping on Users Collection',
    collection: '/users',
    operation: 'list',
    actor: 'standard_user',
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Client Timestamp Forgery on Budget Create',
    collection: '/budgets/bud_01',
    operation: 'create',
    actor: 'standard_user',
    payload: {
      userId: 'user_abc',
      category: 'Housing',
      amount: 2000,
      duration: 'Monthly',
      alertThreshold: 80,
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Document ID Poisoning on Expense',
    collection: '/expenses/bad$id!with spaces',
    operation: 'create',
    actor: 'standard_user',
    payload: {
      userId: 'user_abc',
      title: 'Test',
      amount: 10,
      category: 'Other',
      date: '2026-12-10',
      notes: '',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Terminal Goal Mutation After Achieved',
    collection: '/goals/goal_done',
    operation: 'update',
    actor: 'standard_user',
    payload: { targetAmount: 999999 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Unverified Admin Email Spoof',
    collection: '/securitySettings/global',
    operation: 'get',
    actor: 'unverified_admin_email',
    payload: { email: 'rajatyadav0401@gmail.com', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Non-Admin Security Policy Tampering',
    collection: '/securitySettings/global',
    operation: 'update',
    actor: 'standard_user',
    payload: { requireMfaForAdmins: false, sessionTimeoutMinutes: 1440 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Audit Log Erasure Attempt',
    collection: '/auditLogs/log_01',
    operation: 'delete',
    actor: 'admin',
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
  },
];
