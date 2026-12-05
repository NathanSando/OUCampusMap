/* eslint-disable @typescript-eslint/no-require-imports -- jest.mock factories must use require() */
/**
 * Smoke tests: every screen renders without crashing (design doc §12). They run in demo mode
 * (no Supabase env vars), so data comes from the bundled seed and nothing touches the network.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';
import type { ComponentType } from 'react';

import AssistantScreen from '../../app/(tabs)/assistant';
import MapScreen from '../../app/(tabs)/index';
import ProfileScreen from '../../app/(tabs)/profile';
import ReportsScreen from '../../app/(tabs)/reports';
import SignInScreen from '../../app/auth/sign-in';
import SignUpScreen from '../../app/auth/sign-up';
import BuildingDetailScreen from '../../app/building/[id]';
import DirectionsScreen from '../../app/directions';
import NewReportScreen from '../../app/report/new';
import EditClassScreen from '../../app/schedule/edit';
import seed from '../data/seed.generated.json';

const bizzell = seed.buildings.find((b) => b.name === 'Bizzell Memorial Library')!;
let mockParams: Record<string, string> = {};

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(async () => ({ status: 'denied', canAskAgain: false })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  getCurrentPositionAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
}));
jest.mock('expo-router', () => {
  const { View } = require('react-native');
  return {
    router: { push: jest.fn(), back: jest.fn(), navigate: jest.fn(), replace: jest.fn() },
    useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
    useLocalSearchParams: () => mockParams,
    Stack: { Screen: () => null },
    Redirect: () => null,
    Link: View,
  };
});
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MapView = React.forwardRef(function MockMapView(props: object, ref: unknown) {
    React.useImperativeHandle(ref, () => ({
      animateToRegion: jest.fn(),
      fitToCoordinates: jest.fn(),
    }));
    return React.createElement(View, props);
  });
  return {
    __esModule: true,
    default: MapView,
    Marker: View,
    Polyline: View,
    PROVIDER_GOOGLE: 'google',
  };
});

const clients: QueryClient[] = [];

function renderScreen(Screen: ComponentType) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <Screen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockParams = {};
});

afterEach(() => {
  clients.splice(0).forEach((c) => c.clear());
});

describe('screens render', () => {
  it('Map', async () => {
    await renderScreen(MapScreen);
    expect(await screen.findByLabelText('Search buildings')).toBeTruthy();
  });

  it('Reports feed', async () => {
    await renderScreen(ReportsScreen);
    expect(await screen.findByText(/Demo mode/)).toBeTruthy();
  });

  it('Assistant', async () => {
    await renderScreen(AssistantScreen);
    expect(await screen.findByText('Ask anything about campus')).toBeTruthy();
    expect(screen.getByLabelText('Message the campus assistant')).toBeTruthy();
  });

  it('Profile (signed out) with schedule', async () => {
    await renderScreen(ProfileScreen);
    expect(await screen.findByText('Sign in to post reports')).toBeTruthy();
    expect(await screen.findByText('My classes')).toBeTruthy();
  });

  it('Building detail shows accessibility and study spaces', async () => {
    mockParams = { id: bizzell.id };
    await renderScreen(BuildingDetailScreen);
    expect(await screen.findByText('Bizzell Memorial Library')).toBeTruthy();
    expect(screen.getByText('Accessibility')).toBeTruthy();
    expect(screen.getByText('Study spaces')).toBeTruthy();
  });

  it('Building detail for an unknown id', async () => {
    mockParams = { id: 'nope' };
    await renderScreen(BuildingDetailScreen);
    expect(await screen.findByText('Building not found')).toBeTruthy();
  });

  it('Directions', async () => {
    mockParams = { toLat: String(bizzell.lat), toLng: String(bizzell.lng), toName: bizzell.name };
    await renderScreen(DirectionsScreen);
    expect(await screen.findByText(new RegExp(bizzell.name))).toBeTruthy();
  });

  it('New report form (authentication enforced by the root route)', async () => {
    await renderScreen(NewReportScreen);
    expect(await screen.findByLabelText('Report title (required)')).toBeTruthy();
    expect(screen.queryByText('Reporting needs an account')).toBeNull();
  });

  it('Add class', async () => {
    await renderScreen(EditClassScreen);
    expect(await screen.findByLabelText('Course code')).toBeTruthy();
  });

  it.each([
    ['Sign in', SignInScreen],
    ['Sign up', SignUpScreen],
  ])('%s', async (_name, Screen) => {
    const { toJSON } = await renderScreen(Screen);
    expect(toJSON()).toBeTruthy();
  });
});
