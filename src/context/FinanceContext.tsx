import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isPermissionDeniedError,
  OperationType,
} from '../firebase';
import {
  type AppointmentBooking,
  type AuditCategory,
  type AuditLog,
  type AuditSeverity,
  type BookingAdvisor,
  type BookingService,
  type BookingStatus,
  type BookingTimeSlot,
  BOOTSTRAPPED_ADMIN_EMAIL,
  type Budget,
  type BudgetDuration,
  DEFAULT_SECURITY_SETTINGS,
  DEFAULT_SYSTEM_SETTINGS,
  type Expense,
  type ExpenseCategory,
  type FinancialGoal,
  type GoalStatus,
  SCHEMA_LIMITS,
  type SecuritySettings,
  type SystemSettings,
  type UserAccount,
  type UserRole,
  type UserStatus,
} from '../types/finance';
import { generateSafeId, todayIsoDate } from '../utils/format';

export interface NoticeMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface PendingBookingDraft {
  serviceType: BookingService;
  advisorName: BookingAdvisor;
  date: string;
  timeSlot: BookingTimeSlot;
  notes: string;
}

interface FinanceContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserAccount | null;
  isAdmin: boolean;
  isSuspended: boolean;
  registrationBlocked: boolean;
  permissionError: boolean;
  dataLoading: boolean;
  expenses: Expense[];
  budgets: Budget[];
  goals: FinancialGoal[];
  bookings: AppointmentBooking[];
  allBookings: AppointmentBooking[];
  pendingBookingDraft: PendingBookingDraft | null;
  setPendingBookingDraft: (draft: PendingBookingDraft | null) => void;
  managedUsers: UserAccount[];
  securitySettings: SecuritySettings;
  systemSettings: SystemSettings;
  auditLogs: AuditLog[];
  notice: NoticeMessage | null;
  dismissNotice: () => void;
  showNotice: (type: NoticeMessage['type'], text: string) => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  // User actions
  addExpense: (input: {
    title: string;
    amount: number;
    category: ExpenseCategory;
    date: string;
    notes: string;
  }) => Promise<void>;
  updateExpense: (
    id: string,
    input: {
      title: string;
      amount: number;
      category: ExpenseCategory;
      date: string;
      notes: string;
    },
  ) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  addBudget: (input: {
    category: ExpenseCategory;
    amount: number;
    duration: BudgetDuration;
    alertThreshold: number;
  }) => Promise<void>;
  updateBudget: (
    id: string,
    input: {
      category: ExpenseCategory;
      amount: number;
      duration: BudgetDuration;
      alertThreshold: number;
    },
  ) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  addGoal: (input: {
    description: string;
    targetAmount: number;
    currentAmount: number;
    deadline: string;
  }) => Promise<void>;
  updateGoal: (
    id: string,
    input: {
      description: string;
      targetAmount: number;
      currentAmount: number;
      deadline: string;
      status: GoalStatus;
    },
  ) => Promise<void>;
  contributeToGoal: (goal: FinancialGoal, contribution: number) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  loadSampleFinanceData: () => Promise<void>;
  // Booking actions
  createBooking: (input: {
    serviceType: BookingService;
    advisorName: BookingAdvisor;
    date: string;
    timeSlot: BookingTimeSlot;
    notes: string;
  }) => Promise<void>;
  updateBooking: (
    id: string,
    input: {
      serviceType: BookingService;
      advisorName: BookingAdvisor;
      date: string;
      timeSlot: BookingTimeSlot;
      notes: string;
    },
  ) => Promise<void>;
  cancelBooking: (booking: AppointmentBooking) => Promise<void>;
  deleteBooking: (id: string) => Promise<void>;
  adminUpdateBookingStatus: (booking: AppointmentBooking, status: BookingStatus) => Promise<void>;
  // Admin actions
  createManagedUser: (input: {
    name: string;
    email: string;
    role: UserRole;
    status: UserStatus;
  }) => Promise<void>;
  updateManagedUser: (
    user: UserAccount,
    input: {
      name: string;
      email: string;
      role: UserRole;
      status: UserStatus;
    },
  ) => Promise<void>;
  deleteManagedUser: (user: UserAccount) => Promise<void>;
  saveSecuritySettings: (
    input: Omit<SecuritySettings, 'updatedBy' | 'updatedAt'>,
  ) => Promise<void>;
  saveSystemSettings: (
    input: Omit<SystemSettings, 'updatedBy' | 'updatedAt'>,
  ) => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used inside FinanceProvider');
  }
  return ctx;
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserAccount | null>(null);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);
  const [registrationBlocked, setRegistrationBlocked] = useState(false);
  const [permissionError, setPermissionError] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<FinancialGoal[]>([]);
  const [bookings, setBookings] = useState<AppointmentBooking[]>([]);
  const [allBookings, setAllBookings] = useState<AppointmentBooking[]>([]);
  const [pendingBookingDraft, setPendingBookingDraft] = useState<PendingBookingDraft | null>(null);
  const [managedUsers, setManagedUsers] = useState<UserAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>({
    ...DEFAULT_SECURITY_SETTINGS,
    updatedBy: 'system',
    updatedAt: null,
  });
  const [systemSettings, setSystemSettings] = useState<SystemSettings>({
    ...DEFAULT_SYSTEM_SETTINGS,
    updatedBy: 'system',
    updatedAt: null,
  });

  const [notice, setNotice] = useState<NoticeMessage | null>(null);

  const showNotice = useCallback((type: NoticeMessage['type'], text: string) => {
    setNotice({ id: Date.now(), type, text });
  }, []);

  const dismissNotice = useCallback(() => {
    setNotice(null);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => {
      setNotice((current) => (current?.id === notice.id ? null : current));
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleListenerError = useCallback(
    (error: unknown, operationType: OperationType, path: string) => {
      if (isPermissionDeniedError(error)) {
        setPermissionError(true);
        console.warn(`Firestore permission denied on ${operationType} ${path}`);
        return;
      }
      const msg = error instanceof Error ? error.message : 'Unable to sync data from Firestore.';
      showNotice('error', msg);
    },
    [showNotice],
  );

  const handleMutationError = useCallback(
    (error: unknown, operationType: OperationType, path: string) => {
      if (isPermissionDeniedError(error)) {
        setPermissionError(true);
        showNotice(
          'error',
          'Firestore permission denied. Please publish the Firestore rules for clearledger-667c5.',
        );
        return;
      }
      handleFirestoreError(error, operationType, path);
    },
    [showNotice],
  );

  const isBootstrappedAdmin = Boolean(
    firebaseUser?.emailVerified &&
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
  );

  const isAdmin = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      (isBootstrappedAdmin || hasAdminDoc || userProfile?.role === 'admin'),
  );

  const isSuspended = userProfile?.status === 'suspended';

  // Auth listener & profile hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setRegistrationBlocked(false);
      setPermissionError(false);

      if (!user) {
        setUserProfile(null);
        setHasAdminDoc(false);
        setExpenses([]);
        setBudgets([]);
        setGoals([]);
        setBookings([]);
        setAllBookings([]);
        setManagedUsers([]);
        setAuditLogs([]);
        setAuthReady(true);
        return;
      }

      setDataLoading(true);
      try {
        // Check admin grant doc if exists
        let adminGrantExists = false;
        try {
          const adminSnap = await getDoc(doc(db, 'admins', user.uid));
          adminGrantExists = adminSnap.exists();
        } catch {
          adminGrantExists = false;
        }
        setHasAdminDoc(adminGrantExists);

        // Fetch global system settings if present
        let sysAllowsReg = true;
        try {
          const sysSnap = await getDoc(doc(db, 'systemSettings', 'global'));
          if (sysSnap.exists()) {
            const sysData = sysSnap.data() as SystemSettings;
            setSystemSettings(sysData);
            sysAllowsReg = sysData.allowNewRegistrations;
          }
        } catch {
          // Use defaults if not yet initialized or rules pending
        }

        // Load or create user profile
        const userRef = doc(db, 'users', user.uid);
        let userSnap = null;
        try {
          userSnap = await getDoc(userRef);
        } catch (err) {
          if (isPermissionDeniedError(err)) {
            setPermissionError(true);
            setAuthReady(true);
            setDataLoading(false);
            return;
          }
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }

        const userIsBootstrapAdmin =
          Boolean(user.emailVerified) &&
          user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

        if (userSnap && userSnap.exists()) {
          const data = userSnap.data() as Omit<UserAccount, 'id'>;
          setUserProfile({ id: userSnap.id, ...data });
        } else {
          if (!sysAllowsReg && !userIsBootstrapAdmin && !adminGrantExists) {
            setRegistrationBlocked(true);
            setUserProfile(null);
            setAuthReady(true);
            setDataLoading(false);
            return;
          }

          const safeName = (user.displayName || user.email?.split('@')[0] || 'User')
            .trim()
            .slice(0, SCHEMA_LIMITS.userName.maxLength);
          const safeEmail = (user.email || 'user@example.com')
            .trim()
            .slice(0, SCHEMA_LIMITS.email.maxLength);
          const assignedRole: UserRole =
            userIsBootstrapAdmin || adminGrantExists ? 'admin' : 'user';

          try {
            await setDoc(userRef, {
              uid: user.uid,
              name: safeName,
              email: safeEmail,
              role: assignedRole,
              status: 'active' as UserStatus,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            setUserProfile({
              id: user.uid,
              uid: user.uid,
              name: safeName,
              email: safeEmail,
              role: assignedRole,
              status: 'active',
              createdAt: null,
              updatedAt: null,
            });
          } catch (err) {
            if (isPermissionDeniedError(err)) {
              setPermissionError(true);
            } else {
              handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
            }
          }
        }
      } finally {
        setAuthReady(true);
        setDataLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  // Subscribe to user's personal financial collections + global system settings
  useEffect(() => {
    if (!authReady || !firebaseUser || isSuspended || registrationBlocked) return;

    const uid = firebaseUser.uid;

    const unsubSystem = onSnapshot(
      doc(db, 'systemSettings', 'global'),
      (snap) => {
        if (snap.exists()) {
          setSystemSettings(snap.data() as SystemSettings);
        }
      },
      (error) => {
        handleListenerError(error, OperationType.GET, 'systemSettings/global');
      },
    );

    const unsubExpenses = onSnapshot(
      query(collection(db, 'expenses'), where('userId', '==', uid), limit(100)),
      (snap) => {
        const items: Expense[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) }))
          .sort((a, b) => b.date.localeCompare(a.date));
        setExpenses(items);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'expenses');
      },
    );

    const unsubBudgets = onSnapshot(
      query(collection(db, 'budgets'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const items: Budget[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Budget, 'id'>),
        }));
        setBudgets(items);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'budgets');
      },
    );

    const unsubGoals = onSnapshot(
      query(collection(db, 'goals'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const items: FinancialGoal[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FinancialGoal, 'id'>) }))
          .sort((a, b) => a.deadline.localeCompare(b.deadline));
        setGoals(items);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'goals');
      },
    );

    const unsubBookings = onSnapshot(
      query(collection(db, 'bookings'), where('userId', '==', uid), limit(50)),
      (snap) => {
        const items: AppointmentBooking[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AppointmentBooking, 'id'>) }))
          .sort((a, b) => a.date.localeCompare(b.date));
        setBookings(items);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'bookings');
      },
    );

    return () => {
      unsubSystem();
      unsubExpenses();
      unsubBudgets();
      unsubGoals();
      unsubBookings();
    };
  }, [authReady, firebaseUser, isSuspended, registrationBlocked, handleListenerError]);

  // Subscribe to Admin collections when user is an Administrator
  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin || isSuspended) {
      setManagedUsers([]);
      setAuditLogs([]);
      return;
    }

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(100)),
      (snap) => {
        const list: UserAccount[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<UserAccount, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name));
        setManagedUsers(list);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'users');
      },
    );

    const unsubSecurity = onSnapshot(
      doc(db, 'securitySettings', 'global'),
      (snap) => {
        if (snap.exists()) {
          setSecuritySettings(snap.data() as SecuritySettings);
        }
      },
      (error) => {
        handleListenerError(error, OperationType.GET, 'securitySettings/global');
      },
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        const list: AuditLog[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AuditLog, 'id'>),
        }));
        setAuditLogs(list);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'auditLogs');
      },
    );

    const unsubAllBookings = onSnapshot(
      query(collection(db, 'bookings'), limit(100)),
      (snap) => {
        const list: AppointmentBooking[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AppointmentBooking, 'id'>) }))
          .sort((a, b) => a.date.localeCompare(b.date));
        setAllBookings(list);
      },
      (error) => {
        handleListenerError(error, OperationType.LIST, 'bookings');
      },
    );

    return () => {
      unsubUsers();
      unsubSecurity();
      unsubLogs();
      unsubAllBookings();
    };
  }, [authReady, firebaseUser, isAdmin, isSuspended, handleListenerError]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showNotice('success', 'Signed in with Google.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      showNotice('error', message);
    }
  }, [showNotice]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        showNotice('success', 'Signed in to ClearLedger.');
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unable to sign in with email and password.';
        showNotice('error', message);
        throw error;
      }
    },
    [showNotice],
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const trimmedName = name.trim().slice(0, SCHEMA_LIMITS.userName.maxLength);
        await updateProfile(cred.user, { displayName: trimmedName });
        try {
          await setDoc(doc(db, 'users', cred.user.uid), {
            uid: cred.user.uid,
            name: trimmedName,
            email: email.trim().slice(0, SCHEMA_LIMITS.email.maxLength),
            role: 'user',
            status: 'active',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          if (isPermissionDeniedError(err)) {
            setPermissionError(true);
          } else {
            throw err;
          }
        }
        showNotice('success', `Account created for ${trimmedName}.`);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unable to create account with email.';
        showNotice('error', message);
        throw error;
      }
    },
    [showNotice],
  );

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      setPendingBookingDraft(null);
      showNotice('info', 'Signed out of ClearLedger.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to sign out.';
      showNotice('error', message);
    }
  }, [showNotice]);

  const writeAuditLog = useCallback(
    async (
      category: AuditCategory,
      action: string,
      summary: string,
      severity: AuditSeverity = 'info',
    ) => {
      if (!firebaseUser) return;
      const logId = generateSafeId('log');
      try {
        await setDoc(doc(db, 'auditLogs', logId), {
          actorUid: firebaseUser.uid,
          actorEmail: (firebaseUser.email || 'admin@clearledger.app').slice(
            0,
            SCHEMA_LIMITS.email.maxLength,
          ),
          category,
          action: action.trim().slice(0, SCHEMA_LIMITS.auditAction.maxLength),
          summary: summary.trim().slice(0, SCHEMA_LIMITS.auditSummary.maxLength),
          severity,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleMutationError(error, OperationType.CREATE, `auditLogs/${logId}`);
      }
    },
    [firebaseUser],
  );

  // ---------------- User Expense Actions ----------------
  const addExpense = useCallback(
    async (input: {
      title: string;
      amount: number;
      category: ExpenseCategory;
      date: string;
      notes: string;
    }) => {
      if (!firebaseUser) return;
      const id = generateSafeId('exp');
      const title = input.title.trim().slice(0, SCHEMA_LIMITS.expenseTitle.maxLength);
      const notes = input.notes.trim().slice(0, SCHEMA_LIMITS.expenseNotes.maxLength);
      try {
        await setDoc(doc(db, 'expenses', id), {
          userId: firebaseUser.uid,
          title,
          amount: Number(input.amount.toFixed(2)),
          category: input.category,
          date: input.date,
          notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showNotice('success', `Expense "${title}" recorded successfully.`);
      } catch (error) {
        handleMutationError(error, OperationType.CREATE, `expenses/${id}`);
      }
    },
    [firebaseUser, showNotice],
  );

  const updateExpense = useCallback(
    async (
      id: string,
      input: {
        title: string;
        amount: number;
        category: ExpenseCategory;
        date: string;
        notes: string;
      },
    ) => {
      const title = input.title.trim().slice(0, SCHEMA_LIMITS.expenseTitle.maxLength);
      const notes = input.notes.trim().slice(0, SCHEMA_LIMITS.expenseNotes.maxLength);
      try {
        await updateDoc(doc(db, 'expenses', id), {
          title,
          amount: Number(input.amount.toFixed(2)),
          category: input.category,
          date: input.date,
          notes,
          updatedAt: serverTimestamp(),
        });
        showNotice('success', `Expense "${title}" updated successfully.`);
      } catch (error) {
        handleMutationError(error, OperationType.UPDATE, `expenses/${id}`);
      }
    },
    [showNotice],
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      try {
        await deleteDoc(doc(db, 'expenses', id));
        showNotice('success', 'Expense entry removed.');
      } catch (error) {
        handleMutationError(error, OperationType.DELETE, `expenses/${id}`);
      }
    },
    [showNotice],
  );

  // ---------------- User Budget Actions ----------------
  const addBudget = useCallback(
    async (input: {
      category: ExpenseCategory;
      amount: number;
      duration: BudgetDuration;
      alertThreshold: number;
    }) => {
      if (!firebaseUser) return;
      const id = generateSafeId('bdg');
      try {
        await setDoc(doc(db, 'budgets', id), {
          userId: firebaseUser.uid,
          category: input.category,
          amount: Number(input.amount.toFixed(2)),
          duration: input.duration,
          alertThreshold: Math.min(100, Math.max(50, Math.round(input.alertThreshold))),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showNotice(
          'success',
          `${input.duration} budget for ${input.category} created successfully.`,
        );
      } catch (error) {
        handleMutationError(error, OperationType.CREATE, `budgets/${id}`);
      }
    },
    [firebaseUser, showNotice],
  );

  const updateBudget = useCallback(
    async (
      id: string,
      input: {
        category: ExpenseCategory;
        amount: number;
        duration: BudgetDuration;
        alertThreshold: number;
      },
    ) => {
      try {
        await updateDoc(doc(db, 'budgets', id), {
          category: input.category,
          amount: Number(input.amount.toFixed(2)),
          duration: input.duration,
          alertThreshold: Math.min(100, Math.max(50, Math.round(input.alertThreshold))),
          updatedAt: serverTimestamp(),
        });
        showNotice('success', `${input.category} budget updated successfully.`);
      } catch (error) {
        handleMutationError(error, OperationType.UPDATE, `budgets/${id}`);
      }
    },
    [showNotice],
  );

  const deleteBudget = useCallback(
    async (id: string) => {
      try {
        await deleteDoc(doc(db, 'budgets', id));
        showNotice('success', 'Budget removed.');
      } catch (error) {
        handleMutationError(error, OperationType.DELETE, `budgets/${id}`);
      }
    },
    [showNotice],
  );

  // ---------------- User Financial Goal Actions ----------------
  const addGoal = useCallback(
    async (input: {
      description: string;
      targetAmount: number;
      currentAmount: number;
      deadline: string;
    }) => {
      if (!firebaseUser) return;
      const id = generateSafeId('gol');
      const description = input.description
        .trim()
        .slice(0, SCHEMA_LIMITS.goalDescription.maxLength);
      const target = Number(input.targetAmount.toFixed(2));
      const current = Number(input.currentAmount.toFixed(2));
      const status: GoalStatus =
        systemSettings.goalAutoMilestoneEnabled && current >= target ? 'achieved' : 'active';
      try {
        await setDoc(doc(db, 'goals', id), {
          userId: firebaseUser.uid,
          description,
          targetAmount: target,
          currentAmount: current,
          deadline: input.deadline,
          status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showNotice('success', `Financial goal "${description}" created successfully.`);
      } catch (error) {
        handleMutationError(error, OperationType.CREATE, `goals/${id}`);
      }
    },
    [firebaseUser, showNotice, systemSettings.goalAutoMilestoneEnabled],
  );

  const updateGoal = useCallback(
    async (
      id: string,
      input: {
        description: string;
        targetAmount: number;
        currentAmount: number;
        deadline: string;
        status: GoalStatus;
      },
    ) => {
      const description = input.description
        .trim()
        .slice(0, SCHEMA_LIMITS.goalDescription.maxLength);
      const target = Number(input.targetAmount.toFixed(2));
      const current = Number(input.currentAmount.toFixed(2));
      const nextStatus: GoalStatus =
        input.status === 'achieved' ||
        (systemSettings.goalAutoMilestoneEnabled && current >= target)
          ? 'achieved'
          : 'active';
      try {
        await updateDoc(doc(db, 'goals', id), {
          description,
          targetAmount: target,
          currentAmount: current,
          deadline: input.deadline,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        showNotice(
          'success',
          nextStatus === 'achieved'
            ? `Goal "${description}" marked as achieved.`
            : `Goal "${description}" updated successfully.`,
        );
      } catch (error) {
        handleMutationError(error, OperationType.UPDATE, `goals/${id}`);
      }
    },
    [showNotice, systemSettings.goalAutoMilestoneEnabled],
  );

  const contributeToGoal = useCallback(
    async (goal: FinancialGoal, contribution: number) => {
      const nextAmount = Number(
        Math.min(SCHEMA_LIMITS.goalCurrentAmount.max, goal.currentAmount + contribution).toFixed(
          2,
        ),
      );
      const nextStatus: GoalStatus =
        systemSettings.goalAutoMilestoneEnabled && nextAmount >= goal.targetAmount
          ? 'achieved'
          : goal.status;
      try {
        await updateDoc(doc(db, 'goals', goal.id), {
          currentAmount: nextAmount,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        showNotice(
          'success',
          nextStatus === 'achieved'
            ? `Contribution recorded! Goal "${goal.description}" has reached 100% and is now achieved.`
            : `Contribution added to "${goal.description}".`,
        );
      } catch (error) {
        handleMutationError(error, OperationType.UPDATE, `goals/${goal.id}`);
      }
    },
    [showNotice, systemSettings.goalAutoMilestoneEnabled],
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      try {
        await deleteDoc(doc(db, 'goals', id));
        showNotice('success', 'Financial goal deleted.');
      } catch (error) {
        handleMutationError(error, OperationType.DELETE, `goals/${id}`);
      }
    },
    [showNotice],
  );

  // ---------------- Sample Starter Data (explicit user action, <= 10 docs) ----------------
  const loadSampleFinanceData = useCallback(async () => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;
    const batch = writeBatch(db);
    const today = todayIsoDate();
    const d = new Date();
    const shiftDate = (daysAgo: number) => {
      const copy = new Date(d);
      copy.setDate(copy.getDate() - daysAgo);
      return `${copy.getFullYear()}-${String(copy.getMonth() + 1).padStart(2, '0')}-${String(copy.getDate()).padStart(2, '0')}`;
    };
    const futureDate = (daysAhead: number) => {
      const copy = new Date(d);
      copy.setDate(copy.getDate() + daysAhead);
      return `${copy.getFullYear()}-${String(copy.getMonth() + 1).padStart(2, '0')}-${String(copy.getDate()).padStart(2, '0')}`;
    };

    const sampleExpenses: Array<{
      title: string;
      amount: number;
      category: ExpenseCategory;
      date: string;
      notes: string;
    }> = [
      {
        title: 'Monthly Apartment Lease',
        amount: 1650.0,
        category: 'Housing',
        date: shiftDate(12),
        notes: 'Rent payment via automated bank draft',
      },
      {
        title: 'Whole Foods Market',
        amount: 148.4,
        category: 'Food & Dining',
        date: shiftDate(5),
        notes: 'Weekly groceries and produce',
      },
      {
        title: 'City Electric & Fiber Internet',
        amount: 164.2,
        category: 'Utilities',
        date: shiftDate(3),
        notes: 'Combined monthly utility bill',
      },
      {
        title: 'Metro Transit & Fuel',
        amount: 72.5,
        category: 'Transportation',
        date: shiftDate(2),
        notes: 'Commuter pass and refueling',
      },
      {
        title: 'Pharmacy & Dental Checkup',
        amount: 95.0,
        category: 'Healthcare',
        date: today,
        notes: 'Routine preventive care',
      },
    ];

    for (const item of sampleExpenses) {
      const ref = doc(db, 'expenses', generateSafeId('exp'));
      batch.set(ref, {
        userId: uid,
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const sampleBudgets: Array<{
      category: ExpenseCategory;
      amount: number;
      duration: BudgetDuration;
      alertThreshold: number;
    }> = [
      { category: 'Housing', amount: 1800, duration: 'Monthly', alertThreshold: 90 },
      { category: 'Food & Dining', amount: 550, duration: 'Monthly', alertThreshold: 80 },
      { category: 'Transportation', amount: 240, duration: 'Monthly', alertThreshold: 80 },
    ];

    for (const b of sampleBudgets) {
      const ref = doc(db, 'budgets', generateSafeId('bdg'));
      batch.set(ref, {
        userId: uid,
        ...b,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const sampleGoals: Array<{
      description: string;
      targetAmount: number;
      currentAmount: number;
      deadline: string;
      status: GoalStatus;
    }> = [
      {
        description: '6-Month Emergency Reserve Fund',
        targetAmount: 12000,
        currentAmount: 7850,
        deadline: futureDate(180),
        status: 'active',
      },
      {
        description: 'Annual Index Fund Contribution',
        targetAmount: 6500,
        currentAmount: 4200,
        deadline: futureDate(120),
        status: 'active',
      },
    ];

    for (const g of sampleGoals) {
      const ref = doc(db, 'goals', generateSafeId('gol'));
      batch.set(ref, {
        userId: uid,
        ...g,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      showNotice('success', 'Starter ledger loaded with sample expenses, budgets, and goals.');
    } catch (error) {
      handleMutationError(error, OperationType.WRITE, 'batch-sample-seed');
    }
  }, [firebaseUser, showNotice]);

  // ---------------- User Appointment Booking Actions ----------------
  const createBooking = useCallback(
    async (input: {
      serviceType: BookingService;
      advisorName: BookingAdvisor;
      date: string;
      timeSlot: BookingTimeSlot;
      notes: string;
    }) => {
      if (!firebaseUser) return;
      const id = generateSafeId('bkg');
      const userName = (
        userProfile?.name ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Member'
      )
        .trim()
        .slice(0, SCHEMA_LIMITS.userName.maxLength);
      const userEmail = (userProfile?.email || firebaseUser.email || 'user@example.com')
        .trim()
        .slice(0, SCHEMA_LIMITS.email.maxLength);
      const notes = input.notes.trim().slice(0, SCHEMA_LIMITS.bookingNotes.maxLength);
      try {
        await setDoc(doc(db, 'bookings', id), {
          userId: firebaseUser.uid,
          userName,
          userEmail,
          serviceType: input.serviceType,
          advisorName: input.advisorName,
          date: input.date,
          timeSlot: input.timeSlot,
          notes,
          status: 'confirmed' as BookingStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showNotice(
          'success',
          `Appointment booked: ${input.serviceType} on ${input.date} at ${input.timeSlot}.`,
        );
      } catch (error) {
        handleMutationError(error, OperationType.CREATE, `bookings/${id}`);
      }
    },
    [firebaseUser, userProfile, showNotice],
  );

  const updateBooking = useCallback(
    async (
      id: string,
      input: {
        serviceType: BookingService;
        advisorName: BookingAdvisor;
        date: string;
        timeSlot: BookingTimeSlot;
        notes: string;
      },
    ) => {
      const notes = input.notes.trim().slice(0, SCHEMA_LIMITS.bookingNotes.maxLength);
      try {
        await updateDoc(doc(db, 'bookings', id), {
          serviceType: input.serviceType,
          advisorName: input.advisorName,
          date: input.date,
          timeSlot: input.timeSlot,
          notes,
          status: 'confirmed' as BookingStatus,
          updatedAt: serverTimestamp(),
        });
        showNotice(
          'success',
          `Appointment rescheduled to ${input.date} at ${input.timeSlot}.`,
        );
      } catch (error) {
        handleMutationError(error, OperationType.UPDATE, `bookings/${id}`);
      }
    },
    [showNotice],
  );

  const cancelBooking = useCallback(
    async (booking: AppointmentBooking) => {
      try {
        await updateDoc(doc(db, 'bookings', booking.id), {
          status: 'cancelled' as BookingStatus,
          updatedAt: serverTimestamp(),
        });
        showNotice('info', `Appointment on ${booking.date} (${booking.timeSlot}) cancelled.`);
      } catch (error) {
        handleMutationError(error, OperationType.UPDATE, `bookings/${booking.id}`);
      }
    },
    [showNotice],
  );

  const deleteBooking = useCallback(
    async (id: string) => {
      try {
        await deleteDoc(doc(db, 'bookings', id));
        showNotice('success', 'Appointment record removed.');
      } catch (error) {
        handleMutationError(error, OperationType.DELETE, `bookings/${id}`);
      }
    },
    [showNotice],
  );

  const adminUpdateBookingStatus = useCallback(
    async (booking: AppointmentBooking, status: BookingStatus) => {
      try {
        await updateDoc(doc(db, 'bookings', booking.id), {
          status,
          updatedAt: serverTimestamp(),
        });
        await writeAuditLog(
          'user_management',
          'BOOKING_STATUS_UPDATED',
          `Set appointment for ${booking.userName} (${booking.date} ${booking.timeSlot}) to ${status}.`,
          'info',
        );
        showNotice('success', `Booking marked as ${status}.`);
      } catch (error) {
        handleMutationError(error, OperationType.UPDATE, `bookings/${booking.id}`);
      }
    },
    [showNotice, writeAuditLog],
  );

  // ---------------- Admin User Management ----------------
  const createManagedUser = useCallback(
    async (input: { name: string; email: string; role: UserRole; status: UserStatus }) => {
      if (!firebaseUser) return;
      const uid = generateSafeId('usr');
      const name = input.name.trim().slice(0, SCHEMA_LIMITS.userName.maxLength);
      const email = input.email.trim().slice(0, SCHEMA_LIMITS.email.maxLength);
      try {
        await setDoc(doc(db, 'users', uid), {
          uid,
          name,
          email,
          role: input.role,
          status: input.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (input.role === 'admin') {
          await setDoc(doc(db, 'admins', uid), {
            uid,
            grantedBy: firebaseUser.uid,
            createdAt: serverTimestamp(),
          });
        }
        await writeAuditLog(
          'user_management',
          'USER_CREATED',
          `Created ${input.role} account for ${name} (${email}) with status ${input.status}.`,
          input.role === 'admin' ? 'warning' : 'info',
        );
        showNotice('success', `User account "${name}" created successfully.`);
      } catch (error) {
        handleMutationError(error, OperationType.CREATE, `users/${uid}`);
      }
    },
    [firebaseUser, showNotice, writeAuditLog],
  );

  const updateManagedUser = useCallback(
    async (
      user: UserAccount,
      input: { name: string; email: string; role: UserRole; status: UserStatus },
    ) => {
      if (!firebaseUser) return;
      const name = input.name.trim().slice(0, SCHEMA_LIMITS.userName.maxLength);
      const email = input.email.trim().slice(0, SCHEMA_LIMITS.email.maxLength);
      try {
        await updateDoc(doc(db, 'users', user.id), {
          name,
          email,
          role: input.role,
          status: input.status,
          updatedAt: serverTimestamp(),
        });

        if (user.role !== input.role) {
          if (input.role === 'admin') {
            await setDoc(doc(db, 'admins', user.uid), {
              uid: user.uid,
              grantedBy: firebaseUser.uid,
              createdAt: serverTimestamp(),
            });
          } else {
            await deleteDoc(doc(db, 'admins', user.uid));
          }
        }

        await writeAuditLog(
          'user_management',
          'USER_UPDATED',
          `Updated ${name} (${email}): role=${input.role}, status=${input.status}.`,
          input.status === 'suspended' || input.role === 'admin' ? 'warning' : 'info',
        );
        showNotice('success', `User account "${name}" updated successfully.`);
      } catch (error) {
        handleMutationError(error, OperationType.UPDATE, `users/${user.id}`);
      }
    },
    [firebaseUser, showNotice, writeAuditLog],
  );

  const deleteManagedUser = useCallback(
    async (user: UserAccount) => {
      try {
        await deleteDoc(doc(db, 'users', user.id));
        if (user.role === 'admin') {
          try {
            await deleteDoc(doc(db, 'admins', user.uid));
          } catch {
            // Admin doc may not exist for bootstrapped admin
          }
        }
        await writeAuditLog(
          'user_management',
          'USER_DELETED',
          `Deleted user account ${user.name} (${user.email}).`,
          'critical',
        );
        showNotice('success', `User account "${user.name}" deleted successfully.`);
      } catch (error) {
        handleMutationError(error, OperationType.DELETE, `users/${user.id}`);
      }
    },
    [showNotice, writeAuditLog],
  );

  // ---------------- Admin Security Settings ----------------
  const saveSecuritySettings = useCallback(
    async (input: Omit<SecuritySettings, 'updatedBy' | 'updatedAt'>) => {
      if (!firebaseUser) return;
      const payload = {
        encryptionStandard: input.encryptionStandard,
        requireMfaForAdmins: Boolean(input.requireMfaForAdmins),
        sessionTimeoutMinutes: Math.min(
          SCHEMA_LIMITS.sessionTimeoutMinutes.max,
          Math.max(
            SCHEMA_LIMITS.sessionTimeoutMinutes.min,
            Math.round(input.sessionTimeoutMinutes),
          ),
        ),
        ipAllowlistEnabled: Boolean(input.ipAllowlistEnabled),
        auditLoggingLevel: input.auditLoggingLevel,
        dataMaskingEnabled: Boolean(input.dataMaskingEnabled),
        updatedBy: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'securitySettings', 'global'), payload);
        await writeAuditLog(
          'security_policy',
          'SECURITY_POLICY_UPDATED',
          `Updated security policy: ${payload.encryptionStandard}, MFA=${payload.requireMfaForAdmins}, timeout=${payload.sessionTimeoutMinutes}m, audit=${payload.auditLoggingLevel}.`,
          !payload.requireMfaForAdmins ? 'critical' : 'info',
        );
        showNotice('success', 'Financial data security policy updated successfully.');
      } catch (error) {
        handleMutationError(error, OperationType.WRITE, 'securitySettings/global');
      }
    },
    [firebaseUser, showNotice, writeAuditLog],
  );

  // ---------------- Admin System Settings ----------------
  const saveSystemSettings = useCallback(
    async (input: Omit<SystemSettings, 'updatedBy' | 'updatedAt'>) => {
      if (!firebaseUser) return;
      const payload = {
        defaultCurrency: input.defaultCurrency,
        fiscalMonthStartDay: Math.min(
          SCHEMA_LIMITS.fiscalMonthStartDay.max,
          Math.max(SCHEMA_LIMITS.fiscalMonthStartDay.min, Math.round(input.fiscalMonthStartDay)),
        ),
        budgetAlertsEnabled: Boolean(input.budgetAlertsEnabled),
        goalAutoMilestoneEnabled: Boolean(input.goalAutoMilestoneEnabled),
        maintenanceMode: Boolean(input.maintenanceMode),
        allowNewRegistrations: Boolean(input.allowNewRegistrations),
        retentionDays: Math.min(
          SCHEMA_LIMITS.retentionDays.max,
          Math.max(SCHEMA_LIMITS.retentionDays.min, Math.round(input.retentionDays)),
        ),
        updatedBy: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'systemSettings', 'global'), payload);
        await writeAuditLog(
          'system_settings',
          'SYSTEM_SETTINGS_UPDATED',
          `Updated system settings: currency=${payload.defaultCurrency}, fiscalStart=${payload.fiscalMonthStartDay}, maintenance=${payload.maintenanceMode}, retention=${payload.retentionDays}d.`,
          payload.maintenanceMode ? 'warning' : 'info',
        );
        showNotice('success', 'System preferences and feature settings updated successfully.');
      } catch (error) {
        handleMutationError(error, OperationType.WRITE, 'systemSettings/global');
      }
    },
    [firebaseUser, showNotice, writeAuditLog],
  );

  const value = useMemo<FinanceContextValue>(
    () => ({
      authReady,
      firebaseUser,
      userProfile,
      isAdmin,
      isSuspended,
      registrationBlocked,
      permissionError,
      dataLoading,
      expenses,
      budgets,
      goals,
      bookings,
      allBookings,
      pendingBookingDraft,
      setPendingBookingDraft,
      managedUsers,
      securitySettings,
      systemSettings,
      auditLogs,
      notice,
      dismissNotice,
      showNotice,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      signOutUser,
      addExpense,
      updateExpense,
      deleteExpense,
      addBudget,
      updateBudget,
      deleteBudget,
      addGoal,
      updateGoal,
      contributeToGoal,
      deleteGoal,
      loadSampleFinanceData,
      createBooking,
      updateBooking,
      cancelBooking,
      deleteBooking,
      adminUpdateBookingStatus,
      createManagedUser,
      updateManagedUser,
      deleteManagedUser,
      saveSecuritySettings,
      saveSystemSettings,
    }),
    [
      authReady,
      firebaseUser,
      userProfile,
      isAdmin,
      isSuspended,
      registrationBlocked,
      permissionError,
      dataLoading,
      expenses,
      budgets,
      goals,
      bookings,
      allBookings,
      pendingBookingDraft,
      managedUsers,
      securitySettings,
      systemSettings,
      auditLogs,
      notice,
      dismissNotice,
      showNotice,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      signOutUser,
      addExpense,
      updateExpense,
      deleteExpense,
      addBudget,
      updateBudget,
      deleteBudget,
      addGoal,
      updateGoal,
      contributeToGoal,
      deleteGoal,
      loadSampleFinanceData,
      createBooking,
      updateBooking,
      cancelBooking,
      deleteBooking,
      adminUpdateBookingStatus,
      createManagedUser,
      updateManagedUser,
      deleteManagedUser,
      saveSecuritySettings,
      saveSystemSettings,
    ],
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}
