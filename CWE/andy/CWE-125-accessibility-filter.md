# CWE-125 review: AccessibilityFilter

## Assessment

No true CWE-125 (Out-of-bounds Read) was found in
[AccessibilityFilter.tsx](../../apps/mobile/src/teamComponents/AccessibilityFilter.tsx).
This component uses JavaScript/TypeScript object and tuple accesses; it does not
index a native buffer or read memory outside an allocated object.

There was a related robustness risk: accessibility rows are returned as
`AccessibilityFeature[]` by a type assertion in
[data.ts](../../apps/mobile/src/lib/data.ts), not runtime validation. An unexpected
`feature_type` could make the metadata lookup return `undefined`, then throw when
the component reads `.icon` or `.label`. This is a JavaScript runtime error, not
CWE-125.

## Example solution

The component now checks each value against the shared, supported feature-type
list before indexing `ACCESSIBILITY_FEATURE_META`. Unsupported values are skipped,
while valid feature types keep the existing marker behavior:

```tsx
import { ACCESSIBILITY_FEATURE_META } from '@/constants/categories';
import {
  ACCESSIBILITY_FEATURE_TYPES,
  type AccessibilityFeatureType,
} from '@ou-campus-map/shared-types';

function isAccessibilityFeatureType(value: unknown): value is AccessibilityFeatureType {
  return ACCESSIBILITY_FEATURE_TYPES.some((featureType) => featureType === value);
}

// Inside the feature map callback:
if (!isAccessibilityFeatureType(a.feature_type)) return null;
const meta = ACCESSIBILITY_FEATURE_META[a.feature_type];
// Use meta.icon and meta.label for the marker.
```

The component test also passes an unsupported value and verifies it is ignored
without affecting valid markers:
[AccessibilityFilter.test.tsx](../../apps/mobile/src/teamComponents/__tests__/AccessibilityFilter.test.tsx).

This is defensive runtime validation for malformed data, not a CWE-125 fix: no
out-of-bounds memory read was present.
