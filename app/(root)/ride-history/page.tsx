"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { ArrowLeft, Clock, Search } from "lucide-react";
import { fetchAPI } from "@/lib/fetch";
import { sortRides } from "@/lib/utils";
import RideCard from "@/components/ui/ride-card";
import type { Ride } from "@/types/type";

export default function RideHistoryPage() {
  const { user } = useUser();
  const router = useRouter();
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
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
          setError(err instanceof Error ? err.message : "Could not load ride history");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [email]);

  const filtered = rides.filter((ride) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      ride.origin_address.toLowerCase().includes(q) ||
      ride.destination_address.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-8">
      <div className="mb-6 flex items-center gap-4">
        <button
          onClick={() => router.back()}
          className="rounded-full p-2 hover:bg-general-500 dark:hover:bg-general-700"
          aria-label="Back"
        >
          <ArrowLeft className="h-6 w-6 text-secondary-900" />
        </button>
        <h1 className="font-JakartaBold text-2xl text-secondary-900">Ride History</h1>
      </div>

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-general-200" />
        <input
          type="text"
          placeholder="Search by location..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-full border border-general-100 bg-white py-2.5 pl-10 pr-4 font-Jakarta text-sm outline-none focus:border-primary-500 dark:bg-general-600"
        />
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
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center">
          <Clock className="mx-auto mb-4 h-12 w-12 text-general-200" />
          <p className="font-JakartaSemiBold text-secondary-900">No ride history</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((ride) => (
            <RideCard key={ride.ride_id} ride={ride} email={email} />
          ))}
        </div>
      )}
    </div>
  );
}
