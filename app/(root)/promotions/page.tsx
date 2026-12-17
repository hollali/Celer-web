"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Gift, Ticket, Clock, Check } from "lucide-react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { PROMOS, EXPIRED_PROMOS } from "@/lib/promos";
import { getAppliedPromoCode, setAppliedPromoCode } from "@/lib/storage";

export default function PromotionsPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [applied, setApplied] = useState<string | null>(null);

  useEffect(() => {
    setApplied(getAppliedPromoCode());
  }, []);

  const handleApply = (code: string) => {
    const next = applied === code ? null : code;
    setAppliedPromoCode(next);
    setApplied(next);
    showToast(
      next ? `Promo ${code} applied at checkout.` : `Promo ${code} removed.`,
      next ? "success" : "info"
    );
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
        <h1 className="font-JakartaBold text-2xl text-secondary-900">Promotions</h1>
      </div>

      <div className="mb-8 space-y-3">
        {PROMOS.map((promo) => {
          const isApplied = applied === promo.code;
          return (
            <div
              key={promo.code}
              className={`rounded-2xl border bg-white p-4 dark:bg-general-600 ${
                isApplied ? "border-primary-500" : "border-general-100"
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-100">
                  <Gift className="h-6 w-6 text-primary-500" />
                </div>
                <div className="flex-1">
                  <h3 className="font-JakartaSemiBold text-secondary-900">{promo.title}</h3>
                  <p className="mt-1 font-Jakarta text-sm text-secondary-500">
                    {promo.description}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="rounded-lg bg-primary-100 px-3 py-1 font-JakartaBold text-xs text-primary-500">
                      {promo.code}
                    </span>
                    {promo.expires && (
                      <span className="flex items-center gap-1 font-Jakarta text-xs text-general-200">
                        <Clock className="h-3 w-3" />
                        {promo.expires}
                      </span>
                    )}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant={isApplied ? "success" : "primary"}
                  onClick={() => handleApply(promo.code)}
                  iconLeft={isApplied ? <Check className="h-4 w-4" /> : undefined}
                >
                  {isApplied ? "Applied" : "Apply"}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {EXPIRED_PROMOS.length > 0 && (
        <>
          <h2 className="mb-3 font-JakartaSemiBold text-sm text-secondary-500">Expired</h2>
          <div className="space-y-3">
            {EXPIRED_PROMOS.map((promo) => (
              <div
                key={promo.code}
                className="rounded-2xl border border-general-100 bg-white p-4 opacity-60 dark:bg-general-600"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-general-300">
                    <Ticket className="h-6 w-6 text-general-200" />
                  </div>
                  <div>
                    <h3 className="font-JakartaSemiBold text-secondary-900">{promo.title}</h3>
                    <p className="mt-1 font-Jakarta text-sm text-secondary-500">
                      {promo.description}
                    </p>
                    <span className="mt-1 block font-Jakarta text-xs text-danger-600">
                      {promo.expires}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <p className="mt-8 text-center font-Jakarta text-xs text-general-200">
        Applied codes are automatically used at checkout.
      </p>
    </div>
  );
}
