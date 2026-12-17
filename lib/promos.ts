export interface Promo {
  code: string;
  title: string;
  description: string;
  /** Percentage off the fare, e.g. 20 for 20%. */
  percentOff?: number;
  /** Flat amount off the fare in GH₵. */
  amountOff?: number;
  /** Cap for percentage discounts in GH₵. */
  maxDiscount?: number;
  expires?: string;
  active: boolean;
}

export const PROMOS: Promo[] = [
  {
    code: "CELERFIRST",
    title: "First Ride Free",
    description: "Get up to GH₵ 20 off your first ride",
    amountOff: 20,
    expires: "Expires in 30 days",
    active: true,
  },
  {
    code: "WEEKEND20",
    title: "Weekend Special",
    description: "20% off all weekend rides",
    percentOff: 20,
    maxDiscount: 15,
    expires: "Expires in 7 days",
    active: true,
  },
  {
    code: "REFER50",
    title: "Refer a Friend",
    description: "GH₵ 50 off when a friend joins Celer",
    amountOff: 50,
    expires: "No expiry",
    active: true,
  },
];

export const EXPIRED_PROMOS: Promo[] = [
  {
    code: "NEWYEAR25",
    title: "New Year Bonus",
    description: "GH₵ 25 off your ride",
    amountOff: 25,
    expires: "Expired",
    active: false,
  },
];

export function findPromo(code: string): Promo | undefined {
  return [...PROMOS, ...EXPIRED_PROMOS].find(
    (promo) => promo.code.toUpperCase() === code.trim().toUpperCase()
  );
}

export function calculateDiscount(promo: Promo | undefined, fare: number): number {
  if (!promo || !promo.active || fare <= 0) return 0;

  let discount = 0;
  if (promo.percentOff) {
    discount = (fare * promo.percentOff) / 100;
    if (promo.maxDiscount) discount = Math.min(discount, promo.maxDiscount);
  }
  if (promo.amountOff) {
    discount += promo.amountOff;
  }

  return Math.min(Math.round(discount * 100) / 100, fare);
}
