"use client";

import { useEffect, useState } from "react";
import { useUser, useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  Clock,
  CreditCard,
  Gift,
  Shield,
  HelpCircle,
  FileText,
  LogOut,
  ChevronRight,
  Star,
  Award,
  Wallet,
  MapPin,
  Sun,
  Bell,
} from "lucide-react";
import { fetchAPI } from "@/lib/fetch";
import { getRideRatings } from "@/lib/storage";
import type { Ride } from "@/types/type";

const menuItems = [
  { icon: Clock, label: "Ride History", href: "/ride-history" },
  { icon: MapPin, label: "Saved Places", href: "/saved-places" },
  { icon: CreditCard, label: "Payment Methods", href: "/payment-methods" },
  { icon: Gift, label: "Promotions", href: "/promotions" },
  { icon: Shield, label: "Safety", href: "/safety" },
  { icon: Bell, label: "Notifications", href: "/notifications" },
  { icon: HelpCircle, label: "Help & Support", href: "/help" },
  { icon: Sun, label: "Appearance", href: "/profile/appearance" },
  { icon: FileText, label: "Legal", href: "/legal" },
];

export default function ProfilePage() {
  const { user } = useUser();
  const { signOut } = useAuth();
  const router = useRouter();

  const [rides, setRides] = useState<Ride[]>([]);
  const [rating, setRating] = useState<number | null>(null);

  const email = user?.primaryEmailAddress?.emailAddress;

  useEffect(() => {
    if (!email) return;

    let cancelled = false;
    fetchAPI<{ data: Ride[] }>(`/api/ride?user_email=${encodeURIComponent(email)}`)
      .then((data) => {
        if (!cancelled) setRides(data.data);
      })
      .catch(() => {
        // Stats simply stay at zero if rides can't be loaded.
      });

    return () => {
      cancelled = true;
    };
  }, [email]);

  useEffect(() => {
    const ratings = Object.values(getRideRatings());
    if (ratings.length > 0) {
      setRating(ratings.reduce((sum, value) => sum + value, 0) / ratings.length);
    }
  }, []);

  const totalSpent = rides
    .filter((ride) => ride.payment_status === "paid")
    .reduce((sum, ride) => sum + Number(ride.fare_price || 0), 0);

  return (
    <div className="mx-auto max-w-2xl p-4 pb-24 md:p-8">
      {/* Profile header */}
      <div className="mb-8 text-center">
        <div className="relative mx-auto mb-4 h-24 w-24">
          <Image
            src={user?.imageUrl || "/placeholder-user.svg"}
            alt="Profile"
            fill
            className="rounded-full object-cover"
          />
        </div>
        <h1 className="font-JakartaBold text-xl text-secondary-900">
          {user?.firstName} {user?.lastName}
        </h1>
        <p className="font-Jakarta text-sm text-secondary-500">
          {user?.primaryEmailAddress?.emailAddress}
        </p>

        <button
          onClick={() => router.push("/edit-profile")}
          className="mt-3 font-JakartaSemiBold text-sm text-primary-500"
        >
          Edit Profile
        </button>
      </div>

      {/* Stats */}
      <div className="mb-8 grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-general-100 bg-white p-4 text-center dark:bg-general-600">
          <Star className="mx-auto mb-1 h-6 w-6 fill-yellow-500 text-yellow-500" />
          <p className="font-JakartaBold text-lg text-secondary-900">
            {rating != null ? rating.toFixed(1) : "–"}
          </p>
          <p className="font-Jakarta text-xs text-secondary-500">Rating</p>
        </div>
        <div className="rounded-2xl border border-general-100 bg-white p-4 text-center dark:bg-general-600">
          <Award className="mx-auto mb-1 h-6 w-6 text-primary-500" />
          <p className="font-JakartaBold text-lg text-secondary-900">{rides.length}</p>
          <p className="font-Jakarta text-xs text-secondary-500">Rides</p>
        </div>
        <div className="rounded-2xl border border-general-100 bg-white p-4 text-center dark:bg-general-600">
          <Wallet className="mx-auto mb-1 h-6 w-6 text-success-500" />
          <p className="font-JakartaBold text-lg text-secondary-900">
            GH₵ {totalSpent.toFixed(0)}
          </p>
          <p className="font-Jakarta text-xs text-secondary-500">Spent</p>
        </div>
      </div>

      {/* Menu */}
      <div className="space-y-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              onClick={() => router.push(item.href)}
              className="flex w-full items-center gap-4 rounded-xl p-4 transition-colors hover:bg-white dark:hover:bg-general-600"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-general-500 dark:bg-general-700">
                <Icon className="h-5 w-5 text-secondary-900" />
              </div>
              <span className="flex-1 text-left font-Jakarta text-sm text-secondary-900">
                {item.label}
              </span>
              <ChevronRight className="h-5 w-5 text-general-200" />
            </button>
          );
        })}
      </div>

      <div className="mt-4 pt-4">
        <button
          onClick={() => signOut({ redirectUrl: "/sign-in" })}
          className="flex w-full items-center gap-4 rounded-xl p-4 transition-colors hover:bg-white dark:hover:bg-general-600"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-danger-100">
            <LogOut className="h-5 w-5 text-danger-600" />
          </div>
          <span className="font-Jakarta text-sm text-danger-600">Sign Out</span>
        </button>
      </div>

      <p className="mt-8 text-center font-Jakarta text-xs text-general-200">
        APP VERSION 1.0.0 &bull; CELER
      </p>
    </div>
  );
}
