import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { supabaseReportStore } from '../src/services/supabase';

describe('supabaseReportStore.insert', () => {
  it('rejects a successful insert response with no report data', async () => {
    const client = {
      from: () => ({
        insert: () => ({
          select: () => ({
            single: async () => ({ data: null, error: null }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    const store = supabaseReportStore(client);

    await expect(
      store.insert({
        userId: 'user-1',
        category: 'hazard',
        title: 'Broken glass',
        lat: 35.2058,
        lng: -97.4457,
        buildingId: null,
        expiresAt: new Date('2026-09-25T03:00:00.000Z'),
      }),
    ).rejects.toThrow('Report insert returned no data');
  });
});
