"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Phone, Share2, Trash2, UserPlus } from "lucide-react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useLocationStore } from "@/store";
import {
  addTrustedContact,
  getTrustedContacts,
  removeTrustedContact,
  type TrustedContact,
} from "@/lib/storage";

export default function TrustedContactsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { userAddress, userLatitude, userLongitude } = useLocationStore();

  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    setContacts(getTrustedContacts());
  }, []);

  const handleAdd = () => {
    if (!name.trim() || !phone.trim()) {
      showToast("Enter a name and phone number.", "error");
      return;
    }
    setContacts(addTrustedContact({ name: name.trim(), phone: phone.trim() }));
    setName("");
    setPhone("");
    showToast("Trusted contact added.", "success");
  };

  const handleRemove = (id: string) => {
    setContacts(removeTrustedContact(id));
    showToast("Trusted contact removed.", "info");
  };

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
      // User dismissed the share sheet.
    }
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
        <h1 className="font-JakartaBold text-2xl text-secondary-900">Trusted Contacts</h1>
      </div>

      <div className="mb-8 space-y-3 rounded-2xl border border-general-100 bg-white p-4 dark:bg-general-600">
        <p className="font-JakartaSemiBold text-secondary-900">Add a contact</p>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          className="w-full rounded-full border border-general-100 bg-general-500 px-4 py-2.5 font-Jakarta text-sm text-secondary-900 outline-none focus:border-primary-500 dark:bg-general-700"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone number"
          inputMode="tel"
          className="w-full rounded-full border border-general-100 bg-general-500 px-4 py-2.5 font-Jakarta text-sm text-secondary-900 outline-none focus:border-primary-500 dark:bg-general-700"
        />
        <Button onClick={handleAdd} className="w-full" iconLeft={<UserPlus className="h-4 w-4" />}>
          Add Contact
        </Button>
      </div>

      <Button
        variant="outline"
        onClick={handleShare}
        className="mb-8 w-full"
        iconLeft={<Share2 className="h-4 w-4" />}
      >
        Share My Ride
      </Button>

      {contacts.length === 0 ? (
        <p className="py-8 text-center font-Jakarta text-sm text-secondary-500">
          No trusted contacts yet. Add someone you can share your ride with.
        </p>
      ) : (
        <div className="space-y-2">
          {contacts.map((contact) => (
            <div
              key={contact.id}
              className="flex items-center gap-3 rounded-2xl border border-general-100 bg-white p-3 dark:bg-general-600"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-100 font-JakartaBold text-primary-500">
                {contact.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-JakartaSemiBold text-secondary-900">{contact.name}</p>
                <p className="font-Jakarta text-xs text-secondary-500">{contact.phone}</p>
              </div>
              <a
                href={`tel:${contact.phone}`}
                className="rounded-full bg-primary-100 p-2 text-primary-500"
                aria-label={`Call ${contact.name}`}
              >
                <Phone className="h-4 w-4" />
              </a>
              <button
                onClick={() => handleRemove(contact.id)}
                className="p-2 text-danger-500"
                aria-label={`Remove ${contact.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
