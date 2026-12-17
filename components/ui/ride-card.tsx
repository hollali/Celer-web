"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, CreditCard, MapPin, MessageSquare, ChevronRight } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { canPayRide, getRideStatus, getStatusMeta } from "@/lib/ride-status";
import type { Ride } from "@/types/type";

interface RideCardProps {
  ride: Ride;
  email?: string;
}

export default function RideCard({ ride, email }: RideCardProps) {
  const router = useRouter();
  const status = getRideStatus(ride);
  const meta = getStatusMeta(status);

  return (
    <div className="rounded-2xl border border-general-100 bg-white dark:bg-general-600 p-4 transition-shadow hover:shadow-sm">
      <Link href={`/ride/${ride.ride_id}`} className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-primary-500" />
            <p className="truncate font-Jakarta text-sm text-secondary-900">
              {ride.origin_address}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex h-4 w-4 shrink-0 items-center justify-center">
              <div className="h-2 w-2 rounded-full bg-danger-500" />
            </div>
            <p className="truncate font-Jakarta text-sm text-secondary-900">
              {ride.destination_address}
            </p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 font-JakartaSemiBold text-xs ${meta.badge}`}
        >
          {meta.label}
        </span>
      </Link>

      <div className="mt-3 flex items-center justify-between border-t border-general-100 pt-3 text-sm">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1 font-Jakarta text-general-200">
            <Clock className="h-3 w-3" />
            {formatDate(ride.created_at)}
          </span>
          <span className="font-JakartaSemiBold text-secondary-900">
            {formatCurrency(ride.fare_price)}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {canPayRide(ride) && email && (
            <button
              onClick={() =>
                router.push(
                  `/payment?ride_id=${ride.ride_id}&amount=${ride.fare_price}&email=${encodeURIComponent(email)}`
                )
              }
              className="flex items-center gap-1 font-JakartaSemiBold text-primary-500 hover:text-primary-600"
            >
              <CreditCard className="h-4 w-4" />
              Pay
            </button>
          )}
          {status !== "canceled" && (
            <button
              onClick={() => router.push(`/chat/${ride.ride_id}`)}
              className="flex items-center gap-1 font-JakartaSemiBold text-secondary-500 hover:text-secondary-900"
              aria-label="Message driver"
            >
              <MessageSquare className="h-4 w-4" />
            </button>
          )}
          <Link href={`/ride/${ride.ride_id}`} aria-label="Ride details">
            <ChevronRight className="h-4 w-4 text-general-200" />
          </Link>
        </div>
      </div>
    </div>
  );
}
