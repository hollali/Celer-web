import type { Driver, MarkerData } from "@/types/type";

/**
 * Free, keyless mapping stack:
 * - Photon (Komoot) for address search / autocomplete
 * - OSRM public demo server for routing, ETAs and distances
 * - OpenStreetMap tiles for the map itself (see components/ui/leaflet-map.tsx)
 */

const PHOTON_BASE = "https://photon.komoot.io";
const OSRM_BASE = "https://router.project-osrm.org";

export type LatLng = [number, number]; // [latitude, longitude]

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    osm_id?: number;
    osm_type?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    country?: string;
  };
}

export interface PlacePrediction {
  place_id: string;
  description: string;
  latitude: number;
  longitude: number;
}

export interface RouteResult {
  path: LatLng[];
  duration: number; // seconds
  distance: number; // meters
}

function formatPhotonAddress(feature: PhotonFeature): string {
  const p = feature.properties;
  const street = p.street
    ? `${p.housenumber ? `${p.housenumber} ` : ""}${p.street}`
    : undefined;
  const parts = [
    p.name,
    street,
    p.city || p.town || p.village,
    p.state,
    p.country,
  ].filter((part): part is string => Boolean(part));

  // Remove duplicates while keeping order (e.g. name === street).
  return parts.filter((part, index) => parts.indexOf(part) === index).join(", ");
}

export async function searchPlaces(
  query: string,
  bias?: { latitude: number; longitude: number }
): Promise<PlacePrediction[]> {  if (!query || query.trim().length < 3) return [];

  const params = new URLSearchParams({ q: query.trim(), limit: "5" });
  if (bias) {
    params.set("lat", String(bias.latitude));
    params.set("lon", String(bias.longitude));
  }

  const response = await fetch(`${PHOTON_BASE}/api/?${params.toString()}`);
  if (!response.ok) return [];

  const data = (await response.json()) as { features?: PhotonFeature[] };
  if (!Array.isArray(data.features)) return [];

  const results: PlacePrediction[] = [];
  const seen = new Set<string>();

  for (const feature of data.features) {
    if (!Array.isArray(feature.geometry?.coordinates)) continue;
    const [longitude, latitude] = feature.geometry.coordinates;
    const description = formatPhotonAddress(feature);
    if (!description) continue;

    // Photon occasionally returns the same place twice; keep the first one.
    const place_id = `${feature.properties.osm_type ?? "N"}${
      feature.properties.osm_id ?? ""
    }-${latitude.toFixed(5)},${longitude.toFixed(5)}`;

    if (seen.has(place_id)) continue;
    seen.add(place_id);
    results.push({ place_id, description, latitude, longitude });
  }

  return results;
}

export async function reverseGeocode(
  latitude: number,
  longitude: number
): Promise<string | null> {
  try {
    const response = await fetch(
      `${PHOTON_BASE}/reverse?lat=${latitude}&lon=${longitude}`
    );
    if (!response.ok) return null;

    const data = (await response.json()) as { features?: PhotonFeature[] };
    const feature = data.features?.[0];
    if (!feature || !Array.isArray(feature.geometry?.coordinates)) return null;

    return formatPhotonAddress(feature) || null;
  } catch {
    return null;
  }
}

function haversineKm(a: LatLng, b: LatLng): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function estimateDuration(distanceKm: number): number {
  // Assume ~30 km/h average in the city.
  return Math.max(60, Math.round((distanceKm / 30) * 3600));
}

export function calculateRegion(
  userLatitude: number,
  userLongitude: number,
  destinationLatitude?: number,
  destinationLongitude?: number
) {
  if (destinationLatitude == null || destinationLongitude == null) {
    return {
      latitude: userLatitude,
      longitude: userLongitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
  }

  const minLat = Math.min(userLatitude, destinationLatitude);
  const maxLat = Math.max(userLatitude, destinationLatitude);
  const minLng = Math.min(userLongitude, destinationLongitude);
  const maxLng = Math.max(userLongitude, destinationLongitude);

  return {
    latitude: (userLatitude + destinationLatitude) / 2,
    longitude: (userLongitude + destinationLongitude) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 1.4, 0.01),
    longitudeDelta: Math.max((maxLng - minLng) * 1.4, 0.01),
  };
}

