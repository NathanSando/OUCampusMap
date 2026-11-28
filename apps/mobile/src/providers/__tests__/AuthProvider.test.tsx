import { act, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { AuthProvider, useAuth } from '../AuthProvider';
import { supabase } from '@/lib/supabase';

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      getUser: jest.fn(),
      onAuthStateChange: jest.fn(),
    },
  },
}));
const auth = supabase!.auth;
const user = { id: 'student', email: 'student@ou.edu', email_confirmed_at: '2026-11-27' };
let notify: (event: string, session: unknown) => void;
function Status() {
  const { session, ready } = useAuth();
  return <Text>{!ready ? 'checking' : session ? 'signed-in' : 'signed-out'}</Text>;
}
beforeEach(() => {
  jest.clearAllMocks();
  (auth.onAuthStateChange as jest.Mock).mockImplementation((callback) => {
    notify = callback;
    return { data: { subscription: { unsubscribe: jest.fn() } } };
  });
});
it('verifies a stored session with the server before admitting the user', async () => {
  (auth.getSession as jest.Mock).mockResolvedValue({
    data: { session: { access_token: 'token', user } },
  });
  (auth.getUser as jest.Mock).mockResolvedValue({ data: { user }, error: null });
  await render(
    <AuthProvider>
      <Status />
    </AuthProvider>,
  );
  expect(await screen.findByText('signed-in')).toBeTruthy();
  expect(auth.getUser).toHaveBeenCalledWith('token');
  await act(async () => notify('SIGNED_OUT', null));
  expect(screen.getByText('signed-out')).toBeTruthy();
});
it('does not trust verified claims stored on the device when the server rejects the user', async () => {
  (auth.getSession as jest.Mock).mockResolvedValue({
    data: { session: { access_token: 'expired', user } },
  });
  (auth.getUser as jest.Mock).mockResolvedValue({
    data: { user: null },
    error: new Error('expired'),
  });
  await render(
    <AuthProvider>
      <Status />
    </AuthProvider>,
  );
  expect(await screen.findByText('signed-out')).toBeTruthy();
});
it('fails closed on session retrieval errors', async () => {
  (auth.getSession as jest.Mock).mockRejectedValue(new Error('storage'));
  await render(
    <AuthProvider>
      <Status />
    </AuthProvider>,
  );
  await waitFor(() => expect(screen.getByText('signed-out')).toBeTruthy());
});
