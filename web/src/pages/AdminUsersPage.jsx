import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Pencil, RefreshCw, Save, Shield, Trash2, UserPlus } from 'lucide-react';

import { PageHeader } from '../components/layout/PageHeader.jsx';
import { Avatar } from '../components/ui/Avatar.jsx';
import { Badge, StatusPill } from '../components/ui/Badge.jsx';
import { Button, IconButton } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { Field, Select, TextInput } from '../components/ui/Field.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { SearchInput } from '../components/ui/SearchInput.jsx';
import { Skeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState, ErrorState, FormAlert } from '../components/ui/States.jsx';
import { ROLE_LABELS, ROLES } from '../constants/roles.js';
import { useAuth } from '../context/authContext.js';
import { useToast } from '../context/toastContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useForm } from '../hooks/useForm.js';
import { paths } from '../routes/paths.js';
import { userService } from '../services/userService.js';
import { describeLoadError, errorMessage, fieldErrors } from '../utils/apiErrors.js';
import { email as emailRule, minLength, required } from '../utils/validation.js';

const UserFormModal = ({ userItem, onClose, onSave }) => {
  const isEditing = Boolean(userItem);
  const form = useForm({
    initialValues: userItem
      ? {
          name: userItem.name ?? '',
          email: userItem.email ?? '',
          password: '',
          role: userItem.role ?? ROLES.STUDENT,
          department_scope: userItem.department_scope ?? '',
          status: userItem.status ?? 'active',
        }
      : {
          name: '',
          email: '',
          password: '',
          role: ROLES.AUTHORITY,
          department_scope: 'ALL',
          status: 'active',
        },
    schema: {
      name: [required('Name is required.')],
      email: [required('Email is required.'), emailRule()],
      ...(isEditing
        ? {}
        : {
            password: [
              required('Initial password is required.'),
              minLength(8, 'Password must be at least 8 characters.'),
            ],
          }),
    },
    onSubmit: async (values, { setErrors, setSubmitError }) => {
      try {
        const payload = {
          name: values.name.trim(),
          email: values.email.trim().toLowerCase(),
          role: values.role,
          department_scope: values.department_scope.trim()
            ? values.department_scope.trim().toUpperCase()
            : null,
          status: values.status,
          ...(!isEditing ? { password: values.password } : {}),
        };
        await onSave(payload);
      } catch (error) {
        const apiFields = fieldErrors(error);
        if (Object.keys(apiFields).length > 0) setErrors(apiFields);
        setSubmitError(errorMessage(error));
      }
    },
  });

  const formId = 'campusone-admin-user-form';

  return (
    <Modal
      open
      onClose={form.isSubmitting ? undefined : onClose}
      title={isEditing ? `Edit account — ${userItem.name}` : 'Create user account'}
      description="Configure role, department scope (for Higher Authority accounts), and account status."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            icon={isEditing ? Save : UserPlus}
            isLoading={form.isSubmitting}
          >
            {isEditing ? 'Save changes' : 'Create account'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        {form.submitError ? <FormAlert tone="danger">{form.submitError}</FormAlert> : null}

        <Field label="Full name" required error={form.errorFor('name')}>
          <TextInput
            name="name"
            value={form.values.name}
            onChange={form.handleChange('name')}
            hasError={Boolean(form.errorFor('name'))}
          />
        </Field>

        <Field label="Email" required error={form.errorFor('email')}>
          <TextInput
            type="email"
            name="email"
            value={form.values.email}
            onChange={form.handleChange('email')}
            hasError={Boolean(form.errorFor('email'))}
          />
        </Field>

        {!isEditing ? (
          <Field label="Initial password" required error={form.errorFor('password')}>
            <TextInput
              type="password"
              name="password"
              placeholder="Minimum 8 characters"
              value={form.values.password}
              onChange={form.handleChange('password')}
              hasError={Boolean(form.errorFor('password'))}
            />
          </Field>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Role" required>
            <Select name="role" value={form.values.role} onChange={form.handleChange('role')}>
              <option value={ROLES.STUDENT}>Student</option>
              <option value={ROLES.FACULTY}>Faculty</option>
              <option value={ROLES.AUTHORITY}>Higher Authority</option>
              <option value={ROLES.ADMIN}>Administrator</option>
            </Select>
          </Field>

          <Field label="Account status">
            <Select name="status" value={form.values.status} onChange={form.handleChange('status')}>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
            </Select>
          </Field>
        </div>

        <Field
          label="Department scope"
          hint="Used for Higher Authority accounts (e.g. CSE, ECE, or ALL for Registrar / Principal)."
        >
          <TextInput
            name="department_scope"
            placeholder="ALL or CSE"
            value={form.values.department_scope}
            onChange={form.handleChange('department_scope')}
          />
        </Field>
      </form>
    </Modal>
  );
};

const AdminResetPasswordForm = ({ targetUser, onClose, onSaved }) => {
  const form = useForm({
    initialValues: { newPassword: '', confirmPassword: '' },
    schema: {
      newPassword: [
        required('Enter a new password.'),
        minLength(8, 'Password must be at least 8 characters.'),
      ],
      confirmPassword: [
        required('Confirm the new password.'),
        (value, values) => (value !== values.newPassword ? 'Passwords do not match.' : undefined),
      ],
    },
    onSubmit: async (values, { setErrors, setSubmitError }) => {
      try {
        await onSaved(values.newPassword);
      } catch (error) {
        const apiFields = fieldErrors(error);
        if (Object.keys(apiFields).length > 0) setErrors(apiFields);
        setSubmitError(errorMessage(error));
      }
    },
  });

  const formId = 'campusone-admin-reset-password-form';
  return (
    <Modal
      open
      onClose={form.isSubmitting ? undefined : onClose}
      title={`Reset password — ${targetUser.name}`}
      description={`Set a new login password for ${targetUser.email} (${ROLE_LABELS[targetUser.role]}). Existing sessions for this account will be revoked.`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            icon={KeyRound}
            isLoading={form.isSubmitting}
          >
            Set password
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        {form.submitError ? <FormAlert tone="danger">{form.submitError}</FormAlert> : null}

        <Field label="New password" required error={form.errorFor('newPassword')}>
          <TextInput
            type="password"
            name="newPassword"
            placeholder="Minimum 8 characters"
            value={form.values.newPassword}
            onChange={form.handleChange('newPassword')}
            hasError={Boolean(form.errorFor('newPassword'))}
          />
        </Field>

        <Field label="Confirm new password" required error={form.errorFor('confirmPassword')}>
          <TextInput
            type="password"
            name="confirmPassword"
            value={form.values.confirmPassword}
            onChange={form.handleChange('confirmPassword')}
            hasError={Boolean(form.errorFor('confirmPassword'))}
          />
        </Field>
      </form>
    </Modal>
  );
};

export default function AdminUsersPage() {
  useDocumentTitle();
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [userModal, setUserModal] = useState({ open: false, item: null });
  const [resetTarget, setResetTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchUsers = useCallback(
    async (signal) =>
      userService.list(
        {
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(roleFilter ? { role: roleFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        },
        { signal },
      ),
    [search, roleFilter, statusFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchUsers(controller.signal)
      .then((list) => {
        setUsers(list);
        setLoadError(null);
      })
      .catch((error) => {
        if (!error?.isCancelled && !controller.signal.aborted) {
          setLoadError(describeLoadError(error));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [fetchUsers]);

  const reload = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setIsRefreshing(true);
      else setIsLoading(true);
      try {
        setUsers(await fetchUsers());
        setLoadError(null);
      } catch (error) {
        if (!error?.isCancelled) setLoadError(describeLoadError(error));
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [fetchUsers],
  );

  return (
    <div>
      <PageHeader
        title="Users & Password Management"
        description="Manage accounts across all roles. Only Administrators can reset passwords for other users; every user can change their own password from the account menu."
        breadcrumbs={[{ label: 'Overview', to: paths.adminDashboard }, { label: 'Users' }]}
        aside={<Badge tone="beige">{users.length} accounts</Badge>}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              isLoading={isRefreshing}
              onClick={() => reload({ silent: true })}
            >
              Refresh
            </Button>
            <Button size="sm" icon={UserPlus} onClick={() => setUserModal({ open: true, item: null })}>
              Add user
            </Button>
          </>
        }
      />

      <Card className="mb-6 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch('')}
            placeholder="Search name, email or scope…"
            aria-label="Search users"
          />
          <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="">All roles</option>
            <option value={ROLES.ADMIN}>Administrator</option>
            <option value={ROLES.AUTHORITY}>Higher Authority</option>
            <option value={ROLES.FACULTY}>Faculty</option>
            <option value={ROLES.STUDENT}>Student</option>
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </Select>
        </div>
      </Card>

      {isLoading ? (
        <Card className="p-5 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </Card>
      ) : loadError ? (
        <ErrorState title="Could not load users" description={loadError.message} onRetry={reload} />
      ) : users.length === 0 ? (
        <EmptyState
          icon={Shield}
          title="No matching accounts"
          description="Try clearing the search or filter criteria."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left">
              <thead>
                <tr className="border-b border-line/70 bg-canvas-deep text-micro font-semibold text-muted uppercase">
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Scope / Profile</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 text-body">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-canvas/60">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar name={u.name} size="sm" />
                        <div>
                          <p className="font-semibold text-ink">
                            {u.name}
                            {u.id === currentUser?.id ? (
                              <span className="ml-1.5 text-micro font-semibold text-muted">(You)</span>
                            ) : null}
                          </p>
                          <p className="text-meta text-muted">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone="beige">{ROLE_LABELS[u.role] ?? u.role}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-label text-muted">
                      {u.department_scope
                        ? `Scope: ${u.department_scope}`
                        : u.student_profile
                          ? `${u.student_profile.roll_no} · ${u.student_profile.department}`
                          : u.faculty_profile
                            ? `${u.faculty_profile.department} · ${u.faculty_profile.designation}`
                            : 'Campus-wide'}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill status={u.status === 'blocked' ? 'danger' : 'active'} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <IconButton
                          icon={KeyRound}
                          label={`Reset password for ${u.name}`}
                          onClick={() => setResetTarget(u)}
                          className="size-8"
                        />
                        <IconButton
                          icon={Pencil}
                          label={`Edit ${u.name}`}
                          onClick={() => setUserModal({ open: true, item: u })}
                          className="size-8"
                        />
                        {u.id !== currentUser?.id ? (
                          <IconButton
                            icon={Trash2}
                            label={`Delete ${u.name}`}
                            variant="dangerGhost"
                            onClick={() => setDeleteTarget(u)}
                            className="size-8"
                          />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {userModal.open ? (
        <UserFormModal
          key={userModal.item?.id ?? 'new-user'}
          userItem={userModal.item}
          onClose={() => setUserModal({ open: false, item: null })}
          onSave={async (payload) => {
            if (userModal.item) {
              await userService.update(userModal.item.id, payload);
              toast.success('Account updated.', 'Saved');
            } else {
              await userService.create(payload);
              toast.success('Account created.', 'Added');
            }
            setUserModal({ open: false, item: null });
            await reload({ silent: true });
          }}
        />
      ) : null}

      {resetTarget ? (
        <AdminResetPasswordForm
          key={resetTarget.id}
          targetUser={resetTarget}
          onClose={() => setResetTarget(null)}
          onSaved={async (newPassword) => {
            await userService.resetPassword(resetTarget.id, newPassword);
            toast.success(`Password updated for ${resetTarget.name}.`, 'Password reset');
            setResetTarget(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setIsDeleting(true);
          try {
            await userService.remove(deleteTarget.id);
            toast.info(`Deleted ${deleteTarget.name}.`, 'Account removed');
            setDeleteTarget(null);
            await reload({ silent: true });
          } catch (error) {
            toast.error(errorMessage(error), 'Could not delete account');
          } finally {
            setIsDeleting(false);
          }
        }}
        isConfirming={isDeleting}
        title={`Delete ${deleteTarget?.name ?? 'user'}?`}
        description="This permanently removes the user account and logs the action in AuditLog."
        confirmLabel="Delete user"
      />
    </div>
  );
}
