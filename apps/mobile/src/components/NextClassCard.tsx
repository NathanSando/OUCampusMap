import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { Building, LatLng, ScheduleEntry } from '@ou-campus-map/shared-types';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius, space } from '@/constants/theme';
import { distanceMeters, estimateWalkSeconds, formatDistance, formatDuration } from '@/lib/geo';
import { describeStart, nextClass } from '@/lib/schedule';
import { AppText } from './AppText';
import { Button } from './Button';

interface Props {
  entries: ScheduleEntry[];
  buildingsById: Map<string, Building>;
  location: LatLng | null;
}

/** "Next class" card with walking time from the user's location (design doc §2, T2.1). */
export function NextClassCard({ entries, buildingsById, location }: Props) {
  // Re-render every minute so "starts in N min" stays current.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  const upcoming = nextClass(entries, now);
  if (!upcoming) return null;

  const { entry } = upcoming;
  const building = entry.building_id ? buildingsById.get(entry.building_id) : undefined;
  const meters = building && location ? distanceMeters(location, building) : null;
  const where = [building?.abbreviation ?? building?.name, entry.room].filter(Boolean).join(' ');

  return (
    <View style={styles.card} accessible accessibilityLabel="Next class">
      <View style={styles.row}>
        <MaterialCommunityIcons name="school-outline" size={20} color={colors.crimsonBright} />
        <AppText variant="labelSm" color={colors.textSecondary} uppercase>
          {upcoming.inProgress ? 'Class now' : 'Next class'}
        </AppText>
      </View>
      <AppText variant="headlineSm">
        {entry.course_code}
        {entry.course_title ? ` · ${entry.course_title}` : ''}
      </AppText>
      <AppText color={colors.textSecondary}>
        {describeStart(upcoming, now)}
        {where ? ` · ${where}` : ''}
      </AppText>
      {meters != null && (
        <AppText color={colors.textSecondary}>
          About {formatDuration(estimateWalkSeconds(meters))} walk ({formatDistance(meters)})
        </AppText>
      )}
      {building && (
        <Button
          label="Directions"
          icon="walk"
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/directions',
              params: {
                toLat: String(building.lat),
                toLng: String(building.lng),
                toName: building.name,
              },
            })
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.crimson,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
