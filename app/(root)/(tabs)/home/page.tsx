"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Navigation, X, MapPin, Star, Clock, Gift, RefreshCw, ArrowUpDown } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import Map from "@/components/ui/map";
import LocationInput from "@/components/ui/location-input";
import DriverCard from "@/components/ui/driver-card";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useLocationStore, useDriverStore } from "@/store";
import { fetchAPI } from "@/lib/fetch";
import {
  generateMarkersFromData,
  calculateDriverTimes,
  getRoute,
  reverseGeocode,
  type LatLng,
} from "@/lib/map";
import {
  getRecentDestinations,
  addRecentDestination,
  getAppliedPromoCode,
  getLastKnownLocation,
  setLastKnownLocation,
  type RecentDestination,
} from "@/lib/storage";
import { findPromo, calculateDiscount } from "@/lib/promos";
import { RIDE_TIERS, getRideTier, type RideTierId } from "@/lib/ride-tiers";
import type { Driver, Ride, SavedPlaceRecord } from "@/types/type";

const FALLBACK_LOCATION = {
  latitude: 5.6037,
  longitude: -0.187,
  address: "Accra, Ghana",
};

type SortBy = "nearest" | "cheapest" | "rating";

export default function HomePage() {
  const { user } = useUser();
  const router = useRouter();
  const { showToast } = useToast();

  const {
    userLatitude,
    userLongitude,
    userAddress,
    destinationLatitude,
    destinationLongitude,
    destinationAddress,
    setUserLocation,
    setDestinationLocation,
    clearDestination,
  } = useLocationStore();

  const { drivers, selectedDriver, setDrivers, setSelectedDriver } =
    useDriverStore();

  const [booking, setBooking] = useState(false);
  const [routePath, setRoutePath] = useState<LatLng[] | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlaceRecord[]>([]);
  const [recentDestinations, setRecentDestinations] = useState<RecentDestination[]>([]);
  const [promoCode, setPromoCode] = useState<string | null>(null);
  const [tierId, setTierId] = useState<RideTierId>("economy");
  const [sortBy, setSortBy] = useState<SortBy>("nearest");
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [locationStatus, setLocationStatus] = useState<
    "locating" | "ok" | "denied" | "unavailable" | "unsupported"
  >("locating");
  const [locateKey, setLocateKey] = useState(0);
  const [mapFocusKey, setMapFocusKey] = useState(0);
  const didReverseGeocode = useRef(false);

  const tier = getRideTier(tierId);

  const availableDrivers = useMemo(() => {
    const list = drivers.filter((driver) => (driver.car_seats ?? 0) >= tier.minSeats);
    const sorted = [...list];

    if (sortBy === "cheapest") {
      sorted.sort(
        (a, b) => parseFloat(a.price || "999999") - parseFloat(b.price || "999999")
      );
    } else if (sortBy === "rating") {
      sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    } else {
      sorted.sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity));
    }

    return sorted;
  }, [drivers, tier.minSeats, sortBy]);

  const selectedDriverData =
    availableDrivers.find((driver) => driver.id === selectedDriver) ?? null;

  const baseFare = selectedDriverData?.price
    ? parseFloat(selectedDriverData.price)
    : null;
  const fare = baseFare != null ? baseFare * tier.multiplier : null;
  const promo = promoCode ? findPromo(promoCode) : undefined;
  const discount = fare != null && promo ? calculateDiscount(promo, fare) : 0;
  const totalFare = fare != null ? Math.max(0, fare - discount) : null;

  const refreshLocalData = useCallback(() => {
    setRecentDestinations(getRecentDestinations());
    setPromoCode(getAppliedPromoCode());
  }, []);

  useEffect(() => {
    refreshLocalData();
    window.addEventListener("focus", refreshLocalData);
    return () => window.removeEventListener("focus", refreshLocalData);
  }, [refreshLocalData]);

  /* Saved places live in the database. */
  useEffect(() => {
    const email = user?.primaryEmailAddress?.emailAddress;
    if (!email) return;

    let cancelled = false;
    const load = async () => {
      try {
        const data = await fetchAPI<{ data: SavedPlaceRecord[] }>(
          `/api/saved-places?user_email=${encodeURIComponent(email)}`
        );
        if (!cancelled) setSavedPlaces(data.data);
      } catch {
        // Keep the last known list if the request fails.
      }
    };

    load();
    window.addEventListener("focus", load);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", load);
    };
  }, [user]);

  /* Track the user's live location, falling back to the last known spot. */
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      const last = getLastKnownLocation();
      setUserLocation(last ?? FALLBACK_LOCATION);
      setLocationStatus("unsupported");
      return;
    }

    // Start from the last known position instead of jumping to Accra.
    const lastKnown = getLastKnownLocation();
    if (lastKnown && useLocationStore.getState().userLatitude == null) {
      setUserLocation(lastKnown);
    }

    didReverseGeocode.current = false;
    setLocationStatus("locating");

    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setAccuracy(accuracy);
        setLocationStatus("ok");

        const current = useLocationStore.getState();
        const unchanged =
          current.userLatitude != null &&
          current.userLongitude != null &&
          Math.abs(current.userLatitude - latitude) < 0.0001 &&
          Math.abs(current.userLongitude - longitude) < 0.0001;

        if (unchanged) return;

        setUserLocation({ latitude, longitude, address: "Current Location" });
        setLastKnownLocation({ latitude, longitude, address: "Current Location" });

        // Resolve a human-readable pickup address once.
        if (!didReverseGeocode.current) {
          didReverseGeocode.current = true;
          const address = await reverseGeocode(latitude, longitude);
          if (address) {
            useLocationStore
              .getState()
              .setUserLocation({ latitude, longitude, address });
            setLastKnownLocation({ latitude, longitude, address });
          }
        }
      },
      (err) => {
        setAccuracy(null);
        setLocationStatus(err.code === 1 ? "denied" : "unavailable");
        if (useLocationStore.getState().userLatitude == null) {
          setUserLocation(getLastKnownLocation() ?? FALLBACK_LOCATION);
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [setUserLocation, locateKey]);

  /* Let the rider correct the location by tapping the map. */
  const handleMapLocation = useCallback(
    async (latitude: number, longitude: number) => {
      setUserLocation({ latitude, longitude, address: "Dropped pin" });
      setLastKnownLocation({ latitude, longitude, address: "Dropped pin" });
      setLocationStatus("ok");
      setAccuracy(null);
      setMapFocusKey((key) => key + 1);

      const address = await reverseGeocode(latitude, longitude);
      if (address) {
        setUserLocation({ latitude, longitude, address });
        setLastKnownLocation({ latitude, longitude, address });
      }
    },
    [setUserLocation]
  );

  /* Fetch drivers and, when a destination is set, enrich them with ETA/price. */
  useEffect(() => {
    if (userLatitude == null || userLongitude == null) return;

    let cancelled = false;

    (async () => {
      try {
        const data = await fetchAPI<{ data: Driver[] }>("/api/driver");
        if (cancelled) return;

        let markers = generateMarkersFromData({
          data: data.data,
          userLatitude,
          userLongitude,
        });

        if (destinationLatitude != null && destinationLongitude != null) {
          markers = await calculateDriverTimes({
            markers,
            userLatitude,
            userLongitude,
            destinationLatitude,
            destinationLongitude,
          });

          const route = await getRoute(
            [userLatitude, userLongitude],
            [destinationLatitude, destinationLongitude]
          );
          if (cancelled) return;
          setRoutePath(route?.path ?? null);
        } else {
          setRoutePath(null);
        }

        if (cancelled) return;
        setDrivers(markers);
        setError("");

        if (destinationLatitude != null) {
          const current = useDriverStore.getState().selectedDriver;
          const stillAvailable = markers.some((marker) => marker.id === current);
          if (!stillAvailable) setSelectedDriver(markers[0]?.id ?? null);
        } else {
          setSelectedDriver(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load drivers");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    userLatitude,
    userLongitude,
    destinationLatitude,
    destinationLongitude,
    reloadKey,
    setDrivers,
    setSelectedDriver,
  ]);

  /* Keep the selection valid when the tier or sort changes. */
  useEffect(() => {
    if (!availableDrivers.some((driver) => driver.id === selectedDriver)) {
      setSelectedDriver(availableDrivers[0]?.id ?? null);
    }
  }, [availableDrivers, selectedDriver, setSelectedDriver]);

  const handleDestinationSelect = (location: {
    latitude: number;
    longitude: number;
    address: string;
  }) => {
    setError("");
    setDestinationLocation(location);
    setRecentDestinations(addRecentDestination(location));
  };

  const handleClearDestination = () => {
    clearDestination();
    setRoutePath(null);
    setSelectedDriver(null);
  };

  const handleBookRide = async () => {
    if (
      !selectedDriverData ||
      userLatitude == null ||
      userLongitude == null ||
      destinationLatitude == null ||
      destinationLongitude == null
    ) {
      return;
    }

    setBooking(true);
    setError("");

    try {
      const ride = await fetchAPI<{ data: Ride }>("/api/ride", {
        method: "POST",
        body: JSON.stringify({
          origin_address: userAddress,
          destination_address: destinationAddress,
          origin_latitude: userLatitude,
          origin_longitude: userLongitude,
          destination_latitude: destinationLatitude,
          destination_longitude: destinationLongitude,
          ride_time: selectedDriverData.time
            ? Math.round(selectedDriverData.time / 60).toString()
            : "0",
          fare_price: totalFare ?? 10,
          payment_status: "pending",
          driver_id: selectedDriverData.id,
          user_id: user?.id || "",
        }),
      });

      showToast("Ride booked! Your driver has been requested.", "success");
      router.push(ride?.data?.ride_id ? `/ride/${ride.data.ride_id}` : "/rides");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not book your ride";
      setError(message);
      showToast(message, "error");
    } finally {
      setBooking(false);
    }
  };

  if (userLatitude == null || userLongitude == null) {
    return (
      <div className="flex items-center justify-center h-full" role="status" aria-label="Locating you">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
      </div>
    );
  }

  const hasDestination = destinationLatitude != null && destinationLongitude != null;
  const lowAccuracy = locationStatus === "ok" && accuracy != null && accuracy > 500;

  return (
    <div className="relative h-full flex flex-col lg:flex-row">
      {/* Map area */}
      <div className="relative flex-1 min-h-[300px] lg:min-h-0">
        <Map
          userLatitude={userLatitude}
          userLongitude={userLongitude}
          destinationLatitude={destinationLatitude ?? undefined}
          destinationLongitude={destinationLongitude ?? undefined}
          drivers={drivers}
          selectedDriver={selectedDriver}
          polyline={routePath}
          accuracyRadius={accuracy}
          focusKey={mapFocusKey}
          onUserLocationChange={handleMapLocation}
        />

        {/* Search overlay */}
        <div className="absolute top-4 left-4 right-14 z-10 space-y-2 max-w-md">
          <div className="relative">
            <LocationInput
              icon="navigation"
              placeholder="Where are you going?"
              bias={{ latitude: userLatitude, longitude: userLongitude }}
              onSelect={handleDestinationSelect}
            />
            {hasDestination && (
              <button
                onClick={handleClearDestination}
                aria-label="Clear destination"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-general-300 hover:text-secondary-900"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {!hasDestination && (
            <div className="inline-flex max-w-full items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 shadow-sm backdrop-blur dark:bg-general-600/90">
              <span className="h-2 w-2 shrink-0 rounded-full bg-success-500" />
              <span className="truncate font-Jakarta text-xs text-secondary-500">
                Pickup: {userAddress || "Current location"}
              </span>
            </div>
          )}

          {/* Quick destinations */}
          {!hasDestination && (savedPlaces.length > 0 || recentDestinations.length > 0) && (
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {savedPlaces.map((place) => (
                <button
                  key={place.id}
                  onClick={() =>
                    handleDestinationSelect({
                      latitude: place.latitude,
                      longitude: place.longitude,
                      address: place.address,
                    })
                  }
                  className="flex shrink-0 items-center gap-1 rounded-full bg-white dark:bg-general-600 px-3 py-1.5 text-xs font-JakartaSemiBold text-secondary-900 shadow-sm"
                >
                  <Star className="h-3 w-3 text-primary-500" />
                  {place.label}
                </button>
              ))}
              {recentDestinations.map((destination) => (
                <button
                  key={destination.address}
                  onClick={() =>
                    handleDestinationSelect({
                      latitude: destination.latitude,
                      longitude: destination.longitude,
                      address: destination.address,
                    })
                  }
                  className="flex shrink-0 items-center gap-1 rounded-full bg-white dark:bg-general-600 px-3 py-1.5 text-xs font-Jakarta text-secondary-500 shadow-sm"
                >
                  <Clock className="h-3 w-3" />
                  {destination.address.split(",")[0]}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-danger-100 px-3 py-2 shadow-sm">
              <p className="flex-1 font-Jakarta text-xs text-danger-600">{error}</p>
              <button
                onClick={() => {
                  setError("");
                  setReloadKey((key) => key + 1);
                }}
                className="flex items-center gap-1 rounded-full bg-white/60 px-2 py-1 font-JakartaSemiBold text-[11px] text-danger-600"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            </div>
          )}
        </div>

        {/* User avatar */}
        <Link
          href="/profile"
          className="absolute top-4 right-3 z-20 w-10 h-10 rounded-full overflow-hidden border-2 border-white dark:border-general-100 shadow-md hover:opacity-80 transition-opacity bg-white dark:bg-general-600"
        >
          {user?.imageUrl ? (
            <Image
              src={user.imageUrl}
              alt="Profile"
              width={40}
              height={40}
              className="object-cover w-full h-full"
            />
          ) : (
            <div className="w-full h-full bg-primary-100 flex items-center justify-center">
              <span className="font-JakartaBold text-primary-500 text-sm">
                {user?.firstName?.charAt(0) || "?"}
              </span>
            </div>
          )}
        </Link>

        <div className="absolute bottom-24 lg:bottom-4 left-4 z-10 flex flex-col items-start gap-2">
          {(locationStatus !== "ok" || lowAccuracy) && (
            <div className="flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 shadow-md backdrop-blur dark:bg-general-600/95">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  locationStatus === "locating" || lowAccuracy
                    ? "animate-pulse bg-warning-500"
                    : "bg-danger-500"
                }`}
              />
              <span className="font-Jakarta text-xs text-secondary-500">
                {locationStatus === "locating"
                  ? "Locating you..."
                  : locationStatus === "unsupported"
                    ? "Location not supported"
                    : locationStatus === "denied"
                      ? "Location blocked - enable permission"
                      : locationStatus === "unavailable"
                        ? "Location unavailable - showing last known"
                        : `Approximate (±${Math.round(accuracy ?? 0)} m) - tap map to adjust`}
              </span>
              {(locationStatus === "denied" || locationStatus === "unavailable") && (
                <button
                  onClick={() => setLocateKey((key) => key + 1)}
                  className="font-JakartaSemiBold text-xs text-primary-500"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          <button
            onClick={() => {
              setMapFocusKey((key) => key + 1);
              if (!navigator.geolocation) return;
              navigator.geolocation.getCurrentPosition(
                (pos) => {
                  const { latitude, longitude, accuracy } = pos.coords;
                  setAccuracy(accuracy);
                  setLocationStatus("ok");
                  setUserLocation({
                    latitude,
                    longitude,
                    address: "Current Location",
                  });
                  setLastKnownLocation({
                    latitude,
                    longitude,
                    address: "Current Location",
                  });
                },
                (err) =>
                  setLocationStatus(err.code === 1 ? "denied" : "unavailable"),
                { enableHighAccuracy: true, timeout: 10000 }
              );
            }}
            className="flex items-center gap-2 rounded-full bg-white dark:bg-general-600 px-4 py-2 shadow-md text-sm font-JakartaSemiBold text-primary-500"
          >
            <Navigation className="h-4 w-4" />
            My Location
          </button>
        </div>
      </div>

      {/* Driver selection panel */}
      {hasDestination && (
        <div className="bg-white dark:bg-general-600 border-t lg:border-t-0 lg:border-l border-general-100 w-full lg:w-96 flex flex-col max-h-[55vh] lg:max-h-none">
          <div className="p-4 border-b border-general-100">
            <h2 className="font-JakartaBold text-lg text-secondary-900">
              Select a Driver
            </h2>
            <p className="font-Jakarta text-sm text-secondary-500 truncate">
              {destinationAddress}
            </p>

            {/* Ride tiers */}
            <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
              {RIDE_TIERS.map((option) => (
                <button
                  key={option.id}
                  onClick={() => setTierId(option.id)}
                  className={`shrink-0 rounded-full px-3 py-1.5 font-JakartaSemiBold text-xs transition-colors ${
                    tierId === option.id
                      ? "bg-primary-500 text-white"
                      : "border border-general-100 text-secondary-500 hover:border-primary-300"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="mt-1 font-Jakarta text-xs text-general-200">
              {tier.description}
            </p>
          </div>

          <div className="flex items-center justify-between px-4 pt-3">
            <span className="font-Jakarta text-xs text-secondary-500">
              {availableDrivers.length} available
            </span>
            <label className="flex items-center gap-1 font-Jakarta text-xs text-secondary-500">
              <ArrowUpDown className="h-3 w-3" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortBy)}
                className="bg-transparent font-JakartaSemiBold text-secondary-900 outline-none"
                aria-label="Sort drivers"
              >
                <option value="nearest">Nearest</option>
                <option value="cheapest">Cheapest</option>
                <option value="rating">Top rated</option>
              </select>
            </label>
          </div>

          <div className="p-4 space-y-3 overflow-y-auto flex-1">
            {availableDrivers.length === 0 ? (
              <div className="text-center py-8">
                <MapPin className="mx-auto mb-3 h-8 w-8 text-general-200" />
                <p className="font-JakartaSemiBold text-secondary-900">
                  No {tier.label} drivers nearby
                </p>
                <p className="font-Jakarta text-sm text-secondary-500 mt-1">
                  Try another ride type or refresh in a moment.
                </p>
                <button
                  onClick={() => setReloadKey((key) => key + 1)}
                  className="mt-3 inline-flex items-center gap-1 rounded-full bg-primary-100 px-3 py-1.5 font-JakartaSemiBold text-xs text-primary-500"
                >
                  <RefreshCw className="h-3 w-3" />
                  Refresh
                </button>
              </div>
            ) : (
              availableDrivers.map((driver) => (
                <DriverCard
                  key={driver.id}
                  item={{
                    ...driver,
                    price: driver.price
                      ? (parseFloat(driver.price) * tier.multiplier).toFixed(2)
                      : driver.price,
                  }}
                  selected={selectedDriver === driver.id}
                  onSelect={() => setSelectedDriver(driver.id)}
                />
              ))
            )}
          </div>

          <div className="p-4 border-t border-general-100 space-y-3">
            {promo && discount > 0 && (
              <div className="flex items-center justify-between rounded-xl bg-success-100 px-3 py-2">
                <span className="flex items-center gap-2 font-Jakarta text-sm text-success-600">
                  <Gift className="h-4 w-4" />
                  {promo.code} applied
                </span>
                <span className="font-JakartaSemiBold text-sm text-success-600">
                  -GH₵ {discount.toFixed(2)}
                </span>
              </div>
            )}

            <Button
              onClick={handleBookRide}
              loading={booking}
              disabled={!selectedDriverData}
              className="w-full"
              size="lg"
            >
              {selectedDriverData
                ? `Book ${tier.label}${totalFare != null ? ` - GH₵ ${totalFare.toFixed(2)}` : ""}`
                : "Select a Driver"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
