import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/constants/theme';
import { useBuildings } from '@/hooks/useCampusData';
import { useSchedule } from '@/hooks/useSchedule';
import { useLocationTracker } from '@/teamComponents/useLocationTracker';
import { formatClockTime, formatDays } from '@/lib/schedule';
import { AppText } from './AppText';
import { Button } from './Button';
import { NextClassCard } from './NextClassCard';

/** Profile section: "next class" card plus the list of classes (design doc §9.2, T2.1). */
export function ScheduleSection() {
  const schedule = useSchedule();
  const buildings = useBuildings();
  const { location } = useLocationTracker();
  const buildingsById = useMemo(
    () => new Map((buildings.data ?? []).map((b) => [b.id, b])),
    [buildings.data],
  );

  return (
    <View style={{ gap: space.md }}>
      <NextClassCard entries={schedule.entries} buildingsById={buildingsById} location={location} />
      <View style={styles.card}>
        <View style={styles.header}>
          <AppText variant="titleMd" accessibilityRole="header" style={{ flex: 1 }}>
            My classes
          </AppText>
          <Button
            label="Add"
            icon="plus"
            variant="secondary"
            onPress={() => router.push('/schedule/edit')}
          />
        </View>
        {schedule.isError ? (
          <AppText color={colors.error}>Couldn’t load your schedule.</AppText>
        ) : schedule.entries.length === 0 ? (
          <AppText color={colors.textSecondary}>
            Add your classes to see today’s buildings on the map and how long it takes to walk to
            your next one.
          </AppText>
        ) : (
          schedule.entries.map((e) => {
            const b = e.building_id ? buildingsById.get(e.building_id) : undefined;
            const where = [b?.abbreviation ?? b?.name, e.room].filter(Boolean).join(' ');
            return (
              <Pressable
                key={e.id}
                style={styles.row}
                onPress={() => router.push({ pathname: '/schedule/edit', params: { id: e.id } })}
                accessibilityRole="button"
                accessibilityHint="Edit this class"
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="labelLg">
                    {e.course_code}
                    {e.course_title ? ` · ${e.course_title}` : ''}
                  </AppText>
                  <AppText variant="bodySm" color={colors.textSecondary}>
                    {formatDays(e.days_of_week)} {formatClockTime(e.start_time)}–
                    {formatClockTime(e.end_time)}
                    {where ? ` · ${where}` : ''}
                  </AppText>
                </View>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={20}
                  color={colors.textSecondary}
                />
              </Pressable>
            );
          })
        )}
        {!schedule.isSynced && schedule.entries.length > 0 && (
          <AppText variant="bodySm" color={colors.textSecondary}>
            Saved on this device only. Sign in to keep your schedule with your account.
          </AppText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
});
