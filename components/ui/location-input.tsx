"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search, Navigation, MapPin } from "lucide-react";
import { searchPlaces, type PlacePrediction } from "@/lib/map";

interface LocationInputProps {
  icon?: "search" | "navigation";
  placeholder?: string;
  bias?: { latitude: number; longitude: number };
  onSelect: (location: {
    latitude: number;
    longitude: number;
    address: string;
  }) => void;
}

export default function LocationInput({
  icon = "search",
  placeholder = "Search for a location...",
  bias,
  onSelect,
}: LocationInputProps) {
  const [query, setQuery] = useState("");
  const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const abortRef = useRef<AbortController | null>(null);
  const listId = useId();
  const biasLatitude = bias?.latitude;
  const biasLongitude = bias?.longitude;

  useEffect(() => {
    if (query.trim().length < 3) {
      setPredictions([]);
      setHasSearched(false);
      return;
    }

    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      try {
        const results = await searchPlaces(
          query,
          biasLatitude != null && biasLongitude != null
            ? { latitude: biasLatitude, longitude: biasLongitude }
            : undefined
        );
        if (!controller.signal.aborted) {
          setPredictions(results);
          setHasSearched(true);
          setActiveIndex(-1);
        }
      } catch {
        if (!controller.signal.aborted) {
          setPredictions([]);
          setHasSearched(true);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 400);

    return () => clearTimeout(timer.current);
  }, [query, biasLatitude, biasLongitude]);

  const handleSelect = (prediction: PlacePrediction) => {
    setQuery(prediction.description);
    setPredictions([]);
    setFocused(false);
    setActiveIndex(-1);
    onSelect({
      latitude: prediction.latitude,
      longitude: prediction.longitude,
      address: prediction.description,
    });
  };

  const showList = focused && predictions.length > 0;
  const showEmpty =
    focused && hasSearched && !loading && predictions.length === 0 && query.trim().length >= 3;

  return (
    <div className="relative w-full">
      <div className="flex items-center gap-3 rounded-full border border-general-100 bg-white dark:bg-general-600 px-4 py-3 shadow-sm">
        {icon === "search" ? (
          <Search className="h-5 w-5 text-general-200" />
        ) : (
          <Navigation className="h-5 w-5 text-general-200" />
        )}
        <input
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
          }
          aria-label={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            // Delay so a click on a suggestion still registers.
            setTimeout(() => setFocused(false), 150);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setFocused(false);
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((index) =>
                Math.min(index + 1, predictions.length - 1)
              );
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((index) => Math.max(index - 1, 0));
            } else if (e.key === "Enter") {
              const prediction = predictions[activeIndex] ?? predictions[0];
              if (prediction) {
                e.preventDefault();
                handleSelect(prediction);
              }
            }
          }}
          placeholder={placeholder}
          className="flex-1 bg-transparent font-Jakarta text-secondary-900 outline-none placeholder:text-general-200"
        />
        {loading && (
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
        )}
      </div>

      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute top-full z-50 mt-2 max-h-60 w-full overflow-y-auto rounded-2xl border border-general-100 bg-white shadow-lg dark:bg-general-600"
        >
          {predictions.map((prediction, index) => (
            <li key={prediction.place_id} role="option" aria-selected={index === activeIndex}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => handleSelect(prediction)}
                className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                  index === activeIndex
                    ? "bg-general-500 dark:bg-general-700"
                    : "hover:bg-general-500 dark:hover:bg-general-700"
                }`}
              >
                <MapPin className="h-4 w-4 shrink-0 text-general-200" />
                <span className="line-clamp-2 font-Jakarta text-sm text-secondary-900">
                  {prediction.description}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {showEmpty && (
        <div className="absolute top-full z-50 mt-2 w-full rounded-2xl border border-general-100 bg-white px-4 py-3 shadow-lg dark:bg-general-600">
          <p className="font-Jakarta text-sm text-secondary-500">
            No places found. Try a different search.
          </p>
        </div>
      )}
    </div>
  );
}
