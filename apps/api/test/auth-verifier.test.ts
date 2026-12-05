import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { supabaseAuthVerifier } from '../src/services/supabase';

describe('Supabase OU identity verification', () => {
  it.each([
    { user: null, allowed: false },
    { user: { id: 'student', email: 'student@ou.edu' }, allowed: false },
    {
      user: { id: 'student', email: 'student@example.com', email_confirmed_at: '2026-11-27' },
      allowed: false,
    },
    {
      user: { id: 'student', email: 'student@ou.edu', email_confirmed_at: '2026-11-27' },
      allowed: true,
    },
  ])('checks verified OU identity: $allowed', async ({ user, allowed }) => {
    const getUser = vi.fn().mockResolvedValue({ data: { user }, error: null });
    const client = { auth: { getUser } } as unknown as SupabaseClient;
    expect(await supabaseAuthVerifier(client).verifyToken('access-token')).toEqual(
      allowed ? { id: 'student' } : null,
    );
    expect(getUser).toHaveBeenCalledWith('access-token');
  });
  it('rejects invalid or expired tokens reported by Supabase', async () => {
    const client = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: new Error('expired') }),
      },
    } as unknown as SupabaseClient;
    expect(await supabaseAuthVerifier(client).verifyToken('expired-token')).toBeNull();
  });
});
