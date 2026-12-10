import { useMemo, useState } from 'react';
import { Plus, Sparkles, ArrowUpRight, PiggyBank, Receipt, Target } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { formatCurrency, getCycleWindowStart } from '../../utils/format';

interface UserOverviewPanelProps {
  onNavigateTab: (tab: 'overview' | 'expenses' | 'budgets' | 'goals') => void;
}

export function UserOverviewPanel({ onNavigateTab }: UserOverviewPanelProps) {
  const {
    expenses,
    budgets,
    goals,
    systemSettings,
    isAdmin,
    dataLoading,
    loadSampleFinanceData,
  } = useFinance();

  const [seeding, setSeeding] = useState(false);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const currency = systemSettings.defaultCurrency;
  const writesDisabled = systemSettings.maintenanceMode && !isAdmin;

  const monthlyStart = useMemo(
    () => getCycleWindowStart('Monthly', systemSettings.fiscalMonthStartDay),
    [systemSettings.fiscalMonthStartDay],
  );

  const monthlySpend = useMemo(
    () =>
      expenses
        .filter((e) => e.date >= monthlyStart)
        .reduce((sum, e) => sum + e.amount, 0),
    [expenses, monthlyStart],
  );

  const totalBudgetLimit = useMemo(
    () => budgets.reduce((sum, b) => sum + b.amount, 0),
    [budgets],
  );

  const budgetSpendMatched = useMemo(() => {
    return budgets.reduce((sum, b) => {
      const start = getCycleWindowStart(b.duration, systemSettings.fiscalMonthStartDay);
      const spent = expenses
        .filter((e) => e.category === b.category && e.date >= start)
        .reduce((acc, e) => acc + e.amount, 0);
      return sum + spent;
    }, 0);
  }, [budgets, expenses, systemSettings.fiscalMonthStartDay]);

  const remainingBudget = totalBudgetLimit - budgetSpendMatched;

  const goalTotals = useMemo(() => {
    const saved = goals.reduce((sum, g) => sum + g.currentAmount, 0);
    const target = goals.reduce((sum, g) => sum + g.targetAmount, 0);
    const pct = target > 0 ? Math.min(100, (saved / target) * 100) : 0;
    const achieved = goals.filter((g) => g.status === 'achieved').length;
    return { saved, target, pct, achieved };
  }, [goals]);

  // 6-month spending series
  const monthlySeries = useMemo(() => {
    const now = new Date();
    const months: Array<{ key: string; label: string; total: number; count: number }> = [];
    for (let i = 5; i >= 0; i -= 1) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleDateString('en-US', { month: 'short' });
      months.push({ key, label, total: 0, count: 0 });
    }
    for (const exp of expenses) {
      const prefix = exp.date.slice(0, 7);
      const bucket = months.find((m) => m.key === prefix);
      if (bucket) {
        bucket.total += exp.amount;
        bucket.count += 1;
      }
    }
    return months;
  }, [expenses]);

  const maxMonthlyTotal = useMemo(
    () => Math.max(100, ...monthlySeries.map((m) => m.total)),
    [monthlySeries],
  );

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of expenses) {
      map.set(exp.category, (map.get(exp.category) ?? 0) + exp.amount);
    }
    const totalAll = expenses.reduce((s, e) => s + e.amount, 0);
    return Array.from(map.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        share: totalAll > 0 ? (amount / totalAll) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [expenses]);

  const isEmptyWorkspace = expenses.length === 0 && budgets.length === 0 && goals.length === 0;

  const handleLoadSample = async () => {
    setSeeding(true);
    try {
      await loadSampleFinanceData();
    } finally {
      setSeeding(false);
    }
  };

  if (dataLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="lg:col-span-5 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isEmptyWorkspace && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Your personal ledger is ready
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Record your first expense, set a category budget, or load a starter dataset to explore
              visualizations right away.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={seeding || writesDisabled}
              onClick={() => void handleLoadSample()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-4 h-4 text-teal-700" />
              {seeding ? 'Loading Sample...' : 'Load Starter Dataset'}
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('expenses')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Log First Expense
            </button>
          </div>
        </div>
      )}

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Current Cycle Spend</span>
            <Receipt className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {formatCurrency(monthlySpend, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Since {monthlyStart} · {expenses.length} entries total
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Configured Budgets</span>
            <PiggyBank className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {formatCurrency(totalBudgetLimit, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            Across {budgets.length} active {budgets.length === 1 ? 'category' : 'categories'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Remaining Budget</span>
            <ArrowUpRight className="w-4 h-4 text-slate-400" />
          </div>
          <p
            className={`font-mono text-2xl font-semibold tabular-nums mt-2 ${
              remainingBudget < 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {formatCurrency(remainingBudget, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            {remainingBudget < 0 ? 'Over configured limit' : 'Available across budgets'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Goals Saved</span>
            <Target className="w-4 h-4 text-slate-400" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-2">
            {formatCurrency(goalTotals.saved, currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1.5">
            <span className="font-mono tabular-nums">{goalTotals.pct.toFixed(1)}%</span> of{' '}
            <span className="font-mono tabular-nums">
              {formatCurrency(goalTotals.target, currency)}
            </span>{' '}
            · {goalTotals.achieved} achieved
          </p>
        </div>
      </div>

      {/* Charts & Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 6-Month Spending Trend Chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">6-Month Spending Trend</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Monthly aggregated outflow in {currency}
              </p>
            </div>
            {hoveredMonthIdx !== null && monthlySeries[hoveredMonthIdx] && (
              <div className="text-right">
                <p className="text-xs text-slate-500">
                  {monthlySeries[hoveredMonthIdx].label} ({monthlySeries[hoveredMonthIdx].count}{' '}
                  items)
                </p>
                <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(monthlySeries[hoveredMonthIdx].total, currency)}
                </p>
              </div>
            )}
          </div>

          <div className="h-56 flex items-end gap-3 pt-4 border-b border-slate-200 pb-2">
            {monthlySeries.map((bucket, idx) => {
              const heightPct = Math.max(4, Math.round((bucket.total / maxMonthlyTotal) * 100));
              const isActive = hoveredMonthIdx === idx;
              return (
                <div
                  key={bucket.key}
                  className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer"
                  onMouseEnter={() => setHoveredMonthIdx(idx)}
                  onMouseLeave={() => setHoveredMonthIdx(null)}
                >
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums mb-1.5 opacity-90">
                    {bucket.total > 0 ? formatCurrency(bucket.total, currency) : '—'}
                  </span>
                  <div className="w-full max-w-[52px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-md transition-colors ${
                        isActive
                          ? 'bg-teal-800'
                          : bucket.total > 0
                            ? 'bg-teal-700'
                            : 'bg-slate-200'
                      }`}
                      style={{ height: `${bucket.total > 0 ? heightPct : 3}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-3 pt-2.5">
            {monthlySeries.map((bucket) => (
              <div key={bucket.key} className="flex-1 text-center text-xs font-medium text-slate-600">
                {bucket.label}
              </div>
            ))}
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Category Distribution</h2>
              <p className="text-xs text-slate-500 mt-0.5">Top spending categories by volume</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('expenses')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0"
            >
              View Ledger
            </button>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 py-12">
              No expense categories recorded yet.
            </div>
          ) : (
            <div className="space-y-4 flex-1">
              {categoryBreakdown.map((item) => (
                <div key={item.category}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-medium text-slate-800 truncate">{item.category}</span>
                    <span className="font-mono text-xs text-slate-700 tabular-nums shrink-0 ml-2">
                      {formatCurrency(item.amount, currency)} · {item.share.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-slate-800 rounded-full"
                      style={{ width: `${Math.max(3, item.share)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Expenses + Active Goals Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Expenses</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('expenses')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0"
            >
              Manage Expenses
            </button>
          </div>
          {expenses.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No expenses tracked yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {expenses.slice(0, 5).map((exp) => (
                <div
                  key={exp.id}
                  className="px-6 py-3 flex items-center justify-between gap-4 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{exp.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {exp.category} · <span className="font-mono tabular-nums">{exp.date}</span>
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                    {formatCurrency(exp.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900">Goal Milestones</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('goals')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0"
            >
              Manage Goals
            </button>
          </div>
          {goals.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No financial goals created yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {goals.slice(0, 4).map((goal) => {
                const pct = Math.min(100, (goal.currentAmount / goal.targetAmount) * 100);
                return (
                  <div key={goal.id} className="px-6 py-4">
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {goal.description}
                      </p>
                      <span
                        className={`text-xs font-medium shrink-0 ${
                          goal.status === 'achieved' ? 'text-emerald-700' : 'text-slate-600'
                        }`}
                      >
                        {goal.status === 'achieved' ? 'Achieved' : `${pct.toFixed(0)}%`}
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mb-1.5">
                      <div
                        className={`h-full rounded-full ${
                          goal.status === 'achieved' ? 'bg-emerald-600' : 'bg-teal-700'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      {formatCurrency(goal.currentAmount, currency)} /{' '}
                      {formatCurrency(goal.targetAmount, currency)} · Due {goal.deadline}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
