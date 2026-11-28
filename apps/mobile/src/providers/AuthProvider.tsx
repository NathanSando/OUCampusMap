import { isVerifiedOuUser } from '@ou-campus-map/shared-types';
import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

interface AuthState {
  session: Session | null;
  /** False until the stored session has been read from SecureStore. */
  ready: boolean;
  /** Accounts need Supabase; in demo mode they're unavailable. */
  available: boolean;
  displayName: string | null;
}

const AuthContext = createContext<AuthState>({
  session: null,
  ready: false,
  available: false,
  displayName: null,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;
    let revision = 0;
    const validate = async (next: Session | null, current: number) => {
      let verified: Session | null = null;
      try {
        if (next) {
          const { data, error } = await client.auth.getUser(next.access_token);
          if (!error && isVerifiedOuUser(data.user)) verified = { ...next, user: data.user! };
        }
      } catch {
        // Fail closed when identity cannot be verified.
      }
      if (active && current === revision) {
        setSession(verified);
        setReady(true);
      }
    };
    // Do network validation outside the Supabase auth callback to avoid its session lock.
    const { data } = client.auth.onAuthStateChange((_event, next) => {
      const current = ++revision;
      if (!next) {
        setSession(null);
        setReady(true);
      } else {
        setReady(false);
        setTimeout(() => {
          void validate(next, current);
        }, 0);
      }
    });
    const initialRevision = revision;
    client.auth
      .getSession()
      .then(({ data, error }) => {
        if (initialRevision === revision)
          void validate(error ? null : data.session, initialRevision);
      })
      .catch(() => {
        if (active && initialRevision === revision) {
          setSession(null);
          setReady(true);
        }
      });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const displayName =
    (session?.user.user_metadata?.display_name as string | undefined) ??
    session?.user.email ??
    null;

  return (
    <AuthContext.Provider value={{ session, ready, available: !!supabase, displayName }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
