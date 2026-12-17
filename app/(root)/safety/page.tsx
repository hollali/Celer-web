"use client";

import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Shield,
  Phone,
  Users,
  AlertTriangle,
  ChevronRight,
  Share2,
  CheckCircle,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useLocationStore } from "@/store";

const emergencyNumbers = [
  { label: "Emergency", number: "112" },
  { label: "Police", number: "191" },
  { label: "Ambulance", number: "193" },
  { label: "Fire", number: "192" },
];

const tips = [
  "Verify the driver's name, photo, and car before getting in.",
  "Share your trip with a trusted contact.",
  "Sit in the back seat when riding alone.",
  "Trust your instincts: cancel if something feels wrong.",
];

export default function SafetyPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { userAddress, userLatitude, userLongitude } = useLocationStore();

  const handleShare = async () => {
    const where = userAddress || "a Celer ride";
    const coords =
      userLatitude != null && userLongitude != null
        ? ` Location: https://www.openstreetmap.org/?mlat=${userLatitude}&mlon=${userLongitude}#map=16/${userLatitude}/${userLongitude}`
        : "";
    const message = `I'm on ${where} with Celer.${coords}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: "My Celer ride", text: message });
      } else {
        await navigator.clipboard.writeText(message);
        showToast("Ride details copied to clipboard.", "success");
      }
    } catch {
      // Share sheet dismissed.
    }
  };

  const actions = [
    {
      icon: Users,
      title: "Trusted Contacts",
      description: "People you can share your ride with",
      color: "text-primary-500 bg-primary-100",
      onClick: () => router.push("/safety/contacts"),
    },
    {
      icon: Share2,
      title: "Share My Ride",
      description: "Send your live location to a contact",
      color: "text-success-500 bg-success-100",
      onClick: handleShare,
    },
    {
      icon: AlertTriangle,
      title: "Safety Alerts",
      description: "Manage safety notifications",
      color: "text-warning-500 bg-warning-100",
      onClick: () => router.push("/notifications"),
    },
  ];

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
        <h1 className="font-JakartaBold text-2xl text-secondary-900">Safety</h1>
      </div>

      {/* Emergency */}
      <div className="mb-6 rounded-2xl border border-danger-200 bg-danger-100 p-4">
        <div className="mb-3 flex items-center gap-3">
          <Phone className="h-6 w-6 text-danger-600" />
          <div>
            <p className="font-JakartaBold text-danger-700">Emergency SOS</p>
            <p className="font-Jakarta text-xs text-danger-600">
              Tap a number to call for help
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {emergencyNumbers.map((item) => (
            <a
              key={item.number}
              href={`tel:${item.number}`}
              className="flex items-center justify-between rounded-xl bg-white px-3 py-2 font-JakartaSemiBold text-sm text-danger-600 dark:bg-general-600"
            >
              {item.label}
              <span className="font-JakartaBold">{item.number}</span>
            </a>
          ))}
        </div>
      </div>

      <div className="mb-6 space-y-1">
        {actions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.title}
              onClick={item.onClick}
              className="flex w-full items-center gap-4 rounded-xl p-4 text-left transition-colors hover:bg-white dark:hover:bg-general-600"
            >
              <div className={`flex h-12 w-12 items-center justify-center rounded-full ${item.color}`}>
                <Icon className="h-6 w-6" />
              </div>
              <div className="flex-1">
                <h3 className="font-JakartaSemiBold text-secondary-900">{item.title}</h3>
                <p className="font-Jakarta text-sm text-secondary-500">
                  {item.description}
                </p>
              </div>
              <ChevronRight className="h-5 w-5 text-general-200" />
            </button>
          );
        })}
      </div>

      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-general-100 bg-white p-4 dark:bg-general-600">
        <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-success-500" />
        <div>
          <p className="font-JakartaSemiBold text-secondary-900">Driver Verification</p>
          <p className="font-Jakarta text-sm text-secondary-500">
            Every Celer driver is identity-checked, and their vehicle details are
            shown before you book.
          </p>
        </div>
      </div>

      <h2 className="mb-3 flex items-center gap-2 font-JakartaSemiBold text-secondary-900">
        <Shield className="h-4 w-4 text-primary-500" />
        Safety tips
      </h2>
      <ul className="space-y-2">
        {tips.map((tip) => (
          <li
            key={tip}
            className="flex items-start gap-2 rounded-xl bg-white p-3 font-Jakarta text-sm text-secondary-500 dark:bg-general-600"
          >
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-500" />
            {tip}
          </li>
        ))}
      </ul>
    </div>
  );
}
