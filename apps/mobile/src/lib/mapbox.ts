import type { LatLng } from '@ou-campus-map/shared-types';

import { config, hasMapbox } from '@/constants/config';
import { distanceMeters, estimateWalkSeconds } from './geo';

export interface WalkingRoute {
  coordinates: LatLng[];
  distanceMeters: number;
  durationSeconds: number;
  /** False when no routing service was reachable and we fell back to a straight-line estimate. */
  routed: boolean;
}

/**
 * Walking directions. Uses the Mapbox Directions API when a public, URL-restricted pk.* token
 * is configured (design doc §4 — called directly from the app, not proxied through the Node
 * API). Without a token it uses the free OpenStreetMap foot-routing server (FOSSGIS OSRM), and
 * only falls back to a straight-line estimate if that is unreachable too.
 */
export async function getWalkingRoute(from: LatLng, to: LatLng): Promise<WalkingRoute> {
  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  if (hasMapbox) {
    return fetchRoute(
      `https://api.mapbox.com/directions/v5/mapbox/walking/${coords}` +
        `?geometries=geojson&overview=full&access_token=${encodeURIComponent(config.mapboxToken)}`,
    );
  }
  try {
    return await fetchRoute(
      `${OSM_FOOT_ROUTER}/${coords}?geometries=geojson&overview=full&steps=false`,
    );
  } catch {
    return straightLine(from, to);
  }
}

/** FOSSGIS's public OSRM instance with the pedestrian profile (no key; light use only). */
const OSM_FOOT_ROUTER = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot';

/** Mapbox Directions and OSRM share the same `routes[0].geometry/distance/duration` shape. */
async function fetchRoute(url: string): Promise<WalkingRoute> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Directions request failed (${res.status}).`);
  const json = await res.json();
  const route = json.routes?.[0];
  if (!route) throw new Error('No walking route found between those points.');

  return {
    coordinates: (route.geometry.coordinates as [number, number][]).map(([lng, lat]) => ({
      lat,
      lng,
    })),
    distanceMeters: route.distance,
    durationSeconds: route.duration,
    routed: true,
  };
}

/** Offline/no-token fallback. The UI labels this as an estimate, never as a route. */
function straightLine(from: LatLng, to: LatLng): WalkingRoute {
  // Campus paths are rarely straight; 1.3× is a common detour factor for pedestrian networks.
  const meters = distanceMeters(from, to) * 1.3;
  return {
    coordinates: [from, to],
    distanceMeters: meters,
    durationSeconds: estimateWalkSeconds(meters),
    routed: false,
  };
}
