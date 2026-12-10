import { useMemo, useState, type FormEvent } from 'react';
import { Download, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import {
  EXPENSE_CATEGORIES,
  type Expense,
  type ExpenseCategory,
  SCHEMA_LIMITS,
} from '../../types/finance';
import { exportExpensesToCsv, formatCurrency, todayIsoDate } from '../../utils/format';
import { ConfirmDialog } from '../ConfirmDialog';

type DateRangePreset = 'all' | 'this_month' | 'last_30' | 'custom';

export function ExpenseTrackerPanel() {
  const {
    expenses,
    systemSettings,
    isAdmin,
    addExpense,
    updateExpense,
    deleteExpense,
  } = useFinance();

  const currency = systemSettings.defaultCurrency;
  const writesDisabled = systemSettings.maintenanceMode && !isAdmin;

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExpenseCategory>('all');
  const [datePreset, setDatePreset] = useState<DateRangePreset>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Food & Dining');
  const [date, setDate] = useState(todayIsoDate());
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredExpenses = useMemo(() => {
    const now = new Date();
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const thirtyStr = `${thirtyDaysAgo.getFullYear()}-${String(thirtyDaysAgo.getMonth() + 1).padStart(2, '0')}-${String(thirtyDaysAgo.getDate()).padStart(2, '0')}`;

    return expenses.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (datePreset === 'this_month' && !item.date.startsWith(monthPrefix)) return false;
      if (datePreset === 'last_30' && item.date < thirtyStr) return false;
      if (datePreset === 'custom') {
        if (customFrom && item.date < customFrom) return false;
        if (customTo && item.date > customTo) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.notes.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [expenses, categoryFilter, datePreset, customFrom, customTo, searchQuery]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses],
  );

  const categoryTotals = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const e of filteredExpenses) {
      map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
    }
    return Array.from(map.entries())
      .map(([cat, val]) => ({
        category: cat,
        total: val,
        pct: filteredTotal > 0 ? (val / filteredTotal) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);
  }, [filteredExpenses, filteredTotal]);

  const openCreateModal = () => {
    setEditingExpense(null);
    setTitle('');
    setAmount('');
    setCategory('Food & Dining');
    setDate(todayIsoDate());
    setNotes('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (exp: Expense) => {
    setEditingExpense(exp);
    setTitle(exp.title);
    setAmount(String(exp.amount));
    setCategory(exp.category);
    setDate(exp.date);
    setNotes(exp.notes);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmedTitle = title.trim();
    const numericAmount = Number(amount);

    if (
      trimmedTitle.length < SCHEMA_LIMITS.expenseTitle.minLength ||
      trimmedTitle.length > SCHEMA_LIMITS.expenseTitle.maxLength
    ) {
      setFormError(
        `Expense description must be between 1 and ${SCHEMA_LIMITS.expenseTitle.maxLength} characters.`,
      );
      return;
    }
    if (
      !Number.isFinite(numericAmount) ||
      numericAmount < SCHEMA_LIMITS.expenseAmount.min ||
      numericAmount > SCHEMA_LIMITS.expenseAmount.max
    ) {
      setFormError(
        `Amount must be between ${SCHEMA_LIMITS.expenseAmount.min} and ${SCHEMA_LIMITS.expenseAmount.max.toLocaleString()}.`,
      );
      return;
    }
    if (!SCHEMA_LIMITS.date.pattern.test(date)) {
      setFormError('Date must use YYYY-MM-DD format.');
      return;
    }
    if (notes.trim().length > SCHEMA_LIMITS.expenseNotes.maxLength) {
      setFormError(`Notes cannot exceed ${SCHEMA_LIMITS.expenseNotes.maxLength} characters.`);
      return;
    }

    setSubmitting(true);
    try {
      if (editingExpense) {
        await updateExpense(editingExpense.id, {
          title: trimmedTitle,
          amount: numericAmount,
          category,
          date,
          notes: notes.trim(),
        });
      } else {
        await addExpense({
          title: trimmedTitle,
          amount: numericAmount,
          category,
          date,
          notes: notes.trim(),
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
      await deleteExpense(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search merchant, notes, category..."
              aria-label="Search expenses"
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExpenseCategory)}
            aria-label="Filter by category"
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          >
            <option value="all">All Categories</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['all', 'All'],
                ['this_month', 'This Month'],
                ['last_30', '30 Days'],
                ['custom', 'Custom'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDatePreset(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  datePreset === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {datePreset === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                aria-label="From date"
                className="px-2.5 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                aria-label="To date"
                className="px-2.5 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={filteredExpenses.length === 0}
            onClick={() => exportExpensesToCsv(filteredExpenses)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={writesDisabled}
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Summary & Filtered Category Visualization */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Expense Ledger</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Showing {filteredExpenses.length} of {expenses.length} tracked entries
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Filtered Total</p>
              <p className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                {formatCurrency(filteredTotal, currency)}
              </p>
            </div>
          </div>

          {filteredExpenses.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-800">No matching expenses found</p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                Adjust your filters or record a new expense entry.
              </p>
              <button
                type="button"
                disabled={writesDisabled}
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add Expense
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-6 whitespace-nowrap">Date</th>
                    <th className="py-2.5 px-4">Description</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">Category</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Amount</th>
                    <th className="py-2.5 px-6 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredExpenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-6 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {exp.date}
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-slate-900">{exp.title}</p>
                        {exp.notes && (
                          <p className="text-xs text-slate-500 truncate max-w-xs">{exp.notes}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {exp.category}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(exp.amount, currency)}
                      </td>
                      <td className="py-2.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={writesDisabled}
                            onClick={() => openEditModal(exp)}
                            aria-label={`Edit ${exp.title}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md disabled:opacity-40 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={writesDisabled}
                            onClick={() => setDeleteTarget(exp)}
                            aria-label={`Delete ${exp.title}`}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md disabled:opacity-40 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Category Summary Report */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900">Category Summary</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-5">
            Share of spend across filtered selection
          </p>
          {categoryTotals.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No data to chart.</p>
          ) : (
            <div className="space-y-4">
              {categoryTotals.map((row) => (
                <div key={row.category}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{row.category}</span>
                    <span className="font-mono text-slate-900 tabular-nums">
                      {formatCurrency(row.total, currency)} ({row.pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-700 rounded-full"
                      style={{ width: `${Math.max(3, row.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Expense Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expense-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between gap-4 mb-5">
              <h3 id="expense-modal-title" className="text-base font-semibold text-slate-900">
                {editingExpense ? 'Edit Expense' : 'Record New Expense'}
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
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Description / Merchant
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.expenseTitle.maxLength}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Trader Joe's Market"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Amount ({currency})
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min={SCHEMA_LIMITS.expenseAmount.min}
                    max={SCHEMA_LIMITS.expenseAmount.max}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>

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

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={SCHEMA_LIMITS.expenseNotes.maxLength}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Payment method, receipt reference, or context"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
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
                  {submitting ? 'Saving...' : editingExpense ? 'Save Changes' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Expense Entry"
        description={`Remove "${deleteTarget?.title ?? ''}" (${
          deleteTarget ? formatCurrency(deleteTarget.amount, currency) : ''
        }) from your ledger? This action cannot be undone.`}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
}
