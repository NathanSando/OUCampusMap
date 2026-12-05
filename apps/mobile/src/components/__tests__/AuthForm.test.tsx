import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Authentication } from '@/teamComponents/Authentication';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';

jest.mock('expo-router', () => ({ router: { replace: jest.fn(), push: jest.fn() } }));
jest.mock('../AppHeader', () => ({ Logo: () => null }));
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signUp: jest.fn(),
      signInWithPassword: jest.fn(),
      signOut: jest.fn(),
    },
  },
}));
const auth = supabase!.auth;
beforeEach(() => jest.clearAllMocks());

async function enter(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('OU email address'), email);
  await fireEvent.changeText(screen.getByLabelText('App password'), password);
}

describe('OU prototype sign-in', () => {
  it('labels the prototype and has no guest bypass', async () => {
    await render(<Authentication mode="sign-in" />);
    expect(screen.getByText(/Not official OU sign-in/)).toBeTruthy();
    expect(screen.queryByText('Continue browsing as a guest')).toBeNull();
  });
  it('connects the sign-in component to the recovery route', async () => {
    await render(<Authentication mode="sign-in" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Forgot app password?' }));
    expect(router.push).toHaveBeenCalledWith('/auth/reset-password');
  });
  it('signs in a confirmed OU account and clears the app password', async () => {
    (auth.signInWithPassword as jest.Mock).mockResolvedValue({
      data: {
        session: { access_token: 'test-session' },
        user: { email: 'student@ou.edu', email_confirmed_at: '2026-12-05' },
      },
      error: null,
    });
    await render(<Authentication mode="sign-in" />);
    await enter(' Student@OU.EDU ', 'unique-app-password');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(screen.getByLabelText('App password').props.value).toBe(''));
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'student@ou.edu',
      password: 'unique-app-password',
    });
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('rejects another domain without sending credentials', async () => {
    await render(<Authentication mode="sign-in" />);
    await enter('student@ou.edu.evil.com', 'unique-app-password');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Use your @ou.edu email address.')).toBeTruthy();
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });
  it('requires a longer password for new accounts', async () => {
    await render(<Authentication mode="sign-up" />);
    await enter('student@ou.edu', 'short');
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
    expect(auth.signUp).not.toHaveBeenCalled();
    expect(screen.getByText(/at least 12 characters/)).toBeTruthy();
  });
  it('requests email confirmation without granting access', async () => {
    (auth.signUp as jest.Mock).mockResolvedValue({ data: { session: null }, error: null });
    await render(<Authentication mode="sign-up" />);
    await enter(' Student@OU.EDU ', 'unique-app-password');
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(screen.getByText(/Check your OU email/)).toBeTruthy());
    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'student@ou.edu',
      password: 'unique-app-password',
      options: { data: { display_name: null } },
    });
  });
  it('rejects an unverified session even if the server returns one', async () => {
    (auth.signInWithPassword as jest.Mock).mockResolvedValue({
      data: { session: {}, user: { email: 'student@ou.edu' } },
      error: null,
    });
    await render(<Authentication mode="sign-in" />);
    await enter('student@ou.edu', 'unique-app-password');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' }));
    expect(await screen.findByText(/A verified @ou.edu account is required/)).toBeTruthy();
  });
  it('recovers from network failure with a readable error', async () => {
    (auth.signInWithPassword as jest.Mock).mockRejectedValue(new Error('network'));
    await render(<Authentication mode="sign-in" />);
    await enter('student@ou.edu', 'unique-app-password');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(
      await screen.findByText('Unable to connect. Check your connection and try again.'),
    ).toBeTruthy();
  });
});
