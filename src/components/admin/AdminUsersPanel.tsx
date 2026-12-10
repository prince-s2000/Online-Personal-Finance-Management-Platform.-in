import { useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, Lock, Pencil, Plus, Search, Shield, Trash2, X } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import {
  SCHEMA_LIMITS,
  type UserAccount,
  type UserRole,
  type UserStatus,
} from '../../types/finance';
import { formatTimestamp, maskEmail } from '../../utils/format';
import { ConfirmDialog } from '../ConfirmDialog';

export function AdminUsersPanel() {
  const {
    firebaseUser,
    managedUsers,
    auditLogs,
    securitySettings,
    createManagedUser,
    updateManagedUser,
    deleteManagedUser,
  } = useFinance();

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | UserStatus>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('user');
  const [status, setStatus] = useState<UserStatus>('active');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<UserAccount | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredUsers = useMemo(() => {
    return managedUsers.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [managedUsers, roleFilter, statusFilter, searchQuery]);

  const reportSummary = useMemo(() => {
    const total = managedUsers.length;
    const active = managedUsers.filter((u) => u.status === 'active').length;
    const admins = managedUsers.filter((u) => u.role === 'admin').length;
    const restricted = managedUsers.filter((u) => u.status !== 'active').length;
    return { total, active, admins, restricted };
  }, [managedUsers]);

  const userActivityLogs = useMemo(
    () => auditLogs.filter((l) => l.category === 'user_management').slice(0, 8),
    [auditLogs],
  );

  const openCreateModal = () => {
    setEditingUser(null);
    setName('');
    setEmail('');
    setRole('user');
    setStatus('active');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (u: UserAccount) => {
    setEditingUser(u);
    setName(u.name);
    setEmail(u.email);
    setRole(u.role);
    setStatus(u.status);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (
      trimmedName.length < SCHEMA_LIMITS.userName.minLength ||
      trimmedName.length > SCHEMA_LIMITS.userName.maxLength
    ) {
      setFormError(`Name must be between 1 and ${SCHEMA_LIMITS.userName.maxLength} characters.`);
      return;
    }
    if (
      trimmedEmail.length < SCHEMA_LIMITS.email.minLength ||
      trimmedEmail.length > SCHEMA_LIMITS.email.maxLength ||
      !SCHEMA_LIMITS.email.pattern.test(trimmedEmail)
    ) {
      setFormError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingUser) {
        await updateManagedUser(editingUser, {
          name: trimmedName,
          email: trimmedEmail,
          role,
          status,
        });
      } else {
        await createManagedUser({
          name: trimmedName,
          email: trimmedEmail,
          role,
          status,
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
      await deleteManagedUser(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* User Account Overview Report */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Accounts</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            {reportSummary.total}
          </p>
          <p className="text-xs text-slate-500 mt-1">Registered in directory</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Active Members</p>
          <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums mt-1.5">
            {reportSummary.active}
          </p>
          <p className="text-xs text-slate-500 mt-1">Standard operational access</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Administrators</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1.5">
            {reportSummary.admins}
          </p>
          <p className="text-xs text-slate-500 mt-1">Privileged governance role</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Suspended / Pending</p>
          <p
            className={`font-mono text-2xl font-semibold tabular-nums mt-1.5 ${
              reportSummary.restricted > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {reportSummary.restricted}
          </p>
          <p className="text-xs text-slate-500 mt-1">Accounts requiring review</p>
        </div>
      </div>

      {/* Filter & Action Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or email..."
              aria-label="Search user accounts"
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            aria-label="Filter by role"
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          >
            <option value="all">All Roles</option>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | UserStatus)}
            aria-label="Filter by status"
            className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add User Account
        </button>
      </div>

      {/* User Directory Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">User Directory</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing {filteredUsers.length} of {managedUsers.length} user accounts
              {securitySettings.dataMaskingEnabled ? ' · Email masking active' : ''}
            </p>
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No user accounts match the current search or filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-6">Name</th>
                  <th className="py-2.5 px-4">Email</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Role</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Created</th>
                  <th className="py-2.5 px-6 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredUsers.map((u) => {
                  const isSelf = u.uid === firebaseUser?.uid;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-6 font-medium text-slate-900">
                        {u.name}
                        {isSelf && (
                          <span className="ml-2 text-xs font-normal text-slate-500">(You)</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                        {maskEmail(u.email, securitySettings.dataMaskingEnabled && !isSelf)}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium whitespace-nowrap">
                        {u.role === 'admin' ? (
                          <span className="inline-flex items-center gap-1 text-teal-800">
                            <Shield className="w-3.5 h-3.5" />
                            Admin
                          </span>
                        ) : (
                          <span className="text-slate-700">User</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium whitespace-nowrap">
                        {u.status === 'active' && (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Active
                          </span>
                        )}
                        {u.status === 'pending' && (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <Clock className="w-3.5 h-3.5" />
                            Pending
                          </span>
                        )}
                        {u.status === 'suspended' && (
                          <span className="inline-flex items-center gap-1 text-red-700">
                            <Lock className="w-3.5 h-3.5" />
                            Suspended
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatTimestamp(u.createdAt)}
                      </td>
                      <td className="py-2.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            aria-label={`Edit ${u.name}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setDeleteTarget(u)}
                            aria-label={`Delete ${u.name}`}
                            title={isSelf ? 'Cannot delete your active session account' : 'Delete user'}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 disabled:opacity-30 rounded-md transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent User Activity Report */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Recent User Activity Report</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Account provisioning, role changes, and status updates
          </p>
        </div>
        {userActivityLogs.length === 0 ? (
          <div className="p-6 text-sm text-slate-500 text-center">
            No user management activity logged yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {userActivityLogs.map((log) => (
              <div
                key={log.id}
                className="px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-900">{log.summary}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {log.action} · By {log.actorEmail}
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                  {formatTimestamp(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit User Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between gap-4 mb-5">
              <h3 id="user-modal-title" className="text-base font-semibold text-slate-900">
                {editingUser ? 'Update User Account' : 'Create User Account'}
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

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  maxLength={SCHEMA_LIMITS.email.maxLength}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as UserStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    <option value="active">Active</option>
                    <option value="pending">Pending</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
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
                  {submitting ? 'Saving...' : editingUser ? 'Save Account' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete User Account"
        description={`Permanently remove user account "${deleteTarget?.name ?? ''}" (${deleteTarget?.email ?? ''})?`}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
}
