import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';

export function ToastBanner() {
  const { notice, dismissNotice } = useFinance();

  if (!notice) return null;

  const styles =
    notice.type === 'success'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
      : notice.type === 'error'
        ? 'bg-red-50 border-red-200 text-red-900'
        : 'bg-slate-100 border-slate-300 text-slate-900';

  const Icon =
    notice.type === 'success' ? CheckCircle2 : notice.type === 'error' ? AlertCircle : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-50 max-w-md flex items-start gap-3 px-4 py-3 rounded-lg border shadow-sm transition-opacity ${styles}`}
    >
      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
      <p className="text-sm font-medium leading-snug flex-1">{notice.text}</p>
      <button
        type="button"
        onClick={dismissNotice}
        aria-label="Dismiss notification"
        className="p-0.5 opacity-70 hover:opacity-100 transition-opacity shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
