import type { Ride } from "@/types/type";

export type RideStatus =
  | "requested"
  | "accepted"
  | "arrived"
  | "in_progress"
  | "completed"
  | "canceled";

export const RIDE_STATUS_FLOW: RideStatus[] = [
  "requested",
  "accepted",
  "arrived",
  "in_progress",
  "completed",
];

/** Values accepted by the rides.ride_status check constraint. */
export const RIDE_STATUSES: RideStatus[] = [...RIDE_STATUS_FLOW, "canceled"];

interface StatusMeta {
  label: string;
  badge: string;
  dot: string;
  description: string;
}

export const RIDE_STATUS_META: Record<RideStatus, StatusMeta> = {
  requested: {
    label: "Requested",
    badge: "bg-warning-100 text-warning-600",
    dot: "bg-warning-500",
    description: "Looking for a driver to accept your ride",
  },
  accepted: {
    label: "Accepted",
    badge: "bg-primary-100 text-primary-500",
    dot: "bg-primary-500",
    description: "A driver is on the way to pick you up",
  },
  arrived: {
    label: "Driver Arrived",
    badge: "bg-primary-100 text-primary-500",
    dot: "bg-primary-500",
    description: "Your driver is waiting at the pickup point",
  },
  in_progress: {
    label: "In Progress",
    badge: "bg-primary-100 text-primary-600",
    dot: "bg-primary-600",
    description: "You are on your way to your destination",
  },
  completed: {
    label: "Completed",
    badge: "bg-success-100 text-success-600",
    dot: "bg-success-500",
    description: "You have arrived at your destination",
  },
  canceled: {
    label: "Canceled",
    badge: "bg-danger-100 text-danger-600",
    dot: "bg-danger-500",
    description: "This ride was canceled",
  },
};

function normalizeStatus(value: string | null | undefined): RideStatus | null {
  if (!value) return null;
  if (value === "cancelled") return "canceled"; // legacy spelling
  return (RIDE_STATUSES as string[]).includes(value) ? (value as RideStatus) : null;
}

export function getRideStatus(
  ride: Pick<Ride, "ride_status" | "payment_status">
): RideStatus {
  const fromColumn = normalizeStatus(ride.ride_status);
  if (fromColumn) return fromColumn;

  // Fall back to payment status for rows created before ride_status existed.
  if (ride.payment_status === "paid") return "completed";
  if (ride.payment_status === "canceled" || ride.payment_status === "cancelled") {
    return "canceled";
  }
  return "requested";
}

export function getStatusMeta(status: RideStatus): StatusMeta {
  return RIDE_STATUS_META[status];
}

/** A ride can be paid once it is complete (or a legacy pending ride). */
export function canPayRide(ride: Ride): boolean {
  const status = getRideStatus(ride);
  return (
    ride.payment_status !== "paid" &&
    (status === "completed" || status === "requested")
  );
}

export function canCancelRide(ride: Ride): boolean {
  const status = getRideStatus(ride);
  return status === "requested" || status === "accepted" || status === "arrived";
}
