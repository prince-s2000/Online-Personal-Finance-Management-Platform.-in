import { useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, Lock, Pencil, Plus, PlusCircle, Trash2, X } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { type FinancialGoal, type GoalStatus, SCHEMA_LIMITS } from '../../types/finance';
import { daysUntilDate, formatCurrency, todayIsoDate } from '../../utils/format';
import { ConfirmDialog } from '../ConfirmDialog';

export function FinancialGoalsPanel() {
  const {
    goals,
    systemSettings,
    isAdmin,
    addGoal,
    updateGoal,
    contributeToGoal,
    deleteGoal,
  } = useFinance();

  const currency = systemSettings.defaultCurrency;
  const writesDisabled = systemSettings.maintenanceMode && !isAdmin;

  const [statusFilter, setStatusFilter] = useState<'all' | GoalStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<FinancialGoal | null>(null);
  const [description, setDescription] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [deadline, setDeadline] = useState(todayIsoDate());
  const [status, setStatus] = useState<GoalStatus>('active');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [contributeGoal, setContributeGoal] = useState<FinancialGoal | null>(null);
  const [contributionAmount, setContributionAmount] = useState('');
  const [contributionError, setContributionError] = useState('');
  const [contributing, setContributing] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<FinancialGoal | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredGoals = useMemo(
    () => goals.filter((g) => statusFilter === 'all' || g.status === statusFilter),
    [goals, statusFilter],
  );

  const summary = useMemo(() => {
    const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
    const totalSaved = goals.reduce((s, g) => s + g.currentAmount, 0);
    const overallPct = totalTarget > 0 ? Math.min(100, (totalSaved / totalTarget) * 100) : 0;
    const achievedCount = goals.filter((g) => g.status === 'achieved').length;
    const activeCount = goals.length - achievedCount;
    return { totalTarget, totalSaved, overallPct, achievedCount, activeCount };
  }, [goals]);

  const openCreateModal = () => {
    setEditingGoal(null);
    setDescription('');
    setTargetAmount('');
    setCurrentAmount('0');
    const nextQuarter = new Date();
    nextQuarter.setMonth(nextQuarter.getMonth() + 3);
    setDeadline(
      `${nextQuarter.getFullYear()}-${String(nextQuarter.getMonth() + 1).padStart(2, '0')}-${String(nextQuarter.getDate()).padStart(2, '0')}`,
    );
    setStatus('active');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (goal: FinancialGoal) => {
    setEditingGoal(goal);
    setDescription(goal.description);
    setTargetAmount(String(goal.targetAmount));
    setCurrentAmount(String(goal.currentAmount));
    setDeadline(goal.deadline);
    setStatus(goal.status);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmed = description.trim();
    const numTarget = Number(targetAmount);
    const numCurrent = Number(currentAmount);

    if (
      trimmed.length < SCHEMA_LIMITS.goalDescription.minLength ||
      trimmed.length > SCHEMA_LIMITS.goalDescription.maxLength
    ) {
      setFormError(
        `Goal description must be between 1 and ${SCHEMA_LIMITS.goalDescription.maxLength} characters.`,
      );
      return;
    }
    if (
      !Number.isFinite(numTarget) ||
      numTarget < SCHEMA_LIMITS.goalTargetAmount.min ||
      numTarget > SCHEMA_LIMITS.goalTargetAmount.max
    ) {
      setFormError('Target amount must be greater than 0.');
      return;
    }
    if (
      !Number.isFinite(numCurrent) ||
      numCurrent < SCHEMA_LIMITS.goalCurrentAmount.min ||
      numCurrent > SCHEMA_LIMITS.goalCurrentAmount.max
    ) {
      setFormError('Current saved amount must be 0 or greater.');
      return;
    }
    if (!SCHEMA_LIMITS.date.pattern.test(deadline)) {
      setFormError('Deadline must use YYYY-MM-DD format.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingGoal) {
        await updateGoal(editingGoal.id, {
          description: trimmed,
          targetAmount: numTarget,
          currentAmount: numCurrent,
          deadline,
          status,
        });
      } else {
        await addGoal({
          description: trimmed,
          targetAmount: numTarget,
          currentAmount: numCurrent,
          deadline,
        });
      }
      setModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleContributeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!contributeGoal) return;
    setContributionError('');
    const val = Number(contributionAmount);
    if (!Number.isFinite(val) || val <= 0 || val > SCHEMA_LIMITS.goalCurrentAmount.max) {
      setContributionError('Enter a contribution amount greater than 0.');
      return;
    }
    setContributing(true);
    try {
      await contributeToGoal(contributeGoal, val);
      setContributeGoal(null);
      setContributionAmount('');
    } finally {
      setContributing(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteGoal(deleteTarget.id);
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
          <p className="text-xs text-slate-500">Total Goal Target</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            {formatCurrency(summary.totalTarget, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1">{goals.length} financial goals</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Saved</p>
          <p className="font-mono text-2xl font-semibold text-teal-800 tabular-nums mt-1.5">
            {formatCurrency(summary.totalSaved, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {formatCurrency(Math.max(0, summary.totalTarget - summary.totalSaved), currency)}{' '}
            remaining
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Aggregate Progress</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            {summary.overallPct.toFixed(1)}%
          </p>
          <p className="text-xs text-slate-500 mt-1">Weighted across all goals</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Goal Achievements</p>
          <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums mt-1.5">
            {summary.achievedCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">{summary.activeCount} currently active</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              ['all', 'All Goals'],
              ['active', 'Active'],
              ['achieved', 'Achieved'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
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
          New Financial Goal
        </button>
      </div>

      {/* Goals List */}
      {filteredGoals.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-900">No financial goals in this view</p>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            Create a target amount and deadline to track savings progress over time.
          </p>
          <button
            type="button"
            disabled={writesDisabled}
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Create Financial Goal
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {filteredGoals.map((goal) => {
            const pct = Math.min(100, (goal.currentAmount / goal.targetAmount) * 100);
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const daysLeft = daysUntilDate(goal.deadline);
            const isLocked = goal.status === 'achieved' && !isAdmin;

            return (
              <div key={goal.id} className="p-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="text-base font-semibold text-slate-900">
                        {goal.description}
                      </h3>
                      {goal.status === 'achieved' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Achieved Milestone
                        </span>
                      ) : daysLeft < 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700">
                          <Clock className="w-3.5 h-3.5" />
                          Past Deadline ({Math.abs(daysLeft)}d overdue)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                          <Clock className="w-3.5 h-3.5" />
                          Active · {daysLeft} days left
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-xs text-slate-500 tabular-nums mt-1">
                      Target date: {goal.deadline} · Remaining:{' '}
                      {formatCurrency(remaining, currency)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Saved / Target</p>
                      <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(goal.currentAmount, currency)} /{' '}
                        {formatCurrency(goal.targetAmount, currency)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {goal.status === 'active' && (
                        <button
                          type="button"
                          disabled={writesDisabled}
                          onClick={() => {
                            setContributeGoal(goal);
                            setContributionAmount('');
                            setContributionError('');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg disabled:opacity-40 transition-colors whitespace-nowrap"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          Contribute
                        </button>
                      )}

                      {isLocked ? (
                        <span
                          title="Achieved goals are locked as milestones"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-500"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Locked
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={writesDisabled}
                          onClick={() => openEditModal(goal)}
                          aria-label={`Edit ${goal.description}`}
                          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md disabled:opacity-40 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={writesDisabled}
                        onClick={() => setDeleteTarget(goal)}
                        aria-label={`Delete ${goal.description}`}
                        className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md disabled:opacity-40 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        goal.status === 'achieved' ? 'bg-emerald-600' : 'bg-teal-700'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums w-12 text-right">
                    {pct.toFixed(0)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="goal-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between gap-4 mb-5">
              <h3 id="goal-modal-title" className="text-base font-semibold text-slate-900">
                {editingGoal ? 'Edit Financial Goal' : 'New Financial Goal'}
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
                  Goal Description
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.goalDescription.maxLength}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Emergency Savings Reserve"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Target Amount ({currency})
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min={SCHEMA_LIMITS.goalTargetAmount.min}
                    max={SCHEMA_LIMITS.goalTargetAmount.max}
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="10000"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Current Saved ({currency})
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min={SCHEMA_LIMITS.goalCurrentAmount.min}
                    max={SCHEMA_LIMITS.goalCurrentAmount.max}
                    value={currentAmount}
                    onChange={(e) => setCurrentAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Deadline</label>
                  <input
                    type="date"
                    required
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
                {editingGoal && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as GoalStatus)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    >
                      <option value="active">Active</option>
                      <option value="achieved">Achieved</option>
                    </select>
                  </div>
                )}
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
                  {submitting ? 'Saving...' : editingGoal ? 'Save Changes' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Contribution Modal */}
      {contributeGoal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contribute-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6">
            <div className="flex items-center justify-between gap-4 mb-3">
              <h3 id="contribute-modal-title" className="text-base font-semibold text-slate-900">
                Record Goal Contribution
              </h3>
              <button
                type="button"
                onClick={() => setContributeGoal(null)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-4">{contributeGoal.description}</p>
            <form onSubmit={(e) => void handleContributeSubmit(e)} className="space-y-4">
              {contributionError && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {contributionError}
                </p>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Contribution Amount ({currency})
                </label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0.01"
                  value={contributionAmount}
                  onChange={(e) => setContributionAmount(e.target.value)}
                  placeholder="250.00"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setContributeGoal(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={contributing}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  {contributing ? 'Saving...' : 'Add Contribution'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Financial Goal"
        description={`Remove "${deleteTarget?.description ?? ''}" from your goals list? This action cannot be undone.`}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
}
