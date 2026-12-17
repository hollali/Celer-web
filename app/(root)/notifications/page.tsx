"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bell, MessageSquare, Gift, Shield, Car } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import {
  getNotificationPrefs,
  setNotificationPrefs,
  type NotificationPrefs,
} from "@/lib/storage";

const items: {
  key: keyof NotificationPrefs;
  label: string;
  description: string;
  icon: typeof Bell;
}[] = [
  {
    key: "rideUpdates",
    label: "Ride updates",
    description: "Driver accepted, arriving, and trip status changes",
    icon: Car,
  },
  {
    key: "messages",
    label: "Driver messages",
    description: "New chat messages from your driver",
    icon: MessageSquare,
  },
  {
    key: "promotions",
    label: "Promotions",
    description: "Discounts and promo codes",
    icon: Gift,
  },
  {
    key: "safety",
    label: "Safety alerts",
    description: "Important safety and account notices",
    icon: Shield,
  },
];

export default function NotificationsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);

  useEffect(() => {
    setPrefs(getNotificationPrefs());
  }, []);

  const toggle = (key: keyof NotificationPrefs) => {
    if (!prefs) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setNotificationPrefs(next);
    showToast("Notification preferences saved.", "success");
  };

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
        <h1 className="font-JakartaBold text-2xl text-secondary-900">Notifications</h1>
      </div>

      <div className="space-y-2">
        {items.map((item) => {
          const Icon = item.icon;
          const enabled = prefs?.[item.key] ?? false;
          return (
            <div
              key={item.key}
              className="flex items-center gap-4 rounded-2xl border border-general-100 bg-white p-4 dark:bg-general-600"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-general-500 dark:bg-general-700">
                <Icon className="h-5 w-5 text-secondary-900" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-JakartaSemiBold text-secondary-900">{item.label}</p>
                <p className="font-Jakarta text-xs text-secondary-500">
                  {item.description}
                </p>
              </div>
              <button
                role="switch"
                aria-checked={enabled}
                aria-label={item.label}
                onClick={() => toggle(item.key)}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  enabled ? "bg-primary-500" : "bg-general-300"
                }`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
                    enabled ? "left-6" : "left-1"
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>

      <p className="mt-6 text-center font-Jakarta text-xs text-general-200">
        Preferences are saved on this device.
      </p>
    </div>
  );
}
