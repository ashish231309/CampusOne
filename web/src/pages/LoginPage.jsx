import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn } from 'lucide-react';

import { Button } from '../components/ui/Button.jsx';
import { FormAlert } from '../components/ui/States.jsx';
import { Field, TextInput } from '../components/ui/Field.jsx';
import { useAuth } from '../context/authContext.js';
import { useToast } from '../context/toastContext.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useForm } from '../hooks/useForm.js';
import { paths } from '../routes/paths.js';
import { errorMessage } from '../utils/apiErrors.js';
import { email as emailRule, required } from '../utils/validation.js';

const schema = {
  email: [required('Enter your email address.'), emailRule()],
  password: [required('Enter your password.')],
};

export default function LoginPage() {
  useDocumentTitle();
  const { login, isAuthenticated, dashboardPath, sessionEndedReason } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);

  const from = location.state?.from;
  const redirectTo = from ? `${from.pathname}${from.search ?? ''}` : dashboardPath;
  const endReason = location.state?.reason ?? sessionEndedReason;

  useEffect(() => {
    if (isAuthenticated && redirectTo && redirectTo !== paths.login) {
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTo]);

  const form = useForm({
    initialValues: { email: '', password: '' },
    schema,
    onSubmit: async (values) => {
      try {
        await login(values);
        toast.success('Welcome back to CampusOne.', 'Signed in');
      } catch (error) {
        toast.error(errorMessage(error), 'Sign in failed');
        throw error;
      }
    },
  });

  return (
    <>
      <h1 className="text-title font-semibold text-ink">Sign in to CampusOne</h1>
      <p className="mt-2.5 text-label leading-relaxed text-muted">
        Use your institutional CampusOne credentials assigned by your administrator.
      </p>

      {endReason === 'expired' ? (
        <FormAlert tone="warning" className="mt-6">
          Your session expired, so you were signed out automatically. Sign in again to continue.
        </FormAlert>
      ) : from ? (
        <FormAlert tone="info" className="mt-6">
          Sign in to continue to the page you requested.
        </FormAlert>
      ) : null}

      {form.submitError ? <FormAlert className="mt-4">{form.submitError}</FormAlert> : null}

      <form className="mt-6 space-y-4" onSubmit={form.handleSubmit} noValidate>
        <Field label="Email address" required error={form.errorFor('email')}>
          <TextInput
            type="email"
            name="email"
            autoComplete="email"
            autoFocus
            placeholder="you@campusone.edu"
            value={form.values.email}
            onChange={form.handleChange('email')}
            onBlur={form.handleBlur('email')}
            hasError={Boolean(form.errorFor('email'))}
          />
        </Field>

        <Field label="Password" required error={form.errorFor('password')}>
          <TextInput
            type={showPassword ? 'text' : 'password'}
            name="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={form.values.password}
            onChange={form.handleChange('password')}
            onBlur={form.handleBlur('password')}
            hasError={Boolean(form.errorFor('password'))}
            className="pr-11"
          />

          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="focus-ring absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors hover:bg-beige/50 hover:text-ink"
          >
            {showPassword ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
          </button>
        </Field>

        <Button
          type="submit"
          size="lg"
          icon={LogIn}
          isLoading={form.isSubmitting}
          className="w-full"
        >
          Sign in
        </Button>
      </form>

      <p className="mt-6 border-t border-line/60 pt-5 text-center text-meta text-muted">
        Accounts are provisioned by your campus administrator. Contact the admin office if you need
        access or a password reset.
      </p>
    </>
  );
}
