import type { Building, ScheduleEntryInput } from '@ou-campus-map/shared-types';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { LoadingState } from '@/components/StateView';
import { LAYER_META } from '@/constants/categories';
import { colors, fonts, radius, space } from '@/constants/theme';
import { useBuildings } from '@/hooks/useCampusData';
import { useSchedule } from '@/hooks/useSchedule';
import { formatClockTime, parseTimeInput, validateEntry, WEEKDAYS } from '@/lib/schedule';
import { searchBuildings } from '@/lib/search';

/** Add or edit one class (design doc §2, T2.1). `?id=` edits an existing entry. */
export default function EditClassScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const schedule = useSchedule();
  if (schedule.isLoading) return <LoadingState />;
  const existing = id ? schedule.entries.find((e) => e.id === id) : undefined;
  return <ClassForm key={existing?.id ?? 'new'} id={existing?.id} initial={existing} />;
}

function ClassForm({ id, initial }: { id?: string; initial?: ScheduleEntryInput }) {
  const { save, remove } = useSchedule();
  const buildings = useBuildings();

  const [courseCode, setCourseCode] = useState(initial?.course_code ?? '');
  const [courseTitle, setCourseTitle] = useState(initial?.course_title ?? '');
  const [buildingId, setBuildingId] = useState<string | null>(initial?.building_id ?? null);
  const [room, setRoom] = useState(initial?.room ?? '');
  const [days, setDays] = useState<number[]>(initial?.days_of_week ?? []);
  const [start, setStart] = useState(initial ? formatClockTime(initial.start_time) : '');
  const [end, setEnd] = useState(initial ? formatClockTime(initial.end_time) : '');
  const [buildingQuery, setBuildingQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const building = buildings.data?.find((b) => b.id === buildingId);
  const matches = useMemo(
    () => searchBuildings(buildings.data ?? [], buildingQuery, 5),
    [buildings.data, buildingQuery],
  );

  const toggleDay = (d: number) =>
    setDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort((a, b) => a - b),
    );

  const onSave = () => {
    const input: ScheduleEntryInput = {
      course_code: courseCode.trim().toUpperCase(),
      course_title: courseTitle.trim() || null,
      building_id: buildingId,
      room: room.trim() || null,
      days_of_week: days,
      start_time: parseTimeInput(start) ?? '',
      end_time: parseTimeInput(end) ?? '',
      term: initial?.term ?? null,
    };
    const problem = validateEntry(input);
    setError(problem);
    if (problem) return;
    save.mutate(
      { id, input },
      {
        onSuccess: () => router.back(),
        onError: (err) =>
          setError(err instanceof Error ? err.message : 'Couldn’t save the class. Try again.'),
      },
    );
  };

  const onDelete = () =>
    Alert.alert('Delete this class?', `${courseCode} will be removed from your schedule.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => remove.mutate(id!, { onSuccess: () => router.back() }),
      },
    ]);

  return (
    <SafeAreaView edges={['bottom']} style={styles.screen}>
      <Stack.Screen options={{ title: id ? 'Edit class' : 'Add class' }} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Field label="Course">
            <TextInput
              value={courseCode}
              onChangeText={setCourseCode}
              placeholder="CS 2413"
              placeholderTextColor={colors.textDisabled}
              autoCapitalize="characters"
              style={styles.input}
              accessibilityLabel="Course code"
              maxLength={20}
            />
            <TextInput
              value={courseTitle}
              onChangeText={setCourseTitle}
              placeholder="Title (optional), e.g. Data Structures"
              placeholderTextColor={colors.textDisabled}
              style={styles.input}
              accessibilityLabel="Course title"
              maxLength={80}
            />
          </Field>

          <Field label="Building">
            {building ? (
              <View style={styles.selected}>
                <AppText variant="labelLg" style={{ flex: 1 }}>
                  {building.name}
                  {building.abbreviation ? ` (${building.abbreviation})` : ''}
                </AppText>
                <Pressable
                  onPress={() => setBuildingId(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Change building"
                  style={styles.link}
                >
                  <AppText variant="labelLg" color={colors.crimsonBright}>
                    Change
                  </AppText>
                </Pressable>
              </View>
            ) : (
              <>
                <TextInput
                  value={buildingQuery}
                  onChangeText={setBuildingQuery}
                  placeholder="Search, e.g. Devon, SEC, Dale"
                  placeholderTextColor={colors.textDisabled}
                  style={styles.input}
                  accessibilityLabel="Search for the class building"
                />
                {matches.map((b: Building) => (
                  <Pressable
                    key={b.id}
                    onPress={() => {
                      setBuildingId(b.id);
                      setBuildingQuery('');
                    }}
                    style={styles.match}
                    accessibilityRole="button"
                  >
                    <AppText variant="labelLg" color={LAYER_META.buildings.color}>
                      {b.abbreviation ?? '•'}
                    </AppText>
                    <AppText>{b.name}</AppText>
                  </Pressable>
                ))}
              </>
            )}
            <TextInput
              value={room}
              onChangeText={setRoom}
              placeholder="Room (optional), e.g. 120"
              placeholderTextColor={colors.textDisabled}
              style={styles.input}
              accessibilityLabel="Room"
              maxLength={20}
            />
          </Field>

          <Field label="Days">
            <View style={styles.days}>
              {WEEKDAYS.map((d) => (
                <Chip
                  key={d.day}
                  label={d.short}
                  selected={days.includes(d.day)}
                  onPress={() => toggleDay(d.day)}
                  accessibilityHint={d.label}
                />
              ))}
            </View>
          </Field>

          <Field label="Time">
            <View style={styles.times}>
              <TextInput
                value={start}
                onChangeText={setStart}
                placeholder="9:30 AM"
                placeholderTextColor={colors.textDisabled}
                style={[styles.input, { flex: 1 }]}
                accessibilityLabel="Start time"
              />
              <AppText color={colors.textSecondary}>to</AppText>
              <TextInput
                value={end}
                onChangeText={setEnd}
                placeholder="10:20 AM"
                placeholderTextColor={colors.textDisabled}
                style={[styles.input, { flex: 1 }]}
                accessibilityLabel="End time"
              />
            </View>
          </Field>

          {error && (
            <AppText color={colors.error} accessibilityLiveRegion="polite">
              {error}
            </AppText>
          )}

          <Button
            label={id ? 'Save changes' : 'Add class'}
            onPress={onSave}
            loading={save.isPending}
          />
          {id && (
            <Button
              label="Delete class"
              variant="ghost"
              icon="trash-can-outline"
              onPress={onDelete}
              loading={remove.isPending}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="labelSm" color={colors.textSecondary} uppercase>
        {label}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, gap: space.xl },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    color: colors.textPrimary,
    fontFamily: fonts.regular,
    fontSize: 15,
    minHeight: 48,
  },
  selected: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingLeft: space.md,
  },
  link: { minHeight: 44, minWidth: 44, paddingHorizontal: space.md, justifyContent: 'center' },
  match: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 44,
    paddingHorizontal: space.md,
  },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  times: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
