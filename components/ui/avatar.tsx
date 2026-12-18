"use client";

import { useState } from "react";

interface AvatarProps {
  src?: string | null;
  alt: string;
  size?: number;
  className?: string;
  fallback?: string;
}

/**
 * Avatar that tolerates arbitrary remote image hosts and broken URLs.
 * next/image throws for unconfigured hostnames, so plain <img> is used here.
 */
export default function Avatar({
  src,
  alt,
  size = 48,
  className = "",
  fallback,
}: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initial = (fallback ?? alt).trim().charAt(0).toUpperCase() || "?";
  const style = { width: size, height: size };

  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        width={size}
        height={size}
        onError={() => setFailed(true)}
        className={`shrink-0 rounded-full object-cover ${className}`}
        style={style}
      />
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-primary-100 font-JakartaBold text-primary-500 ${className}`}
      style={{ ...style, fontSize: Math.max(12, Math.round(size / 2.8)) }}
      aria-label={alt}
      role="img"
    >
      {initial}
    </div>
  );
}
