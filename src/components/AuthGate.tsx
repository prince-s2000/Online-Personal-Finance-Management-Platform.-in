import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarCheck,
  Lock,
  PieChart,
  ShieldCheck,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  BOOKING_ADVISORS,
  BOOKING_SERVICES,
  BOOKING_TIME_SLOTS,
  type BookingAdvisor,
  type BookingService,
  type BookingTimeSlot,
  SCHEMA_LIMITS,
} from '../types/finance';
import { todayIsoDate } from '../utils/format';

export function AuthGate() {
  const {
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signOutUser,
    firebaseUser,
    isSuspended,
    registrationBlocked,
    setPendingBookingDraft,
  } = useFinance();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Pre-auth appointment booking selector
  const [serviceType, setServiceType] = useState<BookingService>('Financial Planning Review');
  const [advisorName, setAdvisorName] = useState<BookingAdvisor>('Elena Vance, CFP');
  const [bookingDate, setBookingDate] = useState(todayIsoDate());
  const [timeSlot, setTimeSlot] = useState<BookingTimeSlot>('10:30 AM');
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingPrompted, setBookingPrompted] = useState(false);

  const openSignIn = (fromBooking = false) => {
    setBookingPrompted(fromBooking);
    setAuthError('');
    setAuthModalOpen(true);
  };

  const handleBookClick = (e: FormEvent) => {
    e.preventDefault();
    setPendingBookingDraft({
      serviceType,
      advisorName,
      date: bookingDate,
      timeSlot,
      notes: bookingNotes.trim().slice(0, SCHEMA_LIMITS.bookingNotes.maxLength),
    });
    openSignIn(true);
  };

  const handleEmailAuth = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (authMode === 'signup' && name.trim().length < 1) {
      setAuthError('Please enter your full name.');
      return;
    }
    if (!SCHEMA_LIMITS.email.pattern.test(email.trim())) {
      setAuthError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    setAuthBusy(true);
    try {
      if (authMode === 'signin') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(name, email, password);
      }
      setAuthModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  if (firebaseUser && isSuspended) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-center gap-2.5 text-red-700 mb-3">
            <Lock className="w-5 h-5 shrink-0" />
            <h1 className="text-lg font-semibold text-slate-900">Account Suspended</h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            Your ClearLedger account ({firebaseUser.email}) has been suspended by an administrator.
            Please contact your workspace administrator to restore access.
          </p>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (firebaseUser && registrationBlocked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-center gap-2.5 text-amber-700 mb-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <h1 className="text-lg font-semibold text-slate-900">Registrations Paused</h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            New user registrations are currently disabled in system settings. Existing members or
            administrators may still sign in.
          </p>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            Switch Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            ClearLedger
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#expenses"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Expenses
            </a>
            <a
              href="#budgets"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Budgets
            </a>
            <a
              href="#goals"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Goals
            </a>
            <a
              href="#appointments"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Appointments
            </a>
            <a
              href="#governance"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Governance
            </a>
          </nav>
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => openSignIn(false)}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        <section className="max-w-6xl mx-auto px-6 py-14 lg:py-18 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-teal-700 mb-3">
              Personal Finance, Appointments &amp; Governance
            </p>
            <h1 className="font-display text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance] mb-5">
              Personal finance, structured with institutional discipline.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
              Track daily expenses, enforce category budgets, manage financial goals, and book
              advisory appointments—with authenticated user profiles and encrypted cloud persistence.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => openSignIn(false)}
                className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sign In to Continue
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Continue with Google
              </button>
            </div>
          </div>

          {/* Pre-Booking Gate Card */}
          <div
            id="appointments"
            className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
                <div>
                  <p className="text-xs font-medium text-teal-700">Advisory Scheduling</p>
                  <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                    Book a Financial Appointment
                  </h2>
                </div>
                <CalendarCheck className="w-5 h-5 text-teal-700 shrink-0" />
              </div>

              <form onSubmit={handleBookClick} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Consultation Service
                    </label>
                    <select
                      value={serviceType}
                      onChange={(e) => setServiceType(e.target.value as BookingService)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 bg-slate-50 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    >
                      {BOOKING_SERVICES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Advisor</label>
                    <select
                      value={advisorName}
                      onChange={(e) => setAdvisorName(e.target.value as BookingAdvisor)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 bg-slate-50 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    >
                      {BOOKING_ADVISORS.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Preferred Date
                    </label>
                    <input
                      type="date"
                      required
                      min={todayIsoDate()}
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 bg-slate-50 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Time Slot
                    </label>
                    <select
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value as BookingTimeSlot)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-200 bg-slate-50 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    >
                      {BOOKING_TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Session Notes (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.bookingNotes.maxLength}
                    value={bookingNotes}
                    onChange={(e) => setBookingNotes(e.target.value)}
                    placeholder="Topics you want to review during the session"
                    className="w-full px-3 py-2 text-sm border border-slate-200 bg-slate-50 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    Sign in required before confirming booking
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Sign In &amp; Book Appointment
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>

        <section className="border-t border-slate-200 bg-white">
          <div className="max-w-6xl mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            <div id="expenses">
              <Wallet className="w-5 h-5 text-teal-700 mb-3" />
              <h2 className="text-sm font-semibold text-slate-900 mb-1.5">01. Expense Tracking</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Log, categorize, edit, and filter expenses by date or category with live summary
                charts and CSV export.
              </p>
            </div>

            <div id="budgets">
              <PieChart className="w-5 h-5 text-teal-700 mb-3" />
              <h2 className="text-sm font-semibold text-slate-900 mb-1.5">02. Budget Guardrails</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Define weekly, monthly, quarterly, or annual category limits with utilization and
                remaining balance tracking.
              </p>
            </div>

            <div id="goals">
              <Target className="w-5 h-5 text-teal-700 mb-3" />
              <h2 className="text-sm font-semibold text-slate-900 mb-1.5">03. Financial Goals</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Set target amounts and deadlines, record incremental contributions, and track
                achievement milestones.
              </p>
            </div>

            <div id="governance">
              <ShieldCheck className="w-5 h-5 text-teal-700 mb-3" />
              <h2 className="text-sm font-semibold text-slate-900 mb-1.5">
                04. Admin Governance
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Manage user roles, appointment schedules, data encryption policies, and audit logs.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-50 py-5 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>ClearLedger Personal Finance Platform</span>
          <span>Encrypted cloud persistence · Authenticated appointment booking</span>
        </div>
      </footer>

      {/* Sign In / Create Account Modal */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 id="auth-modal-title" className="text-lg font-semibold text-slate-900">
                  {authMode === 'signin' ? 'Sign In to ClearLedger' : 'Create Your Account'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bookingPrompted
                    ? `Sign in to store your profile and confirm your ${serviceType} booking.`
                    : 'Access your personal finance workspace and appointment bookings.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="Close sign-in modal"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full py-2.5 px-4 text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              Continue with Google
            </button>

            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs text-slate-400">or use email</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-4">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setAuthError('');
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  authMode === 'signin'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError('');
                }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  authMode === 'signup'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={(e) => void handleEmailAuth(e)} className="space-y-3.5">
              {authError && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {authError}
                </p>
              )}

              {authMode === 'signup' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.userName.maxLength}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                {authBusy
                  ? 'Please wait...'
                  : authMode === 'signin'
                    ? 'Sign In'
                    : 'Create Account & Continue'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
