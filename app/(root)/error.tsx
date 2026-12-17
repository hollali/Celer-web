"use client";

import { AlertTriangle } from "lucide-react";
import Button from "@/components/ui/button";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-danger-100">
        <AlertTriangle className="h-10 w-10 text-danger-600" />
      </div>
      <h1 className="mb-2 font-JakartaBold text-2xl text-secondary-900">
        Something went wrong
      </h1>
      <p className="mb-8 max-w-md font-Jakarta text-secondary-500">
        {error.message || "An unexpected error occurred. Please try again."}
      </p>
      <Button onClick={reset} size="lg">
        Try Again
      </Button>
    </div>
  );
}
