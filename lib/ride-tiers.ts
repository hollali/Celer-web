export type RideTierId = "economy" | "comfort" | "xl";

export interface RideTier {
  id: RideTierId;
  label: string;
  description: string;
  /** Multiplier applied to the base driver fare. */
  multiplier: number;
  /** Minimum seats the vehicle must have. */
  minSeats: number;
}

export const RIDE_TIERS: RideTier[] = [
  {
    id: "economy",
    label: "Economy",
    description: "Everyday rides at the lowest fare",
    multiplier: 1,
    minSeats: 1,
  },
  {
    id: "comfort",
    label: "Comfort",
    description: "Newer cars with extra legroom",
    multiplier: 1.3,
    minSeats: 4,
  },
  {
    id: "xl",
    label: "XL",
    description: "Larger vehicles for groups",
    multiplier: 1.6,
    minSeats: 6,
  },
];

export function getRideTier(id: RideTierId): RideTier {
  return RIDE_TIERS.find((tier) => tier.id === id) ?? RIDE_TIERS[0];
}
