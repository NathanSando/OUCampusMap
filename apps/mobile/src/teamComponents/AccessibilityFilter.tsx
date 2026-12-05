import type { AccessibilityFeature, Building } from '@ou-campus-map/shared-types';

import { ACCESSIBILITY_FEATURE_META, LAYER_META } from '@/constants/categories';

import { PlaceMarker } from '@/components/map/PlaceMarker';

// Building-wide features sit on their building's centroid. Nudge them visually (data stays
// exact) so they don't hide under the building dot.
const NUDGE = [-0.00009, 0.00009] as const;

interface Props {
  features: AccessibilityFeature[] | undefined;
  buildingsById: Map<string, Building>;
  /** The user's accessibility layer preference; when false no indicators are drawn. */
  visible: boolean;
  selectedId: string | null;
  onSelect: (feature: AccessibilityFeature) => void;
}

/** accessibilityFilter: shows or hides the accessibility indicators on the map display. */
export function AccessibilityFilter({
  features,
  buildingsById,
  visible,
  selectedId,
  onSelect,
}: Props) {
  if (!visible || !features) return null;
  return (
    <>
      {features.map((a) => {
        const at = a.lat != null && a.lng != null ? a : buildingsById.get(a.building_id);
        if (!at || at.lat == null || at.lng == null) return null;
        const nudge = a.lat == null ? NUDGE : [0, 0];
        return (
          <PlaceMarker
            key={a.id}
            id={a.id}
            lat={at.lat + nudge[0]!}
            lng={at.lng + nudge[1]!}
            color={LAYER_META.accessibility.color}
            icon={ACCESSIBILITY_FEATURE_META[a.feature_type].icon}
            title={ACCESSIBILITY_FEATURE_META[a.feature_type].label}
            selected={selectedId === a.id}
            onPress={() => onSelect(a)}
          />
        );
      })}
    </>
  );
}
