import Link from "next/link";
import { MapPinOff } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-general-500 px-6 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary-100">
        <MapPinOff className="h-10 w-10 text-primary-500" />
      </div>
      <h1 className="mb-2 font-JakartaBold text-2xl text-secondary-900">
        Page not found
      </h1>
      <p className="mb-8 max-w-sm font-Jakarta text-secondary-500">
        Looks like you took a wrong turn. The page you are looking for does not
        exist.
      </p>
      <Link
        href="/home"
        className="rounded-full bg-primary-500 px-8 py-4 font-JakartaSemiBold text-white transition-colors hover:bg-primary-600"
      >
        Back to Home
      </Link>
    </div>
  );
}
