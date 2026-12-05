import type { AccessibilityFeature, Building } from '@ou-campus-map/shared-types';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { AccessibilityFilter } from '../AccessibilityFilter';

// Native map markers can't render in Jest, so stand in a pressable that exposes the same props.
jest.mock('@/components/map/PlaceMarker', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    PlaceMarker: ({
      title,
      lat,
      lng,
      selected,
      onPress,
    }: {
      title: string;
      lat: number;
      lng: number;
      selected?: boolean;
      onPress?: () => void;
    }) => (
      <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress}>
        <Text>{`${title}@${lat.toFixed(5)},${lng.toFixed(5)}${selected ? ' selected' : ''}`}</Text>
      </Pressable>
    ),
  };
});

const building = { id: 'b1', lat: 35.2, lng: -97.44 } as Building;
const buildingsById = new Map([[building.id, building]]);

const feature = (overrides: Partial<AccessibilityFeature>): AccessibilityFeature => ({
  id: 'f1',
  building_id: 'b1',
  feature_type: 'elevator',
  description: null,
  floor: null,
  lat: null,
  lng: null,
  verified_at: null,
  ...overrides,
});

const FEATURES = [
  feature({ id: 'ramp', feature_type: 'ramp', lat: 35.201, lng: -97.441 }),
  feature({ id: 'elevator', feature_type: 'elevator' }), // building-wide: sits on the building
  feature({ id: 'orphan', feature_type: 'automatic_door', building_id: 'missing' }),
];

describe('AccessibilityFilter', () => {
  it('shows an indicator for each feature it can place on the map', async () => {
    await render(
      <AccessibilityFilter
        features={FEATURES}
        buildingsById={buildingsById}
        visible
        selectedId={null}
        onSelect={() => {}}
      />,
    );
    expect(screen.getByText('Ramp@35.20100,-97.44100')).toBeTruthy();
    // Building-wide features are nudged off the building's centroid.
    expect(screen.getByText('Elevator@35.19991,-97.43991')).toBeTruthy();
    // No coordinates and no known building: nothing to draw.
    expect(screen.queryByLabelText('Automatic door')).toBeNull();
  });

  it('hides every indicator when the accessibility layer is off', async () => {
    await render(
      <AccessibilityFilter
        features={FEATURES}
        buildingsById={buildingsById}
        visible={false}
        selectedId={null}
        onSelect={() => {}}
      />,
    );
    expect(screen.queryByLabelText('Ramp')).toBeNull();
    expect(screen.queryByLabelText('Elevator')).toBeNull();
  });

  it('ignores features with unsupported feature types', async () => {
    const invalidFeature = feature({
      id: 'invalid',
      feature_type: 'not_a_feature' as AccessibilityFeature['feature_type'],
    });

    await render(
      <AccessibilityFilter
        features={[...FEATURES, invalidFeature]}
        buildingsById={buildingsById}
        visible
        selectedId={null}
        onSelect={() => {}}
      />,
    );

    expect(screen.queryByLabelText('not_a_feature')).toBeNull();
    expect(screen.getByLabelText('Ramp')).toBeTruthy();
  });

  it('marks the selected feature and reports presses', async () => {
    const onSelect = jest.fn();
    await render(
      <AccessibilityFilter
        features={FEATURES}
        buildingsById={buildingsById}
        visible
        selectedId="ramp"
        onSelect={onSelect}
      />,
    );
    expect(screen.getByText('Ramp@35.20100,-97.44100 selected')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Elevator'));
    expect(onSelect).toHaveBeenCalledWith(FEATURES[1]);
  });
});
