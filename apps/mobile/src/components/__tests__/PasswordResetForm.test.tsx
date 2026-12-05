import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Authentication } from '@/teamComponents/Authentication';
import { createPasswordRecovery } from '@/lib/passwordRecovery';
jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));
jest.mock('@/lib/passwordRecovery', () => ({ createPasswordRecovery: jest.fn() }));
const recovery = {
  sendCode: jest.fn(),
  verifyCode: jest.fn(),
  changePassword: jest.fn(),
  dispose: jest.fn(),
};
beforeEach(() => {
  jest.clearAllMocks();
  (createPasswordRecovery as jest.Mock).mockReturnValue(recovery);
  for (const method of Object.values(recovery)) method.mockResolvedValue(undefined);
});
async function requestCode() {
  await fireEvent.changeText(screen.getByLabelText('OU email address'), 'student@ou.edu');
  await fireEvent.press(screen.getByRole('button', { name: 'Send recovery code' }));
  await screen.findByLabelText('Recovery code');
}
async function verifyCode() {
  await requestCode();
  await fireEvent.changeText(screen.getByLabelText('Recovery code'), '123456');
  await fireEvent.press(screen.getByRole('button', { name: 'Verify code' }));
  await screen.findByLabelText('New app password');
}
it('does not reveal account existence or show the password form before verification', async () => {
  await render(<Authentication mode="reset-password" />);
  await requestCode();
  expect(screen.getByText(/If an account exists/)).toBeTruthy();
  expect(screen.queryByLabelText('New app password')).toBeNull();
});
it('keeps invalid codes on the code screen', async () => {
  recovery.verifyCode.mockRejectedValue(new Error('The code is invalid or expired.'));
  await render(<Authentication mode="reset-password" />);
  await requestCode();
  await fireEvent.changeText(screen.getByLabelText('Recovery code'), '000000');
  await fireEvent.press(screen.getByRole('button', { name: 'Verify code' }));
  expect(await screen.findByText('The code is invalid or expired.')).toBeTruthy();
  expect(screen.queryByLabelText('New app password')).toBeNull();
  expect(recovery.changePassword).not.toHaveBeenCalled();
});
it('rejects mismatched passwords without updating the account', async () => {
  await render(<Authentication mode="reset-password" />);
  await verifyCode();
  await fireEvent.changeText(screen.getByLabelText('New app password'), 'a-new-app-password');
  await fireEvent.changeText(
    screen.getByLabelText('Confirm new app password'),
    'different-password',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Save new password' }));
  expect(await screen.findByText('The passwords do not match.')).toBeTruthy();
  expect(recovery.changePassword).not.toHaveBeenCalled();
});
it('completes recovery and asks the user to sign in again', async () => {
  await render(<Authentication mode="reset-password" />);
  await verifyCode();
  await fireEvent.changeText(screen.getByLabelText('New app password'), 'a-new-app-password');
  await fireEvent.changeText(
    screen.getByLabelText('Confirm new app password'),
    'a-new-app-password',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Save new password' }));
  expect(
    await screen.findByText('Your app password was updated. Sign in with your new password.'),
  ).toBeTruthy();
  expect(recovery.changePassword).toHaveBeenCalledWith('a-new-app-password');
});
it('handles unavailable Supabase without allowing recovery', async () => {
  (createPasswordRecovery as jest.Mock).mockReturnValue(null);
  await render(<Authentication mode="reset-password" />);
  expect(screen.getByText(/Password recovery is unavailable/)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Send recovery code' }));
  expect(recovery.sendCode).not.toHaveBeenCalled();
});
it('cleans up recovery when leaving the screen', async () => {
  const view = await render(<Authentication mode="reset-password" />);
  await view.unmount();
  await waitFor(() => expect(recovery.dispose).toHaveBeenCalled());
});
