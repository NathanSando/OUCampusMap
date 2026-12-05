import { AuthForm } from '@/components/AuthForm';
import { PasswordResetForm } from '@/components/PasswordResetForm';

export type AuthenticationMode = 'sign-in' | 'sign-up' | 'reset-password';

/** Nathan's OU account component. Session verification stays in AuthProvider. */
export function Authentication({ mode }: { mode: AuthenticationMode }) {
  if (mode === 'reset-password') return <PasswordResetForm />;
  return <AuthForm mode={mode} />;
}
