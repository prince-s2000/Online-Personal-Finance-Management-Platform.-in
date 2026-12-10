import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import {
  type AuditLoggingLevel,
  type AuditSeverity,
  type EncryptionStandard,
  SCHEMA_LIMITS,
} from '../../types/finance';
import { formatTimestamp } from '../../utils/format';

export function AdminSecurityPanel() {
  const { securitySettings, auditLogs, saveSecuritySettings } = useFinance();

  const [encryptionStandard, setEncryptionStandard] = useState<EncryptionStandard>(
    securitySettings.encryptionStandard,
  );
  const [requireMfaForAdmins, setRequireMfaForAdmins] = useState(
    securitySettings.requireMfaForAdmins,
  );
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(
    String(securitySettings.sessionTimeoutMinutes),
  );
  const [ipAllowlistEnabled, setIpAllowlistEnabled] = useState(securitySettings.ipAllowlistEnabled);
  const [auditLoggingLevel, setAuditLoggingLevel] = useState<AuditLoggingLevel>(
    securitySettings.auditLoggingLevel,
  );
  const [dataMaskingEnabled, setDataMaskingEnabled] = useState(securitySettings.dataMaskingEnabled);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [severityFilter, setSeverityFilter] = useState<'all' | AuditSeverity>('all');

  useEffect(() => {
    setEncryptionStandard(securitySettings.encryptionStandard);
    setRequireMfaForAdmins(securitySettings.requireMfaForAdmins);
    setSessionTimeoutMinutes(String(securitySettings.sessionTimeoutMinutes));
    setIpAllowlistEnabled(securitySettings.ipAllowlistEnabled);
    setAuditLoggingLevel(securitySettings.auditLoggingLevel);
    setDataMaskingEnabled(securitySettings.dataMaskingEnabled);
  }, [securitySettings]);

  const securityLogs = useMemo(() => {
    return auditLogs.filter((l) => {
      if (severityFilter !== 'all' && l.severity !== severityFilter) return false;
      return true;
    });
  }, [auditLogs, severityFilter]);

  const complianceChecks = useMemo(
    () => [
      {
        label: 'At-Rest & Transport Encryption',
        detail: `${encryptionStandard} enforced across financial records`,
        compliant: true,
      },
      {
        label: 'Administrator MFA Gate',
        detail: requireMfaForAdmins
          ? 'Verified multi-factor authentication required'
          : 'MFA requirement currently relaxed',
        compliant: requireMfaForAdmins,
      },
      {
        label: 'Audit Trail Granularity',
        detail: `Capturing at ${auditLoggingLevel} detail level`,
        compliant: auditLoggingLevel !== 'standard',
      },
    ],
    [encryptionStandard, requireMfaForAdmins, auditLoggingLevel],
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const timeoutVal = Number(sessionTimeoutMinutes);
    if (
      !Number.isFinite(timeoutVal) ||
      timeoutVal < SCHEMA_LIMITS.sessionTimeoutMinutes.min ||
      timeoutVal > SCHEMA_LIMITS.sessionTimeoutMinutes.max
    ) {
      setFormError(
        `Session timeout must be between ${SCHEMA_LIMITS.sessionTimeoutMinutes.min} and ${SCHEMA_LIMITS.sessionTimeoutMinutes.max} minutes.`,
      );
      return;
    }

    setSaving(true);
    try {
      await saveSecuritySettings({
        encryptionStandard,
        requireMfaForAdmins,
        sessionTimeoutMinutes: timeoutVal,
        ipAllowlistEnabled,
        auditLoggingLevel,
        dataMaskingEnabled,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Compliance Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {complianceChecks.map((check) => (
          <div key={check.label} className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <p className="text-xs font-medium text-slate-500">{check.label}</p>
              {check.compliant ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Compliant
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Advisory
                </span>
              )}
            </div>
            <p className="text-sm font-medium text-slate-900">{check.detail}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Encryption & Access Control Form */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck className="w-4 h-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Financial Data Security Controls
            </h2>
          </div>
          <p className="text-xs text-slate-500 mb-6">
            Configure encryption standards, access controls, and PII protection
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {formError && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {formError}
              </p>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Encryption Standard
              </label>
              <select
                value={encryptionStandard}
                onChange={(e) => setEncryptionStandard(e.target.value as EncryptionStandard)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                <option value="AES-256-GCM">AES-256-GCM</option>
                <option value="ChaCha20-Poly1305">ChaCha20-Poly1305</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Session Timeout (min)
                </label>
                <input
                  type="number"
                  required
                  min={SCHEMA_LIMITS.sessionTimeoutMinutes.min}
                  max={SCHEMA_LIMITS.sessionTimeoutMinutes.max}
                  value={sessionTimeoutMinutes}
                  onChange={(e) => setSessionTimeoutMinutes(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Audit Logging Level
                </label>
                <select
                  value={auditLoggingLevel}
                  onChange={(e) => setAuditLoggingLevel(e.target.value as AuditLoggingLevel)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  <option value="standard">Standard</option>
                  <option value="strict">Strict</option>
                  <option value="forensic">Forensic</option>
                </select>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-100">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireMfaForAdmins}
                  onChange={(e) => setRequireMfaForAdmins(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>
                  <span className="block text-sm font-medium text-slate-900">
                    Require Admin MFA
                  </span>
                  <span className="block text-xs text-slate-500">
                    Enforce verified multi-factor identity for governance roles
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ipAllowlistEnabled}
                  onChange={(e) => setIpAllowlistEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>
                  <span className="block text-sm font-medium text-slate-900">
                    IP Allowlist Enforcement
                  </span>
                  <span className="block text-xs text-slate-500">
                    Restrict administrative sessions to trusted network CIDRs
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={dataMaskingEnabled}
                  onChange={(e) => setDataMaskingEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                />
                <span>
                  <span className="block text-sm font-medium text-slate-900">
                    Mask User PII in Tables
                  </span>
                  <span className="block text-xs text-slate-500">
                    Partially obscure member emails in administrative directory views
                  </span>
                </span>
              </label>
            </div>

            <div className="pt-3 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Last updated: {formatTimestamp(securitySettings.updatedAt)}
              </span>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {saving ? 'Updating...' : 'Update Security Policy'}
              </button>
            </div>
          </form>
        </div>

        {/* Security & Compliance Logs */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Security Compliance &amp; Audit Logs
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Immutable governance and policy modification trail
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
              {(['all', 'info', 'warning', 'critical'] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                    severityFilter === sev
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          {securityLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 flex-1 flex items-center justify-center">
              No security or compliance events recorded for this filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
              {securityLogs.map((log) => (
                <div key={log.id} className="px-6 py-3.5 hover:bg-slate-50/70">
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      {log.severity === 'critical' && (
                        <span className="inline-flex items-center gap-1 text-red-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Critical · {log.action}
                        </span>
                      )}
                      {log.severity === 'warning' && (
                        <span className="inline-flex items-center gap-1 text-amber-700">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Warning · {log.action}
                        </span>
                      )}
                      {log.severity === 'info' && (
                        <span className="inline-flex items-center gap-1 text-slate-700">
                          <Info className="w-3.5 h-3.5 text-teal-700" />
                          Info · {log.action}
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                      {formatTimestamp(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800">{log.summary}</p>
                  <p className="text-xs text-slate-500 mt-0.5">Actor: {log.actorEmail}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
