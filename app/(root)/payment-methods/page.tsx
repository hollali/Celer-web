"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { ArrowLeft, CreditCard, ShieldCheck, Receipt } from "lucide-react";
import { fetchAPI } from "@/lib/fetch";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Ride } from "@/types/type";

export default function PaymentMethodsPage() {
  const { user } = useUser();
  const router = useRouter();
  const [rides, setRides] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const email = user?.primaryEmailAddress?.emailAddress;

  useEffect(() => {
    if (!email) return;

    let cancelled = false;
    (async () => {
      try {
        const data = await fetchAPI<{ data: Ride[] }>(
          `/api/ride?user_email=${encodeURIComponent(email)}`
        );
        if (!cancelled) setRides(data.data.filter((ride) => ride.payment_status === "paid"));
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load receipts");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [email]);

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
        <h1 className="font-JakartaBold text-2xl text-secondary-900">
          Payment Methods
        </h1>
      </div>

      <div className="mb-8 rounded-2xl border border-general-100 bg-white p-5 dark:bg-general-600">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-100">
            <CreditCard className="h-6 w-6 text-primary-500" />
          </div>
          <div className="flex-1">
            <p className="font-JakartaSemiBold text-secondary-900">Paystack</p>
            <p className="font-Jakarta text-sm text-secondary-500">
              Cards, mobile money and bank payments
            </p>
          </div>
          <span className="rounded-full bg-success-100 px-3 py-1 font-JakartaSemiBold text-xs text-success-600">
            Active
          </span>
        </div>
        <p className="mt-4 flex items-start gap-2 font-Jakarta text-xs text-general-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          Card details are entered on Paystack&apos;s secure checkout and never
          touch Celer&apos;s servers.
        </p>
      </div>

      <h2 className="mb-3 font-JakartaSemiBold text-secondary-900">Receipts</h2>

      {error && (
        <p className="mb-4 rounded-xl bg-danger-100 px-3 py-2 font-Jakarta text-sm text-danger-600">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-10">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
        </div>
      ) : rides.length === 0 ? (
        <div className="py-10 text-center">
          <Receipt className="mx-auto mb-3 h-10 w-10 text-general-200" />
          <p className="font-JakartaSemiBold text-secondary-900">No receipts yet</p>
          <p className="mt-1 font-Jakarta text-sm text-secondary-500">
            Paid rides will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {rides.map((ride) => (
            <button
              key={ride.ride_id}
              onClick={() => router.push(`/ride/${ride.ride_id}`)}
              className="flex w-full items-center gap-3 rounded-2xl border border-general-100 bg-white p-4 text-left dark:bg-general-600"
            >
              <Receipt className="h-5 w-5 shrink-0 text-success-500" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-Jakarta text-sm text-secondary-900">
                  {ride.destination_address}
                </p>
                <p className="font-Jakarta text-xs text-general-200">
                  {formatDate(ride.created_at)}
                </p>
              </div>
              <span className="font-JakartaSemiBold text-sm text-secondary-900">
                {formatCurrency(ride.fare_price)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