/** Deterministic pseudo-random offset so driver markers don't jump on rerender. */
function offsetFor(id: number) {
  const seed = Math.sin(id * 999) * 10000;
  const lat = (seed - Math.floor(seed) - 0.5) * 0.02;
  const seed2 = Math.sin(id * 4242 + 7) * 10000;
  const lng = (seed2 - Math.floor(seed2) - 0.5) * 0.02;
  return { lat, lng };
}

export function generateMarkersFromData({
  data,
  userLatitude,
  userLongitude,
}: {
  data: Driver[];
  userLatitude: number;
  userLongitude: number;
}): MarkerData[] {
  return data.map((driver) => {
    const { lat, lng } = offsetFor(driver.id);
    const hasRealLocation =
      driver.current_latitude != null && driver.current_longitude != null;

    return {
      ...driver,
      latitude: hasRealLocation ? (driver.current_latitude as number) : userLatitude + lat,
      longitude: hasRealLocation
        ? (driver.current_longitude as number)
        : userLongitude + lng,
      title: `${driver.first_name} ${driver.last_name}`,
    };
  });
}

async function osrmTable(
  points: LatLng[],
  sources: number[],
  destinations: number[]
): Promise<number[][] | null> {
  const coords = points.map(([lat, lng]) => `${lng},${lat}`).join(";");
  const url = `${OSRM_BASE}/table/v1/driving/${coords}?sources=${sources.join(
    ";"
  )}&destinations=${destinations.join(";")}&annotations=duration`;

  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();
    if (data.code !== "Ok" || !Array.isArray(data.durations)) return null;
    return data.durations as number[][];
  } catch {
    return null;
  }
}

export async function calculateDriverTimes({
  markers,
  userLatitude,
  userLongitude,
  destinationLatitude,
  destinationLongitude,
}: {
  markers: MarkerData[];
  userLatitude: number;
  userLongitude: number;
  destinationLatitude: number;
  destinationLongitude: number;
}): Promise<MarkerData[]> {
  if (markers.length === 0) return markers;

  const user: LatLng = [userLatitude, userLongitude];
  const destination: LatLng = [destinationLatitude, destinationLongitude];

  // points[0] = user, points[1] = destination, points[2..] = drivers
  const points: LatLng[] = [user, destination, ...markers.map((m) => [m.latitude, m.longitude] as LatLng)];
  const driverIndices = markers.map((_, index) => index + 2);

  const durations = await osrmTable(points, driverIndices, [0, 1]);

  const baseFare = 5;
  const farePerSecond = 0.005;

  return markers.map((marker, index) => {
    let pickupDuration: number;
    let tripDuration: number;

    const row = durations?.[index];
    if (row && row[0] != null && row[1] != null) {
      pickupDuration = row[0];
      tripDuration = row[1];
    } else {
      // Offline fallback so the UI still works without the routing server.
      pickupDuration = estimateDuration(
        haversineKm([marker.latitude, marker.longitude], user)
      );
      tripDuration = estimateDuration(haversineKm(user, destination));
    }

    const price = (baseFare + farePerSecond * tripDuration).toFixed(2);

    return {
      ...marker,
      time: pickupDuration + tripDuration,
      price,
    };
  });
}

export async function getRoute(
  origin: LatLng,
  destination: LatLng
): Promise<RouteResult | null> {
  const url = `${OSRM_BASE}/route/v1/driving/${origin[1]},${origin[0]};${destination[1]},${destination[0]}?overview=full&geometries=geojson`;

  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();
    if (data.code !== "Ok" || !data.routes?.[0]) return null;

    const route = data.routes[0];
    const path: LatLng[] = (route.geometry?.coordinates ?? []).map(
      ([lng, lat]: [number, number]) => [lat, lng]
    );

    return {
      path,
      duration: route.duration ?? 0,
      distance: route.distance ?? 0,
    };
  } catch {
    return null;
  }
}
