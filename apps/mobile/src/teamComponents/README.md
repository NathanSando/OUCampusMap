# Team components

Each Group B component from the component spreadsheet has one file here. Everything else in
`src/` is shared plumbing (UI building blocks, data hooks, API clients) that these components use.

| Component                  | Owner           | File                             | Used by (route)                                      | Connects to                                                                             |
| -------------------------- | --------------- | -------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------- |
| maintenanceReportGenerator | Will Aclin      | `MaintenanceReportGenerator.tsx` | `app/report/new.tsx`                                 | mapDisplay (pin drop), locationTracker, Node API `POST /api/reports` (`src/lib/api.ts`) |
| accessibilityFilter        | Andy Henson     | `AccessibilityFilter.tsx`        | `app/(tabs)/index.tsx`                               | mapDisplay, layer preferences (`src/hooks/useLayerPrefs.ts`), accessibility data        |
| mapDisplay                 | Nathan Sandoval | `MapDisplay.tsx`                 | `app/(tabs)/index.tsx`, `app/directions.tsx`, report | Map markers (`src/components/map/PlaceMarker.tsx`), map style                           |
| aiCampusAgent              | Tyler Stageberg | `AiCampusAgent.tsx`              | `app/(tabs)/assistant.tsx`                           | Chat UI; calls `api.chat` → Node API → AI service (`apps/ai-service`)                   |
| locationTracker            | Dorothy Yoon    | `useLocationTracker.ts`          | `app/(tabs)/index.tsx`, `app/directions.tsx`, report | Device GPS (`expo-location`); saving to the user's account is not built yet             |

Files in `app/` are Expo Router routes. `app/(tabs)/assistant.tsx` and `app/report/new.tsx` only
render their component from this folder, so do that work here. The map and directions screens
are full screens that use `MapDisplay`, `AccessibilityFilter` and `useLocationTracker`.

Import a component with the `@/` alias, for example:

```ts
import { MapDisplay } from '@/teamComponents/MapDisplay';
```

Unit tests for each component are in the repo's root `test/` folder (for example `test/test_mapDisplay.py`).
