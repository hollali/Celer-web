"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowLeft, CreditCard, CheckCircle, XCircle, Loader2 } from "lucide-react";
import Button from "@/components/ui/button";
import { fetchAPI } from "@/lib/fetch";
import type { PaystackResponse, PaystackVerification, Ride } from "@/types/type";

const PAYSTACK_SCRIPT = "https://js.paystack.co/v1/inline.js";

interface PaystackHandler {
  openIframe: () => void;
}

interface PaystackWindow extends Window {
  PaystackPop?: {
    setup: (options: Record<string, unknown>) => PaystackHandler;
  };
}

function PaymentContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const rideId = searchParams.get("ride_id");
  const email = searchParams.get("email");

  const [amount, setAmount] = useState(searchParams.get("amount") || "");
  const [loading, setLoading] = useState(false);
  const [paystackReady, setPaystackReady] = useState(false);
  const [alreadyPaid, setAlreadyPaid] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  // Prefer the fare stored on the ride over the amount in the URL.
  useEffect(() => {
    if (!rideId || !email) return;
    fetchAPI<{ data: Ride | null }>(
      `/api/ride?ride_id=${rideId}&user_email=${encodeURIComponent(email)}`
    )
      .then((res) => {
        if (res.data) {
          setAmount(String(res.data.fare_price));
          if (res.data.payment_status === "paid") setAlreadyPaid(true);
        }
      })
      .catch(() => {
        // Keep the amount from the query string if the lookup fails.
      });
  }, [rideId, email]);

  useEffect(() => {
    const win = window as PaystackWindow;
    if (win.PaystackPop) {
      setPaystackReady(true);
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${PAYSTACK_SCRIPT}"]`
    );
    if (existing) {
      const onLoad = () => setPaystackReady(true);
      existing.addEventListener("load", onLoad);
      return () => existing.removeEventListener("load", onLoad);
    }

    const script = document.createElement("script");
    script.src = PAYSTACK_SCRIPT;
    script.async = true;
    script.onload = () => setPaystackReady(true);
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, []);

  const handlePaystackPayment = async () => {
    if (!amount || !email || !rideId) return;

    const win = window as PaystackWindow;
    if (!paystackReady || !win.PaystackPop) {
      setMessage("Payment is still loading. Please try again in a moment.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const initData = await fetchAPI<PaystackResponse>("/api/paystack", {
        method: "POST",
        body: JSON.stringify({
          action: "initialize",
          amount: parseFloat(amount),
          email,
          rideData: { ride_id: parseInt(rideId) },
        }),
      });

      const paystackPublicKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;
      if (!paystackPublicKey) {
        setMessage("Paystack is not configured");
        setLoading(false);
        return;
      }

      const handler = win.PaystackPop.setup({
        key: paystackPublicKey,
        email,
        amount: Math.round(parseFloat(amount) * 100),
        ref: initData.reference,
        onClose: () => {
          setLoading(false);
          setMessage("Payment cancelled");
        },
        callback: async (response: { status: string; reference: string }) => {
          if (response.status === "success") {
            try {
              const verifyData = await fetchAPI<PaystackVerification>("/api/paystack", {
                method: "POST",
                body: JSON.stringify({
                  action: "verify",
                  reference: response.reference,
                  ride_id: parseInt(rideId),
                }),
              });

              if (!verifyData.verified) {
                setStatus("error");
                setMessage("Payment could not be verified");
                setLoading(false);
                return;
              }

              await fetchAPI("/api/ride", {
                method: "PATCH",
                body: JSON.stringify({
                  ride_id: parseInt(rideId),
                  payment_status: "paid",
                }),
              });

              setStatus("success");
              setMessage("Payment successful!");
            } catch (err) {
              setStatus("error");
              setMessage(
                err instanceof Error ? err.message : "Payment verification failed"
              );
            }
          } else {
            setStatus("error");
            setMessage("Payment failed");
          }
          setLoading(false);
        },
      });

      handler.openIframe();
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Failed to initialize payment"
      );
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto p-4 md:p-8">
      <div className="flex items-center gap-4 mb-8">
        <button onClick={() => router.back()} className="p-2 hover:bg-general-500 dark:hover:bg-general-700 rounded-full">
          <ArrowLeft className="h-6 w-6 text-secondary-900" />
        </button>
        <h1 className="font-JakartaBold text-2xl text-secondary-900">Payment</h1>
      </div>

      {alreadyPaid ? (
        <div className="text-center py-12">
          <div className="w-20 h-20 rounded-full bg-success-100 flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="h-10 w-10 text-success-500" />
          </div>
          <h2 className="font-JakartaBold text-xl text-secondary-900 mb-2">
            Already Paid
          </h2>
          <p className="font-Jakarta text-secondary-500 mb-8">
            This ride has already been paid for.
          </p>
          <Button onClick={() => router.push(`/ride/${rideId}`)} className="w-full" size="lg">
            View Ride
          </Button>
        </div>
      ) : status === "success" ? (
        <div className="text-center py-12">
          <div className="w-20 h-20 rounded-full bg-success-100 flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="h-10 w-10 text-success-500" />
          </div>
          <h2 className="font-JakartaBold text-xl text-secondary-900 mb-2">
            Payment Successful
          </h2>
          <p className="font-Jakarta text-secondary-500 mb-8">
            {amount ? `GH₵ ${parseFloat(amount).toFixed(2)} paid successfully` : ""}
          </p>
          <Button onClick={() => router.push("/rides")} className="w-full" size="lg">
            View My Rides
          </Button>
        </div>
      ) : status === "error" ? (
        <div className="text-center py-12">
          <div className="w-20 h-20 rounded-full bg-danger-100 flex items-center justify-center mx-auto mb-6">
            <XCircle className="h-10 w-10 text-danger-600" />
          </div>
          <h2 className="font-JakartaBold text-xl text-secondary-900 mb-2">
            Payment Failed
          </h2>
          <p className="font-Jakarta text-secondary-500 mb-8">{message}</p>
          <Button onClick={() => setStatus("idle")} variant="outline" className="w-full" size="lg">
            Try Again
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-general-600 border border-general-100 p-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="h-12 w-12 rounded-full bg-primary-100 flex items-center justify-center">
              <CreditCard className="h-6 w-6 text-primary-500" />
            </div>
            <div>
              <p className="font-JakartaSemiBold text-secondary-900">Pay with Paystack</p>
              <p className="font-Jakarta text-sm text-secondary-500">
                Secure payment via Paystack
              </p>
            </div>
          </div>

          {amount && (
            <div className="bg-general-500 dark:bg-general-700 rounded-xl p-4 mb-6">
              <p className="font-Jakarta text-sm text-secondary-500">Amount</p>
              <p className="font-JakartaBold text-2xl text-secondary-900">
                GH₵ {parseFloat(amount).toFixed(2)}
              </p>
            </div>
          )}

          {(!rideId || !amount || !email) && (
            <p className="mb-4 text-center font-Jakarta text-sm text-secondary-500">
              Open this page from a ride to pay for it.
            </p>
          )}

          {message && (
            <p className="font-Jakarta text-sm text-danger-600 text-center mb-4">{message}</p>
          )}

          <Button
            onClick={handlePaystackPayment}
            loading={loading}
            disabled={!paystackReady || !amount}
            className="w-full"
            size="lg"
          >
            {paystackReady ? "Pay with Paystack" : "Loading payment..."}
          </Button>
        </div>
      )}
    </div>
  );
}

export default function PaymentPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary-500" /></div>}>
      <PaymentContent />
    </Suspense>
  );
}
