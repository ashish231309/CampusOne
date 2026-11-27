import { useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';

import { Button } from '../ui/Button.jsx';
import { Field, TextInput } from '../ui/Field.jsx';
import { Modal } from '../ui/Modal.jsx';
import { FormAlert } from '../ui/States.jsx';
import { useToast } from '../../context/toastContext.js';
import { useForm } from '../../hooks/useForm.js';
import { authService } from '../../services/authService.js';
import { errorMessage, fieldErrors } from '../../utils/apiErrors.js';
import { minLength, required } from '../../utils/validation.js';

const schema = {
  currentPassword: [required('Enter your current password.')],
  newPassword: [
    required('Enter a new password.'),
    minLength(8, 'New password must be at least 8 characters.'),
    (value, values) =>
      value && value === values.currentPassword
        ? 'New password must differ from your current password.'
        : undefined,
  ],
  confirmPassword: [
    required('Confirm your new password.'),
    (value, values) =>
      value !== values.newPassword ? 'Passwords do not match.' : undefined,
  ],
};

const ChangePasswordForm = ({ onClose }) => {
  const toast = useToast();
  const [showPasswords, setShowPasswords] = useState(false);

  const form = useForm({
    initialValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
    schema,
    onSubmit: async (values, { setErrors, setSubmitError }) => {
      try {
        await authService.changePassword({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        });
        toast.success('Your password has been updated.', 'Password changed');
        onClose();
      } catch (error) {
        const apiFields = fieldErrors(error);
        if (Object.keys(apiFields).length > 0) setErrors(apiFields);
        setSubmitError(errorMessage(error));
      }
    },
  });

  const formId = 'campusone-change-password-form';
  const inputType = showPasswords ? 'text' : 'password';

  return (
    <Modal
      open
      onClose={form.isSubmitting ? undefined : onClose}
      title="Change your password"
      description="Update your CampusOne login credentials. Other active sessions on your account will be signed out for security."
      size="md"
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
            Update password
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        {form.submitError ? <FormAlert tone="danger">{form.submitError}</FormAlert> : null}

        <Field label="Current password" required error={form.errorFor('currentPassword')}>
          <TextInput
            type={inputType}
            name="currentPassword"
            autoComplete="current-password"
            value={form.values.currentPassword}
            onChange={form.handleChange('currentPassword')}
            onBlur={form.handleBlur('currentPassword')}
            hasError={Boolean(form.errorFor('currentPassword'))}
          />
        </Field>

        <Field
          label="New password"
          required
          hint="Minimum 8 characters."
          error={form.errorFor('newPassword')}
        >
          <TextInput
            type={inputType}
            name="newPassword"
            autoComplete="new-password"
            value={form.values.newPassword}
            onChange={form.handleChange('newPassword')}
            onBlur={form.handleBlur('newPassword')}
            hasError={Boolean(form.errorFor('newPassword'))}
          />
        </Field>

        <Field label="Confirm new password" required error={form.errorFor('confirmPassword')}>
          <TextInput
            type={inputType}
            name="confirmPassword"
            autoComplete="new-password"
            value={form.values.confirmPassword}
            onChange={form.handleChange('confirmPassword')}
            onBlur={form.handleBlur('confirmPassword')}
            hasError={Boolean(form.errorFor('confirmPassword'))}
          />
        </Field>

        <button
          type="button"
          onClick={() => setShowPasswords((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-meta font-medium text-muted hover:text-ink"
        >
          {showPasswords ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          {showPasswords ? 'Hide passwords' : 'Show passwords'}
        </button>
      </form>
    </Modal>
  );
};

export const ChangePasswordModal = ({ open, onClose }) => {
  if (!open) return null;
  return <ChangePasswordForm onClose={onClose} />;
};
