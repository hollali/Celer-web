"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import {
  ArrowLeft,
  MapPin,
  CreditCard,
  MessageSquare,
  XCircle,
  Star,
  Clock,
  Download,
} from "lucide-react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { fetchAPI } from "@/lib/fetch";
import { formatCurrency, formatDate, formatTime } from "@/lib/utils";
import {
  RIDE_STATUS_FLOW,
  canCancelRide,
  canPayRide,
  getRideStatus,
  getStatusMeta,
} from "@/lib/ride-status";
import { getRideRatings, setRideRating } from "@/lib/storage";
import type { Ride } from "@/types/type";

export default function RideDetailPage() {
  const params = useParams<{ rideId: string }>();
  const rideId = Number(params?.rideId);
  const router = useRouter();
  const { user } = useUser();
  const { showToast } = useToast();
  const email = user?.primaryEmailAddress?.emailAddress;

  const [ride, setRide] = useState<Ride | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(false);
  const [rating, setRating] = useState(0);

  const loadRide = useCallback(async () => {
    if (!rideId || !email) return;
    const data = await fetchAPI<{ data: Ride | null }>(
      `/api/ride?ride_id=${rideId}&user_email=${encodeURIComponent(email)}`
    );
    setRide(data.data);
    return data.data;
  }, [rideId, email]);

  useEffect(() => {
    if (!rideId || !email) return;

    let cancelled = false;
    (async () => {
      try {
        const data = await loadRide();
        if (!cancelled && !data) setError("Ride not found");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load ride");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [rideId, email, loadRide]);

  /* Poll while the ride is still active so driver updates show up live. */
  useEffect(() => {
    if (!ride) return;
    const status = getRideStatus(ride);
    if (!["requested", "accepted", "in_progress"].includes(status)) return;

    const interval = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      loadRide().catch(() => {
        // Keep the last known ride if a poll fails.
      });
    }, 15000);

    return () => clearInterval(interval);
  }, [ride, loadRide]);

  useEffect(() => {
    if (rideId) setRating(getRideRatings()[rideId] ?? 0);
  }, [rideId]);

  const updateStatus = async (status: string) => {
    if (!ride) return;
    setUpdating(true);
    setError("");
    try {
      const data = await fetchAPI<{ data: Ride }>("/api/ride", {
        method: "PATCH",
        body: JSON.stringify({ ride_id: ride.ride_id, status }),
      });
      setRide((prev) => (prev ? { ...prev, ...data.data } : data.data));
      showToast("Ride canceled.", "info");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not update ride";
      setError(message);
      showToast(message, "error");
    } finally {
      setUpdating(false);
    }
  };

  const handleRate = (value: number) => {
    setRating(value);
    setRideRating(rideId, value);
    showToast(`Thanks for rating ${value}/5!`, "success");
  };

  const handleDownloadReceipt = () => {
    if (!ride) return;

    const lines = [
      "CELER RIDE RECEIPT",
      "==================",
      `Ride #: ${ride.ride_id}`,
      `Date: ${formatDate(ride.created_at)}`,
      `From: ${ride.origin_address}`,
      `To: ${ride.destination_address}`,
      ride.driver
        ? `Driver: ${ride.driver.first_name} ${ride.driver.last_name}`
        : "",
      `Fare: ${formatCurrency(ride.fare_price)}`,
      `Payment: ${ride.payment_status}`,
      `Status: ${getStatusMeta(getRideStatus(ride)).label}`,
      "",
      "Thanks for riding with Celer!",
    ].filter(Boolean);

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `celer-receipt-${ride.ride_id}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20" role="status" aria-label="Loading ride">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
      </div>
    );
  }

  if (!ride) {
    return (
      <div className="mx-auto max-w-2xl p-4 py-20 text-center md:p-8">
        <p className="font-JakartaSemiBold text-secondary-900">
          {error || "Ride not found"}
        </p>
        <Button onClick={() => router.push("/rides")} className="mt-6">
          Back to My Rides
        </Button>
      </div>
    );
  }

  const status = getRideStatus(ride);
  const meta = getStatusMeta(status);
  const flowIndex = RIDE_STATUS_FLOW.indexOf(status);

  return (
    <div className="mx-auto max-w-2xl p-4 md:p-8">
      <div className="mb-6 flex items-center gap-4">
        <button
          onClick={() => router.back()}
          className="rounded-full p-2 hover:bg-general-500 dark:hover:bg-general-700"
          aria-label="Back"
        >
          <ArrowLeft className="h-6 w-6 text-secondary-900" />
        </button>
        <h1 className="font-JakartaBold text-2xl text-secondary-900">Ride Details</h1>
        <span
          className={`ml-auto rounded-full px-3 py-1 font-JakartaSemiBold text-xs ${meta.badge}`}
        >
          {meta.label}
        </span>
      </div>

      {error && (
        <p className="mb-4 rounded-xl bg-danger-100 px-3 py-2 font-Jakarta text-sm text-danger-600">
          {error}
        </p>
      )}

      {/* Status timeline */}
      {status !== "canceled" && (
        <div className="mb-6 rounded-2xl border border-general-100 bg-white p-4 dark:bg-general-600">
          <p className="mb-4 font-Jakarta text-sm text-secondary-500">
            {meta.description}
          </p>
          <div className="flex items-center">
            {RIDE_STATUS_FLOW.map((step, index) => {
              const done = index <= flowIndex;
              return (
                <div key={step} className="flex flex-1 items-center last:flex-none">
                  <div className="flex flex-col items-center gap-1">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-JakartaBold ${
                        done
                          ? "bg-primary-500 text-white"
                          : "bg-general-500 text-general-200 dark:bg-general-700"
                      }`}
                    >
                      {index + 1}
                    </div>
                    <span className="hidden font-Jakarta text-[10px] text-secondary-500 sm:block">
                      {getStatusMeta(step).label}
                    </span>
                  </div>
                  {index < RIDE_STATUS_FLOW.length - 1 && (
                    <div
                      className={`mx-1 h-0.5 flex-1 ${
                        index < flowIndex ? "bg-primary-500" : "bg-general-300"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Route */}
      <div className="mb-4 rounded-2xl border border-general-100 bg-white p-4 dark:bg-general-600">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-primary-500" />
            <p className="font-Jakarta text-sm text-secondary-900">
              {ride.origin_address}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex h-4 w-4 shrink-0 items-center justify-center">
              <div className="h-2 w-2 rounded-full bg-danger-500" />
            </div>
            <p className="font-Jakarta text-sm text-secondary-900">
              {ride.destination_address}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-general-100 pt-3">
          <div className="flex items-center gap-4 font-Jakarta text-xs text-general-200">
            <span>{formatDate(ride.created_at)}</span>
            {Number(ride.ride_time) > 0 && (
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {formatTime(Number(ride.ride_time))}
              </span>
            )}
          </div>
          <div className="text-right">
            <span className="block font-JakartaBold text-lg text-secondary-900">
              {formatCurrency(ride.fare_price)}
            </span>
            <span className="font-Jakarta text-[10px] uppercase tracking-wide text-general-200">
              {ride.payment_status}
            </span>
          </div>
        </div>
      </div>

      {/* Driver */}
      {ride.driver && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-general-100 bg-white p-4 dark:bg-general-600">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-100 font-JakartaBold text-primary-500">
            {ride.driver.first_name?.[0] ?? "D"}
          </div>
          <div className="flex-1">
            <p className="font-JakartaSemiBold text-secondary-900">
              {ride.driver.first_name} {ride.driver.last_name}
            </p>
            <p className="font-Jakarta text-xs text-secondary-500">Your driver</p>
          </div>
          {status !== "canceled" && (
            <button
              onClick={() => router.push(`/chat/${ride.ride_id}`)}
              className="flex items-center gap-1 rounded-full bg-primary-100 px-3 py-2 font-JakartaSemiBold text-xs text-primary-500"
            >
              <MessageSquare className="h-4 w-4" />
              Chat
            </button>
          )}
        </div>
      )}

      {/* Rate a completed ride */}
      {status === "completed" && (
        <div className="mb-4 rounded-2xl border border-general-100 bg-white p-4 dark:bg-general-600">
          <p className="mb-2 font-JakartaSemiBold text-secondary-900">
            Rate your driver
          </p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                onClick={() => handleRate(value)}
                aria-label={`Rate ${value} stars`}
              >
                <Star
                  className={`h-7 w-7 ${
                    value <= rating
                      ? "fill-yellow-500 text-yellow-500"
                      : "text-general-300"
                  }`}
                />
              </button>
            ))}
          </div>
          {rating > 0 && (
            <p className="mt-1 font-Jakarta text-xs text-secondary-500">
              Thanks! You rated this ride {rating}/5.
            </p>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="space-y-3">
        {canPayRide(ride) && (
          <Button
            onClick={() =>
              router.push(
                `/payment?ride_id=${ride.ride_id}&amount=${ride.fare_price}&email=${email}`
              )
            }
            className="w-full"
            size="lg"
            iconLeft={<CreditCard className="h-5 w-5" />}
          >
            Pay Now
          </Button>
        )}

        {canCancelRide(ride) && (
          <Button
            onClick={() => updateStatus("canceled")}
            loading={updating}
            variant="outline"
            className="w-full"
            size="lg"
            iconLeft={<XCircle className="h-5 w-5" />}
          >
            Cancel Ride
          </Button>
        )}

        <Button
          onClick={handleDownloadReceipt}
          variant="outline"
          className="w-full"
          size="lg"
          iconLeft={<Download className="h-5 w-5" />}
        >
          Download Receipt
        </Button>
      </div>
    </div>
  );
}
