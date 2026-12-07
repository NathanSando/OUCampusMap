# Team components

Each Group B component from the component spreadsheet has one file here. Everything else in
`src/` is shared plumbing (UI building blocks, data hooks, API clients) that these components use.

| Component                  | Owner            | File                             | Used by (route)                                                               | Connects to                                                                                                |
| -------------------------- | ---------------- | -------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| maintenanceReportGenerator | Will Aclin       | `MaintenanceReportGenerator.tsx` | `app/report/new.tsx`                                                          | mapDisplay (pin drop), locationTracker, Node API `POST /api/reports` (`src/lib/api.ts`)                    |
| accessibilityFilter        | Andy Henson      | `AccessibilityFilter.tsx`        | `app/(tabs)/index.tsx`                                                        | mapDisplay, layer preferences (`src/hooks/useLayerPrefs.ts`), accessibility data                           |
| mapDisplay                 | Owner to confirm | `MapDisplay.tsx`                 | `app/(tabs)/index.tsx`, `app/directions.tsx`, report                          | Map markers (`src/components/map/PlaceMarker.tsx`), map style                                              |
| aiCampusAgent              | Tyler Stageberg  | `AiCampusAgent.tsx`              | `app/(tabs)/assistant.tsx`                                                    | Chat UI; calls `api.chat` → Node API → AI service (`apps/ai-service`)                                      |
| locationTracker            | Dorothy Yoon     | `useLocationTracker.ts`          | `app/(tabs)/index.tsx`, `app/directions.tsx`, report                          | Device GPS (`expo-location`); saving to the user's account is not built yet                                |
| authentication             | Nathan Sandoval  | `Authentication.tsx`             | `app/auth/sign-in.tsx`, `app/auth/sign-up.tsx`, `app/auth/reset-password.tsx` | Supabase Auth, `AuthForm`, `PasswordResetForm`, verified sessions through `AuthProvider`, Profile sign-out |

Files in `app/` are Expo Router routes. `app/(tabs)/assistant.tsx` and `app/report/new.tsx` only
render their component from this folder, so do that work here. The map and directions screens
are full screens that use `MapDisplay`, `AccessibilityFilter` and `useLocationTracker`.

Import a component with the `@/` alias, for example:

```ts
import { MapDisplay } from '@/teamComponents/MapDisplay';
```

Team component tests are in the repo's root `test/` folder. Nathan's `test/test_authentication.py` runs the real authentication suites; see the comments at the top of that Python file for setup and commands.

## Authentication connections

`Authentication.tsx` is the team entry point for Nathan's sign-in, sign-up, and password recovery work. Each `app/auth/` route passes its mode to this component. The existing forms call Supabase through the configured clients; `AuthProvider` verifies sessions, and `app/_layout.tsx` guards the map and other protected routes. Profile sign-out still uses the same Supabase session. Password recovery keeps its separate in-memory client and does not open the map before normal sign-in.

The shared forms remain in `src/components/`. Their existing login and recovery tests now render through `Authentication`, checking those connections as well as the form behavior. `MapDisplay` is required by the map, directions, and report screens; its author is not attributed to Nathan here.
