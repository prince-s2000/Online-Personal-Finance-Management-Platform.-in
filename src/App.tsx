import { AuthGate } from './components/AuthGate';
import { DashboardWorkspace } from './components/DashboardWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastBanner } from './components/ToastBanner';
import { FinanceProvider, useFinance } from './context/FinanceContext';

function AppRoot() {
  const { authReady, firebaseUser, isSuspended, registrationBlocked } = useFinance();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center">
          <p className="font-display text-lg font-bold text-slate-900">ClearLedger</p>
          <p className="text-sm text-slate-500 mt-1">Initializing workspace...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || isSuspended || registrationBlocked) {
    return <AuthGate />;
  }

  return <DashboardWorkspace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceProvider>
        <AppRoot />
        <ToastBanner />
      </FinanceProvider>
    </ErrorBoundary>
  );
}
