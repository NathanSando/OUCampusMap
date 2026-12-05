import { isOuEmail, isVerifiedOuUser } from '@ou-campus-map/shared-types';
import { createClient } from '@supabase/supabase-js';
import { config, isDemoMode } from '@/constants/config';

/** Recovery sessions stay in memory and never enter the normal app AuthProvider. */
export function createPasswordRecovery() {
  if (isDemoMode) return null;
  const client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      storageKey: 'ou-map-password-recovery',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  let verifiedEmail: string | null = null;
  const clear = async () => {
    verifiedEmail = null;
    try {
      await client.auth.signOut({ scope: 'local' });
    } catch {
      /* Best effort cleanup. */
    }
  };
  return {
    async sendCode(email: string) {
      if (!isOuEmail(email)) throw new Error('Use your @ou.edu email address.');
      await clear();
      const { error } = await client.auth.resetPasswordForEmail(email.trim().toLowerCase());
      if (error) throw new Error('Unable to send a code right now. Wait a moment and try again.');
    },
    async verifyCode(email: string, token: string) {
      verifiedEmail = null;
      if (!isOuEmail(email) || !/^\d{6}$/.test(token)) {
        throw new Error('Enter the six-digit code from your recovery email.');
      }
      const normalized = email.trim().toLowerCase();
      const { data, error } = await client.auth.verifyOtp({
        email: normalized,
        token,
        type: 'recovery',
      });
      if (
        error ||
        !data.session ||
        !isVerifiedOuUser(data.user) ||
        data.user?.email?.toLowerCase() !== normalized
      ) {
        await clear();
        throw new Error('The code is invalid or expired. Try again or request a new code.');
      }
      verifiedEmail = normalized;
    },
    async changePassword(password: string) {
      if (!verifiedEmail) throw new Error('Verify your recovery code first.');
      if (password.length < 12)
        throw new Error('Use at least 12 characters for your new app password.');
      const { data, error } = await client.auth.getUser();
      if (
        error ||
        !isVerifiedOuUser(data.user) ||
        data.user?.email?.toLowerCase() !== verifiedEmail
      ) {
        await clear();
        throw new Error('Your recovery session expired. Request a new code.');
      }
      const result = await client.auth.updateUser({ password });
      if (result.error)
        throw new Error(
          'Unable to update the password. Use a different password or request a new code.',
        );
      // Ask Supabase to revoke refresh sessions; existing access tokens expire normally.
      try {
        await client.auth.signOut({ scope: 'global' });
      } catch {
        // The password was saved; still clear the in-memory recovery session.
      } finally {
        await clear();
      }
    },
    dispose: clear,
  };
}
