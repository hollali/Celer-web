"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { Clock, Search } from "lucide-react";
import { fetchAPI } from "@/lib/fetch";
import { sortRides } from "@/lib/utils";
import { getRideStatus } from "@/lib/ride-status";
import RideCard from "@/components/ui/ride-card";
import type { Ride } from "@/types/type";

type Filter = "all" | "active" | "completed" | "canceled";

const filters: Filter[] = ["all", "active", "completed", "canceled"];

export default function RidesPage() {
  const { user } = useUser();
  const router = useRouter();
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  const email = user?.primaryEmailAddress?.emailAddress;

  useEffect(() => {
    if (!email) return;

    let cancelled = false;
    (async () => {
      try {
        const data = await fetchAPI<{ data: Ride[] }>(
          `/api/ride?user_email=${encodeURIComponent(email)}`
        );
        if (!cancelled) setRides(sortRides(data.data));
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load rides");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [email]);

  const filteredRides = rides.filter((ride) => {
    const status = getRideStatus(ride);

    if (filter === "active" && !["requested", "accepted", "in_progress"].includes(status)) {
      return false;
    }
    if (filter === "completed" && status !== "completed") return false;
    if (filter === "canceled" && status !== "canceled") return false;

    if (search) {
      const q = search.toLowerCase();
      return (
        ride.origin_address.toLowerCase().includes(q) ||
        ride.destination_address.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-JakartaBold text-2xl text-secondary-900">My Rides</h1>
        <button
          onClick={() => router.push("/ride-history")}
          className="font-JakartaSemiBold text-sm text-primary-500"
        >
          View All
        </button>
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-general-200" />
          <input
            type="text"
            placeholder="Search rides..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-full border border-general-100 bg-white py-2.5 pl-10 pr-4 font-Jakarta text-sm outline-none focus:border-primary-500 dark:bg-general-600"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {filters.map((option) => (
            <button
              key={option}
              onClick={() => setFilter(option)}
              className={`rounded-full px-4 py-2 font-JakartaSemiBold text-sm transition-colors ${
                filter === option
                  ? "bg-primary-500 text-white"
                  : "border border-general-100 bg-white text-secondary-500 hover:border-primary-300 dark:bg-general-600"
              }`}
            >
              {option.charAt(0).toUpperCase() + option.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="mb-4 rounded-xl bg-danger-100 px-3 py-2 font-Jakarta text-sm text-danger-600">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
        </div>
      ) : filteredRides.length === 0 ? (
        <div className="py-12 text-center">
          <Clock className="mx-auto mb-4 h-12 w-12 text-general-200" />
          <p className="font-JakartaSemiBold text-secondary-900">No rides found</p>
          <p className="mt-1 font-Jakarta text-sm text-secondary-500">
            {rides.length === 0
              ? "Book your first ride to get started"
              : "Try a different filter or search"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRides.map((ride) => (
            <RideCard key={ride.ride_id} ride={ride} email={email} />
          ))}
        </div>
      )}
    </div>
  );
}
