"use client";

import { useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";

/**
 * Keeps the Neon `users` table in sync with the signed-in Clerk user.
 * Renders nothing; runs once per user/profile change.
 */
export default function UserSync() {
  const { isLoaded, isSignedIn, user } = useUser();
  const synced = useRef<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user) return;

    const email = user.primaryEmailAddress?.emailAddress;
    if (!email) return;

    const name = user.fullName || user.firstName || email.split("@")[0];
    const key = `${user.id}:${email}:${name}`;
    if (synced.current === key) return;
    synced.current = key;

    fetch("/api/user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, clerkId: user.id }),
    }).catch(() => {
      // Allow a retry on the next render if the network request failed.
      synced.current = null;
    });
  }, [isLoaded, isSignedIn, user]);

  return null;
}
