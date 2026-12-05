import type { ScheduleEntryInput } from '@ou-campus-map/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { localScheduleStore, remoteScheduleStore } from '@/lib/schedule';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';

/** The user's class schedule: in Supabase when signed in, on the device otherwise. */
export function useSchedule() {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const queryClient = useQueryClient();

  const store = useMemo(
    () => (supabase && userId ? remoteScheduleStore(supabase, userId) : localScheduleStore),
    [userId],
  );
  const queryKey = useMemo(() => ['schedule', userId ?? 'device'] as const, [userId]);

  const query = useQuery({ queryKey, queryFn: () => store.list() });
  const invalidate = () => queryClient.invalidateQueries({ queryKey });

  const save = useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ScheduleEntryInput }) =>
      id ? store.update(id, input) : store.add(input),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: (id: string) => store.remove(id),
    onSuccess: invalidate,
  });

  return { ...query, entries: query.data ?? [], save, remove, isSynced: !!userId };
}
