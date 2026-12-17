"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import Button from "@/components/ui/button";
import { fetchAPI } from "@/lib/fetch";
import type { PaystackVerification } from "@/types/type";

function CallbackContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const reference = searchParams.get("reference") || searchParams.get("trxref");
  const rideIdParam = searchParams.get("ride_id");
  const [state, setState] = useState<"verifying" | "success" | "error">("verifying");
  const [message, setMessage] = useState("Verifying your payment...");

  useEffect(() => {
    if (!reference) {
      setState("error");
      setMessage("No payment reference was provided.");
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const verifyData = await fetchAPI<PaystackVerification>("/api/paystack", {
          method: "POST",
          body: JSON.stringify({
            action: "verify",
            reference,
            ride_id: rideIdParam ? parseInt(rideIdParam) : undefined,
          }),
        });

        if (cancelled) return;

        if (!verifyData.verified) {
          setState("error");
          setMessage("Payment could not be verified.");
          return;
        }

        if (rideIdParam) {
          await fetchAPI("/api/ride", {
            method: "PATCH",
            body: JSON.stringify({
              ride_id: parseInt(rideIdParam),
              payment_status: "paid",
            }),
          });
        }

        if (!cancelled) {
          setState("success");
          setMessage(
            `Payment of GH₵ ${verifyData.amount.toFixed(2)} confirmed.`
          );
        }
      } catch (err) {
        if (!cancelled) {
          setState("error");
          setMessage(
            err instanceof Error ? err.message : "Payment verification failed."
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [reference, rideIdParam]);

  return (
    <div className="max-w-md mx-auto p-4 md:p-8 text-center py-16">
      {state === "verifying" && (
        <>
          <Loader2 className="h-16 w-16 animate-spin text-primary-500 mx-auto mb-6" />
          <h1 className="font-JakartaBold text-xl text-secondary-900 mb-2">
            Verifying Payment
          </h1>
          <p className="font-Jakarta text-secondary-500">{message}</p>
        </>
      )}

      {state === "success" && (
        <>
          <div className="w-20 h-20 rounded-full bg-success-100 flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="h-10 w-10 text-success-500" />
          </div>
          <h1 className="font-JakartaBold text-xl text-secondary-900 mb-2">
            Payment Successful
          </h1>
          <p className="font-Jakarta text-secondary-500 mb-8">{message}</p>
          <Button onClick={() => router.push("/rides")} className="w-full" size="lg">
            View My Rides
          </Button>
        </>
      )}

      {state === "error" && (
        <>
          <div className="w-20 h-20 rounded-full bg-danger-100 flex items-center justify-center mx-auto mb-6">
            <XCircle className="h-10 w-10 text-danger-600" />
          </div>
          <h1 className="font-JakartaBold text-xl text-secondary-900 mb-2">
            Payment Failed
          </h1>
          <p className="font-Jakarta text-secondary-500 mb-8">{message}</p>
          <Button
            onClick={() => router.push("/rides")}
            variant="outline"
            className="w-full"
            size="lg"
          >
            Back to My Rides
          </Button>
        </>
      )}
    </div>
  );
}

export default function PaymentCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
        </div>
      }
    >
      <CallbackContent />
    </Suspense>
  );
}
