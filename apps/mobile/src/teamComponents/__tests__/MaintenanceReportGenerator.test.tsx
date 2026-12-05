/* eslint-disable @typescript-eslint/no-require-imports -- native component mocks need require() */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { CAMPUS_CENTER } from '@ou-campus-map/shared-types';
import { MaintenanceReportGenerator } from '../MaintenanceReportGenerator';
import { api } from '@/lib/api';

jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
jest.mock('@/lib/api', () => ({ api: { createReport: jest.fn() } }));
jest.mock('@/hooks/useCampusData', () => ({
  useBuildings: () => ({ data: [] }),
  queryKeys: { reports: ['reports', 'active'] },
}));
jest.mock('@/teamComponents/useLocationTracker', () => ({
  useLocationTracker: () => ({ location: null, permission: 'denied' }),
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@/teamComponents/MapDisplay', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    MapDisplay: React.forwardRef(function MockMap(props: object, _ref: unknown) {
      return React.createElement(View, props);
    }),
  };
});
jest.mock('react-native-maps', () => ({ Marker: require('react-native').View }));
const clients: QueryClient[] = [];
async function openForm() {
  const client = new QueryClient({
    defaultOptions: {
      mutations: { retry: false, gcTime: Infinity },
      queries: { retry: false, gcTime: Infinity },
    },
  });
  clients.push(client);
  await render(
    <QueryClientProvider client={client}>
      <MaintenanceReportGenerator />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  (api.createReport as jest.Mock).mockResolvedValue({ report: { category: 'other' } });
});
afterEach(() => {
  clients.splice(0).forEach((c) => c.clear());
  jest.restoreAllMocks();
});
it('opens the report form without a second login gate', async () => {
  await openForm();
  expect(screen.getByLabelText('Report title (required)')).toBeTruthy();
  expect(screen.queryByText('Reporting needs an account')).toBeNull();
});
it('posts a valid report without requiring GPS permission or a nearby building', async () => {
  await openForm();
  await fireEvent.press(screen.getByRole('radio', { name: 'Other' }));
  await fireEvent.changeText(screen.getByLabelText('Report title (required)'), 'A campus issue');
  await fireEvent.press(screen.getByRole('button', { name: 'Submit report' }));
  await waitFor(() =>
    expect(api.createReport).toHaveBeenCalledWith({
      category: 'other',
      title: 'A campus issue',
      description: undefined,
      lat: CAMPUS_CENTER.lat,
      lng: CAMPUS_CENTER.lng,
      buildingId: undefined,
    }),
  );
  await waitFor(() => expect(router.back).toHaveBeenCalled());
});
it('keeps the form open and explains a failed server submission', async () => {
  (api.createReport as jest.Mock).mockRejectedValue(
    new Error('The reporting server is unavailable.'),
  );
  await openForm();
  await fireEvent.press(screen.getByRole('radio', { name: 'Other' }));
  await fireEvent.changeText(screen.getByLabelText('Report title (required)'), 'A campus issue');
  await fireEvent.press(screen.getByRole('button', { name: 'Submit report' }));
  await waitFor(() =>
    expect(Alert.alert).toHaveBeenCalledWith(
      'Report not posted',
      'The reporting server is unavailable.',
    ),
  );
  expect(router.back).not.toHaveBeenCalled();
});
