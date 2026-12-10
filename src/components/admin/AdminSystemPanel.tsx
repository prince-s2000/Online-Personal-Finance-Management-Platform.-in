import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Sliders } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { CURRENCY_CODES, type CurrencyCode, SCHEMA_LIMITS } from '../../types/finance';
import { formatTimestamp } from '../../utils/format';

export function AdminSystemPanel() {
  const { systemSettings, auditLogs, saveSystemSettings } = useFinance();

  const [defaultCurrency, setDefaultCurrency] = useState<CurrencyCode>(
    systemSettings.defaultCurrency,
  );
  const [fiscalMonthStartDay, setFiscalMonthStartDay] = useState(
    String(systemSettings.fiscalMonthStartDay),
  );
  const [budgetAlertsEnabled, setBudgetAlertsEnabled] = useState(
    systemSettings.budgetAlertsEnabled,
  );
  const [goalAutoMilestoneEnabled, setGoalAutoMilestoneEnabled] = useState(
    systemSettings.goalAutoMilestoneEnabled,
  );
  const [maintenanceMode, setMaintenanceMode] = useState(systemSettings.maintenanceMode);
  const [allowNewRegistrations, setAllowNewRegistrations] = useState(
    systemSettings.allowNewRegistrations,
  );
  const [retentionDays, setRetentionDays] = useState(String(systemSettings.retentionDays));
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDefaultCurrency(systemSettings.defaultCurrency);
    setFiscalMonthStartDay(String(systemSettings.fiscalMonthStartDay));
    setBudgetAlertsEnabled(systemSettings.budgetAlertsEnabled);
    setGoalAutoMilestoneEnabled(systemSettings.goalAutoMilestoneEnabled);
    setMaintenanceMode(systemSettings.maintenanceMode);
    setAllowNewRegistrations(systemSettings.allowNewRegistrations);
    setRetentionDays(String(systemSettings.retentionDays));
  }, [systemSettings]);

  const systemChangeLogs = useMemo(
    () => auditLogs.filter((l) => l.category === 'system_settings'),
    [auditLogs],
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const startDay = Number(fiscalMonthStartDay);
    const retention = Number(retentionDays);

    if (
      !Number.isFinite(startDay) ||
      startDay < SCHEMA_LIMITS.fiscalMonthStartDay.min ||
      startDay > SCHEMA_LIMITS.fiscalMonthStartDay.max
    ) {
      setFormError('Fiscal month start day must be between 1 and 28.');
      return;
    }
    if (
      !Number.isFinite(retention) ||
      retention < SCHEMA_LIMITS.retentionDays.min ||
      retention > SCHEMA_LIMITS.retentionDays.max
    ) {
      setFormError(
        `Retention window must be between ${SCHEMA_LIMITS.retentionDays.min} and ${SCHEMA_LIMITS.retentionDays.max} days.`,
      );
      return;
    }

    setSaving(true);
    try {
      await saveSystemSettings({
        defaultCurrency,
        fiscalMonthStartDay: startDay,
        budgetAlertsEnabled,
        goalAutoMilestoneEnabled,
        maintenanceMode,
        allowNewRegistrations,
        retentionDays: retention,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* System Overview Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Default Currency</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 mt-1.5">
            {systemSettings.defaultCurrency}
          </p>
          <p className="text-xs text-slate-500 mt-1">Applied across user ledgers</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Fiscal Cycle Start</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            Day {systemSettings.fiscalMonthStartDay}
          </p>
          <p className="text-xs text-slate-500 mt-1">Monthly budget reset day</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Record Retention</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            {systemSettings.retentionDays}d
          </p>
          <p className="text-xs text-slate-500 mt-1">Audit &amp; ledger archival window</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Platform Mode</p>
          <p
            className={`text-xl font-semibold mt-1.5 ${
              systemSettings.maintenanceMode ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {systemSettings.maintenanceMode ? 'Maintenance' : 'Operational'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Registrations: {systemSettings.allowNewRegistrations ? 'Open' : 'Paused'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Configuration Settings Panel */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-1">
            <Sliders className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">
              System Preferences &amp; Features
            </h2>
          </div>
          <p className="text-xs text-slate-500 mb-6">
            Manage global defaults, automated budget/goal behaviors, and access flags
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {formError && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Currency
                </label>
                <select
                  value={defaultCurrency}
                  onChange={(e) => setDefaultCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  {CURRENCY_CODES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Fiscal Start Day
                </label>
                <input
                  type="number"
                  required
                  min={SCHEMA_LIMITS.fiscalMonthStartDay.min}
                  max={SCHEMA_LIMITS.fiscalMonthStartDay.max}
                  value={fiscalMonthStartDay}
                  onChange={(e) => setFiscalMonthStartDay(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Retention (Days)
                </label>
                <input
                  type="number"
                  required
                  min={SCHEMA_LIMITS.retentionDays.min}
                  max={SCHEMA_LIMITS.retentionDays.max}
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-100">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={budgetAlertsEnabled}
                  onChange={(e) => setBudgetAlertsEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>
                  <span className="block text-sm font-medium text-slate-900">
                    Budget Threshold Alerts
                  </span>
                  <span className="block text-xs text-slate-500">
                    Highlight budgets approaching configured utilization warning thresholds
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={goalAutoMilestoneEnabled}
                  onChange={(e) => setGoalAutoMilestoneEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>
                  <span className="block text-sm font-medium text-slate-900">
                    Automatic Goal Achievement
                  </span>
                  <span className="block text-xs text-slate-500">
                    Transition active goals to achieved status when saved amount reaches 100%
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowNewRegistrations}
                  onChange={(e) => setAllowNewRegistrations(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>
                  <span className="block text-sm font-medium text-slate-900">
                    Allow New User Registrations
                  </span>
                  <span className="block text-xs text-slate-500">
                    Permit newly authenticated users to provision a workspace profile
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={maintenanceMode}
                  onChange={(e) => setMaintenanceMode(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>
                  <span className="block text-sm font-medium text-slate-900">
                    Read-Only Maintenance Mode
                  </span>
                  <span className="block text-xs text-slate-500">
                    Temporarily pause standard user mutations while preserving admin access
                  </span>
                </span>
              </label>
            </div>

            <div className="pt-3 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Last saved: {formatTimestamp(systemSettings.updatedAt)}
              </span>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {saving ? 'Saving...' : 'Save System Settings'}
              </button>
            </div>
          </form>
        </div>

        {/* Configuration Changes & System Updates Log */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Configuration Changes &amp; Updates Log
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chronological record of system preference modifications
            </p>
          </div>

          {systemChangeLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 flex-1 flex items-center justify-center">
              No configuration changes recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
              {systemChangeLogs.map((log) => (
                <div key={log.id} className="px-6 py-3.5 hover:bg-slate-50/70">
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="text-xs font-medium text-slate-800">{log.action}</span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                      {formatTimestamp(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{log.summary}</p>
                  <p className="text-xs text-slate-500 mt-0.5">Updated by {log.actorEmail}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
