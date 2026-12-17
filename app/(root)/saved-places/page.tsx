"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { ArrowLeft, MapPin, Plus, Star, Trash2 } from "lucide-react";
import Button from "@/components/ui/button";
import LocationInput from "@/components/ui/location-input";
import { useToast } from "@/components/ui/toast";
import { useLocationStore } from "@/store";
import { fetchAPI } from "@/lib/fetch";
import type { SavedPlaceRecord } from "@/types/type";

export default function SavedPlacesPage() {
  const router = useRouter();
  const { user } = useUser();
  const { showToast } = useToast();
  const { setDestinationLocation } = useLocationStore();
  const email = user?.primaryEmailAddress?.emailAddress;

  const [places, setPlaces] = useState<SavedPlaceRecord[]>([]);
  const [label, setLabel] = useState("");
  const [location, setLocation] = useState<{
    latitude: number;
    longitude: number;
    address: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!email) return;

    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const data = await fetchAPI<{ data: SavedPlaceRecord[] }>(
          `/api/saved-places?user_email=${encodeURIComponent(email)}`
        );
        if (!cancelled) {
          setPlaces(data.data);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load saved places");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [email, reloadKey]);

  const handleAdd = async () => {
    if (!email) return;

    if (!label.trim() || !location) {
      const message = "Add a label and pick an address first.";
      setError(message);
      showToast(message, "error");
      return;
    }

    setSaving(true);
    try {
      const data = await fetchAPI<{ data: SavedPlaceRecord }>("/api/saved-places", {
        method: "POST",
        body: JSON.stringify({
          user_email: email,
          label: label.trim(),
          address: location.address,
          latitude: location.latitude,
          longitude: location.longitude,
        }),
      });
      setPlaces((prev) => [data.data, ...prev]);
      setLabel("");
      setLocation(null);
      setError("");
      showToast("Place saved.", "success");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save place";
      setError(message);
      showToast(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (id: number) => {
    if (!email) return;
    try {
      await fetchAPI(
        `/api/saved-places?id=${id}&user_email=${encodeURIComponent(email)}`,
        { method: "DELETE" }
      );
      setPlaces((prev) => prev.filter((place) => place.id !== id));
      showToast("Place removed.", "info");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not remove place", "error");
    }
  };

  const handleUse = (place: SavedPlaceRecord) => {
    setDestinationLocation({
      latitude: place.latitude,
      longitude: place.longitude,
      address: place.address,
    });
    showToast(`Destination set to ${place.label}.`, "success");
    router.push("/home");
  };

  return (
    <div className="mx-auto max-w-2xl p-4 md:p-8">
      <div className="mb-8 flex items-center gap-4">
        <button
          onClick={() => router.back()}
          className="rounded-full p-2 hover:bg-general-500 dark:hover:bg-general-700"
          aria-label="Back"
        >
          <ArrowLeft className="h-6 w-6 text-secondary-900" />
        </button>
        <h1 className="font-JakartaBold text-2xl text-secondary-900">Saved Places</h1>
      </div>

      <div className="mb-8 space-y-3 rounded-2xl border border-general-100 bg-white p-4 dark:bg-general-600">
        <p className="font-JakartaSemiBold text-secondary-900">Add a place</p>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Label (Home, Work, Gym...)"
          className="w-full rounded-full border border-general-100 bg-general-500 px-4 py-2.5 font-Jakarta text-sm text-secondary-900 outline-none focus:border-primary-500 dark:bg-general-700"
        />
        <LocationInput
          icon="search"
          placeholder="Search the address..."
          onSelect={(selected) => {
            setLocation(selected);
            setError("");
          }}
        />
        {location && (
          <p className="flex items-center gap-1 font-Jakarta text-xs text-success-600">
            <MapPin className="h-3 w-3" /> {location.address}
          </p>
        )}
        {error && <p className="font-Jakarta text-xs text-danger-600">{error}</p>}
        <Button
          onClick={handleAdd}
          loading={saving}
          className="w-full"
          iconLeft={<Plus className="h-4 w-4" />}
        >
          Save Place
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
        </div>
      ) : places.length === 0 ? (
        <div className="py-8 text-center">
          <Star className="mx-auto mb-3 h-10 w-10 text-general-200" />
          <p className="font-JakartaSemiBold text-secondary-900">No saved places yet</p>
          <p className="mt-1 font-Jakarta text-sm text-secondary-500">
            Save the places you ride to most for one-tap booking.
          </p>
          {error && (
            <button
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-3 rounded-full bg-primary-100 px-3 py-1.5 font-JakartaSemiBold text-xs text-primary-500"
            >
              Retry
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {places.map((place) => (
            <div
              key={place.id}
              className="flex items-center gap-3 rounded-2xl border border-general-100 bg-white p-3 dark:bg-general-600"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-100">
                <MapPin className="h-5 w-5 text-primary-500" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-JakartaSemiBold text-secondary-900">{place.label}</p>
                <p className="truncate font-Jakarta text-xs text-secondary-500">
                  {place.address}
                </p>
              </div>
              <button
                onClick={() => handleUse(place)}
                className="rounded-full bg-primary-100 px-3 py-1.5 font-JakartaSemiBold text-xs text-primary-500"
              >
                Use
              </button>
              <button
                onClick={() => handleRemove(place.id)}
                className="p-2 text-danger-500 hover:text-danger-600"
                aria-label={`Remove ${place.label}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
