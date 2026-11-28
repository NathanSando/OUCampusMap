import { createClient } from '@supabase/supabase-js';
import { createPasswordRecovery } from '../passwordRecovery';
jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));
jest.mock('@/constants/config', () => ({
  isDemoMode: false,
  config: { supabaseUrl: 'https://example.supabase.co', supabaseAnonKey: 'public-test-key' },
}));
const user = { email: 'student@ou.edu', email_confirmed_at: '2026-11-28' };
const auth = {
  resetPasswordForEmail: jest.fn(),
  verifyOtp: jest.fn(),
  getUser: jest.fn(),
  updateUser: jest.fn(),
  signOut: jest.fn(),
};
beforeEach(() => {
  jest.clearAllMocks();
  (createClient as jest.Mock).mockReturnValue({ auth });
  auth.signOut.mockResolvedValue({ error: null });
  auth.resetPasswordForEmail.mockResolvedValue({ error: null });
  auth.verifyOtp.mockResolvedValue({
    data: { user, session: { access_token: 'test-recovery-token' } },
    error: null,
  });
  auth.getUser.mockResolvedValue({ data: { user }, error: null });
  auth.updateUser.mockResolvedValue({ data: { user }, error: null });
});
it('isolates recovery from the persistent signed-in app session', () => {
  createPasswordRecovery();
  expect(createClient).toHaveBeenCalledWith('https://example.supabase.co', 'public-test-key', {
    auth: {
      storageKey: 'ou-map-password-recovery',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
});
it('rejects outside addresses without requesting email', async () => {
  await expect(createPasswordRecovery()!.sendCode('person@ou.edu.evil.com')).rejects.toThrow(
    'Use your @ou.edu',
  );
  expect(auth.resetPasswordForEmail).not.toHaveBeenCalled();
});
it('normalizes the email and requests a recovery email', async () => {
  await createPasswordRecovery()!.sendCode(' Student@OU.EDU ');
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('student@ou.edu');
});
it('cannot update a password without verification', async () => {
  await expect(createPasswordRecovery()!.changePassword('new-app-password')).rejects.toThrow(
    'Verify your recovery code first',
  );
  expect(auth.updateUser).not.toHaveBeenCalled();
});
it('rejects invalid or expired codes and keeps the password locked', async () => {
  auth.verifyOtp.mockResolvedValue({
    data: { user: null, session: null },
    error: new Error('invalid'),
  });
  const recovery = createPasswordRecovery()!;
  await expect(recovery.verifyCode('student@ou.edu', '123456')).rejects.toThrow(
    'invalid or expired',
  );
  await expect(recovery.changePassword('new-app-password')).rejects.toThrow('Verify');
  expect(auth.updateUser).not.toHaveBeenCalled();
});
it('rejects a malformed code before contacting Supabase', async () => {
  await expect(createPasswordRecovery()!.verifyCode('student@ou.edu', '12')).rejects.toThrow(
    'six-digit',
  );
  expect(auth.verifyOtp).not.toHaveBeenCalled();
});
it('rejects a recovery session for a different account', async () => {
  auth.verifyOtp.mockResolvedValue({
    data: { user: { ...user, email: 'other@ou.edu' }, session: {} },
    error: null,
  });
  await expect(createPasswordRecovery()!.verifyCode('student@ou.edu', '123456')).rejects.toThrow(
    'invalid or expired',
  );
});
it('verifies the code, enforces password length, updates, and clears recovery', async () => {
  const recovery = createPasswordRecovery()!;
  await recovery.verifyCode('student@ou.edu', '123456');
  expect(auth.verifyOtp).toHaveBeenCalledWith({
    email: 'student@ou.edu',
    token: '123456',
    type: 'recovery',
  });
  await expect(recovery.changePassword('short')).rejects.toThrow('at least 12');
  expect(auth.updateUser).not.toHaveBeenCalled();
  await recovery.changePassword('new-app-password');
  expect(auth.updateUser).toHaveBeenCalledWith({ password: 'new-app-password' });
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'global' });
  await expect(recovery.changePassword('another-password')).rejects.toThrow('Verify');
});
it('blocks an expired recovery session even after code verification', async () => {
  const recovery = createPasswordRecovery()!;
  await recovery.verifyCode('student@ou.edu', '123456');
  auth.getUser.mockResolvedValue({ data: { user: null }, error: new Error('expired') });
  await expect(recovery.changePassword('new-app-password')).rejects.toThrow('expired');
  expect(auth.updateUser).not.toHaveBeenCalled();
});
it('clears verification when the user cancels', async () => {
  const recovery = createPasswordRecovery()!;
  await recovery.verifyCode('student@ou.edu', '123456');
  await recovery.dispose();
  await expect(recovery.changePassword('new-app-password')).rejects.toThrow('Verify');
});
