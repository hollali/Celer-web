"use client";

import { useRef, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, User, Mail, Phone, Camera } from "lucide-react";
import Button from "@/components/ui/button";
import InputField from "@/components/ui/input-field";
import { useToast } from "@/components/ui/toast";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function EditProfilePage() {
  const { user } = useUser();
  const router = useRouter();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const metadata = (user?.unsafeMetadata ?? {}) as { phone?: string };

  const [name, setName] = useState(
    `${user?.firstName || ""} ${user?.lastName || ""}`.trim()
  );
  const [phone, setPhone] = useState(metadata.phone || "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const handleAvatarChange = async (file: File | undefined) => {
    if (!file || !user) return;

    if (!file.type.startsWith("image/")) {
      showToast("Please choose an image file.", "error");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      showToast("Image must be smaller than 5 MB.", "error");
      return;
    }

    setUploading(true);
    try {
      await user.setProfileImage({ file });
      showToast("Profile photo updated.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not upload the photo",
        "error"
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setError("");

    try {
      const parts = name.trim().split(/\s+/);
      await user.update({
        firstName: parts[0] || "",
        lastName: parts.slice(1).join(" "),
        unsafeMetadata: { ...user.unsafeMetadata, phone: phone.trim() },
      });
      showToast("Profile saved.", "success");
      router.back();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not save your profile";
      setError(message);
      showToast(message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg p-4 md:p-8">
      <div className="mb-8 flex items-center gap-4">
        <button
          onClick={() => router.back()}
          className="rounded-full p-2 hover:bg-general-500 dark:hover:bg-general-700"
          aria-label="Back"
        >
          <ArrowLeft className="h-6 w-6 text-secondary-900" />
        </button>
        <h1 className="font-JakartaBold text-2xl text-secondary-900">Edit Profile</h1>
      </div>

      <div className="mb-8 text-center">
        <div className="group relative mx-auto mb-4 h-24 w-24">
          <Image
            src={user?.imageUrl || "/placeholder-user.svg"}
            alt="Profile"
            fill
            className="rounded-full object-cover"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 disabled:opacity-100"
            aria-label="Change profile photo"
          >
            {uploading ? (
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent" />
            ) : (
              <Camera className="h-6 w-6 text-white" />
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleAvatarChange(e.target.files?.[0])}
          />
        </div>
        <p className="font-Jakarta text-xs text-general-200">
          Tap the photo to change it
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <InputField
          label="Full Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          icon={<User className="h-5 w-5" />}
        />
        <InputField
          label="Email"
          type="email"
          value={user?.primaryEmailAddress?.emailAddress || ""}
          readOnly
          icon={<Mail className="h-5 w-5" />}
          className="cursor-not-allowed opacity-70"
        />
        <p className="-mt-2 font-Jakarta text-xs text-general-200">
          Email changes are managed through your Clerk account for security.
        </p>
        <InputField
          label="Phone"
          placeholder="Add phone number"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          icon={<Phone className="h-5 w-5" />}
        />

        <div className="pt-4">
          {error && (
            <p className="mb-3 text-center font-Jakarta text-sm text-danger-600">
              {error}
            </p>
          )}
          <Button type="submit" loading={saving} className="w-full" size="lg">
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
