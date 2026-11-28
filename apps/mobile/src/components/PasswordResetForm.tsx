import { isOuEmail } from '@ou-campus-map/shared-types';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { colors, fonts, radius, space } from '@/constants/theme';
import { createPasswordRecovery } from '@/lib/passwordRecovery';
import { AppText } from './AppText';
import { Button } from './Button';

type Step = 'email' | 'code' | 'password' | 'done';
export function PasswordResetForm() {
  const [recovery] = useState(createPasswordRecovery);
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  useEffect(
    () => () => {
      void recovery?.dispose();
    },
    [recovery],
  );

  const run = async (action: () => Promise<void>) => {
    if (inFlight.current || !recovery) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to connect. Try again.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const send = () =>
    run(async () => {
      if (!isOuEmail(email)) throw new Error('Use your @ou.edu email address.');
      await recovery!.sendCode(email);
      setEmail(email.trim().toLowerCase());
      setCode('');
      setPassword('');
      setConfirm('');
      setStep('code');
    });
  const verify = () =>
    run(async () => {
      await recovery!.verifyCode(email, code.trim());
      setCode('');
      setStep('password');
    });
  const save = () =>
    run(async () => {
      if (password.length < 12)
        throw new Error('Use at least 12 characters for your new app password.');
      if (password !== confirm) throw new Error('The passwords do not match.');
      await recovery!.changePassword(password);
      setPassword('');
      setConfirm('');
      setStep('done');
    });

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppText variant="headlineLg">Reset app password</AppText>
        <AppText color={colors.textSecondary}>
          This changes only your OU Campus Map app password, not your university password.
        </AppText>
        <View style={styles.card}>
          {!recovery && (
            <AppText accessibilityRole="alert">
              Password recovery is unavailable until Supabase is connected.
            </AppText>
          )}
          {step === 'email' && (
            <>
              <AppText>Enter your OU email to request a recovery code.</AppText>
              <TextInput
                accessibilityLabel="OU email address"
                placeholder="name@ou.edu"
                placeholderTextColor={colors.textDisabled}
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                editable={!busy}
              />
              <Button
                label="Send recovery code"
                onPress={send}
                loading={busy}
                disabled={!recovery}
              />
            </>
          )}
          {step === 'code' && (
            <>
              <AppText accessibilityLiveRegion="polite">
                If an account exists for that address, a recovery code has been sent. Enter the
                six-digit code from the latest email.
              </AppText>
              <TextInput
                accessibilityLabel="Recovery code"
                placeholder="Six-digit code"
                placeholderTextColor={colors.textDisabled}
                style={styles.input}
                value={code}
                onChangeText={setCode}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                maxLength={6}
                editable={!busy}
              />
              <Button label="Verify code" onPress={verify} loading={busy} />
              <Button label="Send a new code" onPress={send} variant="secondary" disabled={busy} />
              <Button
                label="Use a different email"
                onPress={() => {
                  setStep('email');
                  setCode('');
                  setError(null);
                }}
                variant="ghost"
                disabled={busy}
              />
            </>
          )}
          {step === 'password' && (
            <>
              <AppText>
                Your code was verified. Choose a separate app password with at least 12 characters.
              </AppText>
              <TextInput
                accessibilityLabel="New app password"
                placeholder="New app password"
                placeholderTextColor={colors.textDisabled}
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
                editable={!busy}
              />
              <TextInput
                accessibilityLabel="Confirm new app password"
                placeholder="Confirm new app password"
                placeholderTextColor={colors.textDisabled}
                style={styles.input}
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry
                autoComplete="new-password"
                textContentType="newPassword"
                editable={!busy}
              />
              <Button label="Save new password" onPress={save} loading={busy} />
              <Button
                label="Start over with a new code"
                variant="ghost"
                disabled={busy}
                onPress={() => {
                  void recovery?.dispose();
                  setPassword('');
                  setConfirm('');
                  setStep('email');
                  setError(null);
                }}
              />
            </>
          )}
          {step === 'done' && (
            <AppText accessibilityLiveRegion="polite">
              Your app password was updated. Sign in with your new password.
            </AppText>
          )}
          {error && (
            <AppText color={colors.error} accessibilityRole="alert">
              {error}
            </AppText>
          )}
          <Button
            label="Back to sign in"
            variant="secondary"
            disabled={busy}
            onPress={() => router.replace('/auth/sign-in')}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, paddingTop: space.xxl, gap: space.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: space.xl,
    gap: space.lg,
  },
  input: {
    backgroundColor: colors.background,
    color: colors.textPrimary,
    fontFamily: fonts.regular,
    fontSize: 15,
    borderRadius: radius.lg,
    padding: space.md,
    minHeight: 52,
  },
});
