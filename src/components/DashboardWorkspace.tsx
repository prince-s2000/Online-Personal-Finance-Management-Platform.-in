import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  Receipt,
  Settings,
  Shield,
  Target,
  Users,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { AdminBookingsPanel } from './admin/AdminBookingsPanel';
import { AdminSecurityPanel } from './admin/AdminSecurityPanel';
import { AdminSystemPanel } from './admin/AdminSystemPanel';
import { AdminUsersPanel } from './admin/AdminUsersPanel';
import { FirestoreRulesNotice } from './FirestoreRulesNotice';
import { AppointmentBookingPanel } from './user/AppointmentBookingPanel';
import { BudgetOverviewPanel } from './user/BudgetOverviewPanel';
import { ExpenseTrackerPanel } from './user/ExpenseTrackerPanel';
import { FinancialGoalsPanel } from './user/FinancialGoalsPanel';
import { UserOverviewPanel } from './user/UserOverviewPanel';

type UserTab = 'overview' | 'expenses' | 'budgets' | 'goals' | 'appointments';
type AdminTab = 'admin_users' | 'admin_bookings' | 'admin_security' | 'admin_system';
type ActiveTab = UserTab | AdminTab;

const TAB_META: Record<ActiveTab, { section: string; title: string; subtitle: string }> = {
  overview: {
    section: 'Personal Finance',
    title: 'Overview',
    subtitle: 'Monthly spending velocity, budget capacity, and savings progress.',
  },
  expenses: {
    section: 'Personal Finance',
    title: 'Expense Tracking',
    subtitle: 'Record, categorize, filter, and export your personal transactions.',
  },
  budgets: {
    section: 'Personal Finance',
    title: 'Budget Overview',
    subtitle: 'Monitor category spending limits, utilization rates, and remaining balances.',
  },
  goals: {
    section: 'Personal Finance',
    title: 'Financial Goals',
    subtitle: 'Track target amounts, target deadlines, and incremental contributions.',
  },
  appointments: {
    section: 'Personal Finance',
    title: 'Appointment Bookings',
    subtitle: 'Book, reschedule, or manage your financial advisory consultations.',
  },
  admin_users: {
    section: 'Administration',
    title: 'User Management',
    subtitle: 'Manage platform user accounts, roles, account statuses, and activity.',
  },
  admin_bookings: {
    section: 'Administration',
    title: 'Client Appointments',
    subtitle: 'Review and manage scheduled advisory appointments across all users.',
  },
  admin_security: {
    section: 'Administration',
    title: 'Financial Data Security',
    subtitle: 'Enforce encryption policies, access controls, and review compliance logs.',
  },
  admin_system: {
    section: 'Administration',
    title: 'System Settings',
    subtitle: 'Configure platform defaults, feature flags, and review configuration logs.',
  },
};

export function DashboardWorkspace() {
  const {
    userProfile,
    firebaseUser,
    isAdmin,
    systemSettings,
    pendingBookingDraft,
    permissionError,
    signOutUser,
  } = useFinance();
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    pendingBookingDraft ? 'appointments' : 'overview',
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (pendingBookingDraft) {
      setActiveTab('appointments');
    }
  }, [pendingBookingDraft]);

  const meta = TAB_META[activeTab];

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  const userNavItems: Array<{ id: UserTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'expenses', label: 'Expense Tracking', icon: Receipt },
    { id: 'budgets', label: 'Budget Overview', icon: PieChart },
    { id: 'goals', label: 'Financial Goals', icon: Target },
    { id: 'appointments', label: 'Appointments', icon: CalendarCheck },
  ];

  const adminNavItems: Array<{ id: AdminTab; label: string; icon: typeof Users }> = [
    { id: 'admin_users', label: 'User Management', icon: Users },
    { id: 'admin_bookings', label: 'Client Bookings', icon: CalendarCheck },
    { id: 'admin_security', label: 'Data Security', icon: Shield },
    { id: 'admin_system', label: 'System Settings', icon: Settings },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
          ClearLedger
        </span>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto">
        <div>
          <p className="px-3 text-xs font-medium text-slate-400 mb-2">Personal Finance</p>
          <div className="space-y-1">
            {userNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {isAdmin && (
          <div className="pt-4 border-t border-slate-200">
            <p className="px-3 text-xs font-medium text-slate-400 mb-2">Admin Governance</p>
            <div className="space-y-1">
              {adminNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      <div className="p-4 border-t border-slate-200 bg-slate-50/60">
        <div className="mb-3">
          <p className="text-sm font-semibold text-slate-900 truncate">
            {userProfile?.name || firebaseUser?.displayName || 'Member'}
          </p>
          <p className="text-xs text-slate-500 truncate">
            {userProfile?.email || firebaseUser?.email}
          </p>
          <p className="text-xs font-medium text-teal-800 mt-0.5">
            {isAdmin ? 'Administrator' : 'Standard User'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signOutUser()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white border-r border-slate-200 h-full z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Bar */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{meta.section}</span>
                <span aria-hidden="true">/</span>
                <span className="text-slate-800 font-medium">{meta.title}</span>
              </div>
              <h1 className="font-display text-xl font-bold text-slate-900 truncate mt-0.5">
                {meta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500">
              Currency:{' '}
              <span className="font-mono font-semibold text-slate-800">
                {systemSettings.defaultCurrency}
              </span>
            </span>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </header>

        {systemSettings.maintenanceMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 flex items-center gap-2.5 text-xs font-medium text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Platform maintenance mode is active.
              {isAdmin
                ? ' Administrators retain write access; standard user mutations are paused.'
                : ' Standard financial record edits are temporarily paused.'}
            </span>
          </div>
        )}

        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          <p className="text-sm text-slate-600 mb-6">{meta.subtitle}</p>
          {permissionError && <FirestoreRulesNotice userEmail={firebaseUser?.email} />}

          {activeTab === 'overview' && (
            <UserOverviewPanel onNavigateTab={(tab) => handleSelectTab(tab)} />
          )}
          {activeTab === 'expenses' && <ExpenseTrackerPanel />}
          {activeTab === 'budgets' && <BudgetOverviewPanel />}
          {activeTab === 'goals' && <FinancialGoalsPanel />}
          {activeTab === 'appointments' && <AppointmentBookingPanel />}
          {activeTab === 'admin_users' && isAdmin && <AdminUsersPanel />}
          {activeTab === 'admin_bookings' && isAdmin && <AdminBookingsPanel />}
          {activeTab === 'admin_security' && isAdmin && <AdminSecurityPanel />}
          {activeTab === 'admin_system' && isAdmin && <AdminSystemPanel />}
        </main>
      </div>
    </div>
  );
}
