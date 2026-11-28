import { isOuEmail, isVerifiedOuUser } from '@ou-campus-map/shared-types';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import type { IconName } from '@/constants/categories';
import { APP_NAME } from '@/constants/config';
import { colors, fonts, radius, space } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { Logo } from './AppHeader';
import { AppText } from './AppText';
import { Button } from './Button';

type Mode = 'sign-in' | 'sign-up';

/** Verified OU-email prototype accounts backed by Supabase Auth. */
export function AuthForm({ mode }: { mode: Mode }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    setError(null);
    setNotice(null);
    if (!supabase)
      return setError('Sign-in is unavailable until the app is connected to Supabase.');
    const normalizedEmail = email.trim().toLowerCase();
    if (!isOuEmail(normalizedEmail)) return setError('Use your @ou.edu email address.');
    if (!password || (mode === 'sign-up' && password.length < 12)) {
      return setError(
        mode === 'sign-up'
          ? 'Create an app password with at least 12 characters.'
          : 'Enter your app password.',
      );
    }
    setBusy(true);
    try {
      const { error: authError, data } =
        mode === 'sign-in'
          ? await supabase.auth.signInWithPassword({ email: normalizedEmail, password })
          : await supabase.auth.signUp({
              email: normalizedEmail,
              password,
              options: { data: { display_name: displayName.trim() || null } },
            });
      if (authError) {
        return setError(
          mode === 'sign-in'
            ? 'Unable to sign in. Check your app password and confirm your OU email first.'
            : 'Unable to create an account. Check your details or try again later.',
        );
      }
      setPassword('');
      if (!data.session) {
        setNotice('Check your OU email for the confirmation link, then return here to sign in.');
        return;
      }
      if (!isVerifiedOuUser(data.user)) {
        await supabase.auth.signOut({ scope: 'local' });
        return setError(
          'A verified @ou.edu account is required. Ask the project owner to enable email confirmation.',
        );
      }
      // The root route guard opens the map after the provider verifies this session.
    } catch {
      setError('Unable to connect. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <Logo size={64} />
          <AppText variant="headlineLg" style={styles.center}>
            OU Campus Map sign-in
          </AppText>
          <AppText variant="headlineMd" color="#FFB3B1" style={styles.center}>
            {APP_NAME}
          </AppText>
          <AppText color={colors.textSecondary} style={styles.center}>
            Prototype app account. Not official OU sign-in. Create a separate password; do not use
            your OU password.
          </AppText>
        </View>

        <View style={styles.card}>
          {!supabase && (
            <AppText accessibilityRole="alert">
              Sign-in is unavailable. Connect the app to Supabase to continue.
            </AppText>
          )}
          {mode === 'sign-up' && (
            <Field label="Display name (optional)" icon="account-outline">
              <TextInput
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Boomer"
                placeholderTextColor={colors.textDisabled}
                style={styles.input}
                autoComplete="nickname"
                maxLength={40}
              />
            </Field>
          )}
          <Field label="OU email address" icon="email-outline">
            <TextInput
              accessibilityLabel="OU email address"
              value={email}
              onChangeText={setEmail}
              placeholder="name@ou.edu"
              placeholderTextColor={colors.textDisabled}
              style={styles.input}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
            />
          </Field>
          <Field label="App password" icon="lock-outline">
            <TextInput
              accessibilityLabel="App password"
              value={password}
              onChangeText={setPassword}
              placeholder={mode === 'sign-up' ? 'At least 12 characters' : 'Enter app password'}
              placeholderTextColor={colors.textDisabled}
              style={styles.input}
              secureTextEntry={!showPassword}
              autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
              textContentType={mode === 'sign-up' ? 'newPassword' : 'password'}
              onSubmitEditing={submit}
            />
            <Pressable
              onPress={() => setShowPassword((s) => !s)}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              style={styles.eye}
            >
              <MaterialCommunityIcons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={22}
                color={colors.textSecondary}
              />
            </Pressable>
          </Field>

          {notice && <AppText accessibilityLiveRegion="polite">{notice}</AppText>}
          {error && (
            <AppText color={colors.error} accessibilityRole="alert">
              {error}
            </AppText>
          )}

          <Button
            label={mode === 'sign-in' ? 'Sign in' : 'Create account'}
            icon="arrow-right"
            loading={busy}
            disabled={!supabase}
            onPress={submit}
          />

          {mode === 'sign-in' && (
            <Button
              label="Forgot app password?"
              variant="ghost"
              disabled={busy || !supabase}
              onPress={() => router.push('/auth/reset-password')}
            />
          )}
          <Pressable
            style={styles.switch}
            accessibilityRole="link"
            onPress={() =>
              router.replace({
                pathname: mode === 'sign-in' ? '/auth/sign-up' : '/auth/sign-in',
              })
            }
          >
            <AppText variant="labelLg" color={colors.cream}>
              {mode === 'sign-in'
                ? 'New here? Create an account'
                : 'Already have an account? Sign in'}
            </AppText>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, icon, children }: { label: string; icon: IconName; children: ReactNode }) {
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="labelLg" color={colors.textSecondary}>
        {label}
      </AppText>
      <View style={styles.field}>
        <MaterialCommunityIcons name={icon} size={20} color={colors.textSecondary} />
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, gap: space.xxl, paddingTop: space.xxl },
  brand: { alignItems: 'center', gap: space.xs },
  center: { textAlign: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: space.xl,
    gap: space.lg,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.background,
    borderRadius: radius.lg,
    paddingHorizontal: space.md,
    minHeight: 52,
  },
  input: {
    flex: 1,
    color: colors.textPrimary,
    fontFamily: fonts.regular,
    fontSize: 15,
    paddingVertical: space.sm,
  },
  eye: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  switch: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
