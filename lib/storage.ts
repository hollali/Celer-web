export interface SavedPlace {
  id: string;
  label: string;
  address: string;
  latitude: number;
  longitude: number;
}

export interface RecentDestination {
  address: string;
  latitude: number;
  longitude: number;
  usedAt: number;
}

const KEYS = {
  savedPlaces: "celer-saved-places",
  recentDestinations: "celer-recent-destinations",
  rideRatings: "celer-ride-ratings",
  appliedPromo: "celer-applied-promo",
  chatRead: "celer-chat-read",
  trustedContacts: "celer-trusted-contacts",
  notificationPrefs: "celer-notification-prefs",
  lastLocation: "celer-last-location",
} as const;

const hasWindow = () => typeof window !== "undefined";

function readJSON<T>(key: string, fallback: T): T {
  if (!hasWindow()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  if (!hasWindow()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be full or disabled; features degrade quietly.
  }
}

export function makePlaceId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/* Saved places ------------------------------------------------------------ */

export function getSavedPlaces(): SavedPlace[] {
  return readJSON<SavedPlace[]>(KEYS.savedPlaces, []);
}

export function saveSavedPlaces(places: SavedPlace[]) {
  writeJSON(KEYS.savedPlaces, places);
}

export function addSavedPlace(place: Omit<SavedPlace, "id">): SavedPlace[] {
  const next = [...getSavedPlaces(), { ...place, id: makePlaceId() }];
  saveSavedPlaces(next);
  return next;
}

export function removeSavedPlace(id: string): SavedPlace[] {
  const next = getSavedPlaces().filter((place) => place.id !== id);
  saveSavedPlaces(next);
  return next;
}

/* Recent destinations ------------------------------------------------------ */

const MAX_RECENT = 5;

export function getRecentDestinations(): RecentDestination[] {
  return readJSON<RecentDestination[]>(KEYS.recentDestinations, []);
}

export function addRecentDestination(destination: Omit<RecentDestination, "usedAt">) {
  const existing = getRecentDestinations().filter(
    (item) => item.address !== destination.address
  );
  const next = [{ ...destination, usedAt: Date.now() }, ...existing].slice(0, MAX_RECENT);
  writeJSON(KEYS.recentDestinations, next);
  return next;
}

export function clearRecentDestinations() {
  writeJSON(KEYS.recentDestinations, []);
}

/* Ride ratings ------------------------------------------------------------ */

export function getRideRatings(): Record<number, number> {
  return readJSON<Record<number, number>>(KEYS.rideRatings, {});
}

export function setRideRating(rideId: number, rating: number) {
  const ratings = getRideRatings();
  ratings[rideId] = rating;
  writeJSON(KEYS.rideRatings, ratings);
  return ratings;
}

/* Applied promo ----------------------------------------------------------- */

export function getAppliedPromoCode(): string | null {
  return readJSON<string | null>(KEYS.appliedPromo, null);
}

export function setAppliedPromoCode(code: string | null) {
  writeJSON(KEYS.appliedPromo, code);
}

/* Chat read state --------------------------------------------------------- */

export function getChatReadMap(): Record<number, string> {
  return readJSON<Record<number, string>>(KEYS.chatRead, {});
}

export function markChatRead(rideId: number, at: string = new Date().toISOString()) {
  const map = getChatReadMap();
  map[rideId] = at;
  writeJSON(KEYS.chatRead, map);
  return map;
}

/* Trusted contacts -------------------------------------------------------- */

export interface TrustedContact {
  id: string;
  name: string;
  phone: string;
}

export function getTrustedContacts(): TrustedContact[] {
  return readJSON<TrustedContact[]>(KEYS.trustedContacts, []);
}

export function addTrustedContact(contact: Omit<TrustedContact, "id">): TrustedContact[] {
  const next = [...getTrustedContacts(), { ...contact, id: makePlaceId() }];
  writeJSON(KEYS.trustedContacts, next);
  return next;
}

export function removeTrustedContact(id: string): TrustedContact[] {
  const next = getTrustedContacts().filter((contact) => contact.id !== id);
  writeJSON(KEYS.trustedContacts, next);
  return next;
}

/* Notification preferences ------------------------------------------------ */

export interface NotificationPrefs {
  rideUpdates: boolean;
  messages: boolean;
  promotions: boolean;
  safety: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  rideUpdates: true,
  messages: true,
  promotions: true,
  safety: true,
};

export function getNotificationPrefs(): NotificationPrefs {
  return { ...DEFAULT_PREFS, ...readJSON<Partial<NotificationPrefs>>(KEYS.notificationPrefs, {}) };
}

export function setNotificationPrefs(prefs: NotificationPrefs) {
  writeJSON(KEYS.notificationPrefs, prefs);
  return prefs;
}

/* Last known location ----------------------------------------------------- */

export interface LastKnownLocation {
  latitude: number;
  longitude: number;
  address: string;
}

export function getLastKnownLocation(): LastKnownLocation | null {
  const value = readJSON<LastKnownLocation | null>(KEYS.lastLocation, null);
  if (
    !value ||
    typeof value.latitude !== "number" ||
    typeof value.longitude !== "number"
  ) {
    return null;
  }
  return value;
}

export function setLastKnownLocation(location: LastKnownLocation) {
  writeJSON(KEYS.lastLocation, location);
}
