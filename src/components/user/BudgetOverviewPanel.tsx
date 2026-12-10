import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import {
  BUDGET_DURATIONS,
  type Budget,
  type BudgetDuration,
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  SCHEMA_LIMITS,
} from '../../types/finance';
import { formatCurrency, getCycleWindowStart } from '../../utils/format';
import { ConfirmDialog } from '../ConfirmDialog';

export function BudgetOverviewPanel() {
  const {
    budgets,
    expenses,
    systemSettings,
    isAdmin,
    addBudget,
    updateBudget,
    deleteBudget,
  } = useFinance();

  const currency = systemSettings.defaultCurrency;
  const writesDisabled = systemSettings.maintenanceMode && !isAdmin;

  const [durationFilter, setDurationFilter] = useState<'all' | BudgetDuration>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [category, setCategory] = useState<ExpenseCategory>('Food & Dining');
  const [amount, setAmount] = useState('');
  const [duration, setDuration] = useState<BudgetDuration>('Monthly');
  const [alertThreshold, setAlertThreshold] = useState('80');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Budget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const enrichedBudgets = useMemo(() => {
    return budgets
      .filter((b) => durationFilter === 'all' || b.duration === durationFilter)
      .map((b) => {
        const cycleStart = getCycleWindowStart(b.duration, systemSettings.fiscalMonthStartDay);
        const spent = expenses
          .filter((e) => e.category === b.category && e.date >= cycleStart)
          .reduce((sum, e) => sum + e.amount, 0);
        const remaining = b.amount - spent;
        const pct = b.amount > 0 ? (spent / b.amount) * 100 : 0;
        const state: 'on_track' | 'warning' | 'over' =
          pct > 100
            ? 'over'
            : systemSettings.budgetAlertsEnabled && pct >= b.alertThreshold
              ? 'warning'
              : 'on_track';
        return {
          ...b,
          cycleStart,
          spent,
          remaining,
          pct,
          state,
        };
      });
  }, [
    budgets,
    durationFilter,
    expenses,
    systemSettings.fiscalMonthStartDay,
    systemSettings.budgetAlertsEnabled,
  ]);

  const summary = useMemo(() => {
    const totalLimit = enrichedBudgets.reduce((s, b) => s + b.amount, 0);
    const totalSpent = enrichedBudgets.reduce((s, b) => s + b.spent, 0);
    const totalRemaining = totalLimit - totalSpent;
    const alertsCount = enrichedBudgets.filter((b) => b.state !== 'on_track').length;
    return { totalLimit, totalSpent, totalRemaining, alertsCount };
  }, [enrichedBudgets]);

  const openCreateModal = () => {
    setEditingBudget(null);
    setCategory('Food & Dining');
    setAmount('');
    setDuration('Monthly');
    setAlertThreshold('80');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (b: Budget) => {
    setEditingBudget(b);
    setCategory(b.category);
    setAmount(String(b.amount));
    setDuration(b.duration);
    setAlertThreshold(String(b.alertThreshold));
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const numAmount = Number(amount);
    const numThreshold = Number(alertThreshold);

    if (
      !Number.isFinite(numAmount) ||
      numAmount < SCHEMA_LIMITS.budgetAmount.min ||
      numAmount > SCHEMA_LIMITS.budgetAmount.max
    ) {
      setFormError(
        `Budget amount must be between ${SCHEMA_LIMITS.budgetAmount.min} and ${SCHEMA_LIMITS.budgetAmount.max.toLocaleString()}.`,
      );
      return;
    }
    if (
      !Number.isFinite(numThreshold) ||
      numThreshold < SCHEMA_LIMITS.alertThreshold.min ||
      numThreshold > SCHEMA_LIMITS.alertThreshold.max
    ) {
      setFormError('Alert threshold must be between 50% and 100%.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingBudget) {
        await updateBudget(editingBudget.id, {
          category,
          amount: numAmount,
          duration,
          alertThreshold: numThreshold,
        });
      } else {
        await addBudget({
          category,
          amount: numAmount,
          duration,
          alertThreshold: numThreshold,
        });
      }
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteBudget(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Budget Limit</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            {formatCurrency(summary.totalLimit, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1">{enrichedBudgets.length} budgets shown</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Utilized This Cycle</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            {formatCurrency(summary.totalSpent, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {summary.totalLimit > 0
              ? `${((summary.totalSpent / summary.totalLimit) * 100).toFixed(1)}% overall utilization`
              : 'No budgets configured'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Remaining Balance</p>
          <p
            className={`font-mono text-2xl font-semibold tabular-nums mt-1.5 ${
              summary.totalRemaining < 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {formatCurrency(summary.totalRemaining, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {summary.totalRemaining < 0 ? 'Net deficit across cycles' : 'Net headroom available'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Threshold Alerts</p>
          <p
            className={`font-mono text-2xl font-semibold tabular-nums mt-1.5 ${
              summary.alertsCount > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {summary.alertsCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {summary.alertsCount > 0 ? 'Categories near or over limit' : 'All categories nominal'}
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(['all', ...BUDGET_DURATIONS] as const).map((dur) => (
            <button
              key={dur}
              type="button"
              onClick={() => setDurationFilter(dur)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                durationFilter === dur
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {dur === 'all' ? 'All Durations' : dur}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={writesDisabled}
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Create Budget
        </button>
      </div>

      {/* Budget List & Progress Report */}
      {enrichedBudgets.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-900">No budgets created yet</p>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            Set category spending caps to monitor utilization against your tracked expenses.
          </p>
          <button
            type="button"
            disabled={writesDisabled}
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Create First Budget
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {enrichedBudgets.map((b) => {
            const barWidth = Math.min(100, b.pct);
            return (
              <div key={b.id} className="p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-3">
                  <div>
                    <div className="flex items-center gap-3">
                      <h3 className="text-base font-semibold text-slate-900">{b.category}</h3>
                      <span className="text-xs text-slate-500">
                        {b.duration} · Cycle from {b.cycleStart}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-xs font-medium">
                      {b.state === 'over' && (
                        <span className="inline-flex items-center gap-1 text-red-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Over Budget ({b.pct.toFixed(1)}%)
                        </span>
                      )}
                      {b.state === 'warning' && (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Near Limit ({b.pct.toFixed(1)}% · Alert at {b.alertThreshold}%)
                        </span>
                      )}
                      {b.state === 'on_track' && (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          On Track ({b.pct.toFixed(1)}% utilized)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Spent / Limit</p>
                      <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(b.spent, currency)} / {formatCurrency(b.amount, currency)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">
                        {b.remaining < 0 ? 'Over By' : 'Remaining'}
                      </p>
                      <p
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          b.remaining < 0 ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatCurrency(Math.abs(b.remaining), currency)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={writesDisabled}
                        onClick={() => openEditModal(b)}
                        aria-label={`Edit ${b.category} budget`}
                        className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md disabled:opacity-40 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={writesDisabled}
                        onClick={() => setDeleteTarget(b)}
                        aria-label={`Delete ${b.category} budget`}
                        className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md disabled:opacity-40 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      b.state === 'over'
                        ? 'bg-red-600'
                        : b.state === 'warning'
                          ? 'bg-amber-600'
                          : 'bg-teal-700'
                    }`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Budget Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="budget-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between gap-4 mb-5">
              <h3 id="budget-modal-title" className="text-base font-semibold text-slate-900">
                {editingBudget ? 'Edit Budget' : 'Create Category Budget'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {formError && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {formError}
                </p>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Limit ({currency})
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min={SCHEMA_LIMITS.budgetAmount.min}
                    max={SCHEMA_LIMITS.budgetAmount.max}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="500.00"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Duration</label>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(e.target.value as BudgetDuration)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    {BUDGET_DURATIONS.map((dur) => (
                      <option key={dur} value={dur}>
                        {dur}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Warning Threshold (% of limit)
                </label>
                <input
                  type="number"
                  required
                  min={SCHEMA_LIMITS.alertThreshold.min}
                  max={SCHEMA_LIMITS.alertThreshold.max}
                  value={alertThreshold}
                  onChange={(e) => setAlertThreshold(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  {submitting ? 'Saving...' : editingBudget ? 'Save Changes' : 'Create Budget'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Budget"
        description={`Remove the ${deleteTarget?.duration ?? ''} budget for ${deleteTarget?.category ?? ''}? Existing expenses will remain in your ledger.`}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
}
