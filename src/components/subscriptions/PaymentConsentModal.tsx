"use client";

import * as React from "react";
import Link from "next/link";
import { Lock, ShieldCheck, ExternalLink, X, Loader2 } from "lucide-react";
import { QuizNurseLogo } from "@/components/brand/QuizNurseLogo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface PaymentConsentPlanSummary {
  id: string | number;
  name: string;
  amount: number | null;
  currency?: string;
  pathway: string;
  validityLabel?: string | null;
}

interface PaymentConsentModalProps {
  isOpen: boolean;
  plan: PaymentConsentPlanSummary | null;
  isSubmitting?: boolean;
  onConfirmPay: () => void | Promise<void>;
  onCancel: () => void;
}

export function PaymentConsentModal({
  isOpen,
  plan,
  isSubmitting = false,
  onConfirmPay,
  onCancel,
}: PaymentConsentModalProps) {
  const [agreed, setAgreed] = React.useState(false);
  const checkboxId = React.useId();
  const titleId = React.useId();

  // Reset consent checkbox whenever modal opens or selected plan changes
  React.useEffect(() => {
    if (isOpen) {
      setAgreed(false);
    }
  }, [isOpen, plan?.id]);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onCancel();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onCancel]);

  if (!isOpen || !plan) return null;

  const numericAmount = typeof plan.amount === "number" ? plan.amount : 0;
  const formattedPrice =
    numericAmount === 0
      ? "Free"
      : `${plan.currency && plan.currency !== "USD" ? `${plan.currency} ` : "$"}${numericAmount.toFixed(2)}`;

  const pathwayLabel =
    plan.pathway === "PN_LPN" || plan.pathway === "PN_Exit"
      ? "LPN Pathway"
      : plan.pathway === "RN" || plan.pathway === "RN_Exit"
        ? "RN Pathway"
        : plan.pathway;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#193B42]/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="payment-consent-modal"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#0A6265]/25 bg-[#F1F6F4] text-[#193B42] shadow-2xl dark:border-[#0A6265]/40 dark:bg-[#193B42] dark:text-[#F1F6F4]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#0A6265]/15 bg-white/80 px-5 py-4 dark:bg-[#193B42]/90">
          <div className="flex items-center gap-2.5">
            <QuizNurseLogo size="sm" variant="full" />
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Close payment consent dialog"
            className="rounded-lg p-1.5 text-[#193B42]/70 hover:bg-[#D6E9E3]/60 hover:text-[#193B42] disabled:opacity-50 dark:text-[#F1F6F4]/70 dark:hover:bg-[#0A6265]/30"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          {/* Selected Plan Summary */}
          <div className="rounded-xl border border-[#0A6265]/20 bg-white p-4 shadow-2xs dark:border-[#0A6265]/40 dark:bg-[#0A6265]/15">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#0A6265] dark:text-[#D6E9E3]">
                  {pathwayLabel}
                </p>
                <h2 id={titleId} className="font-brand text-base font-bold text-[#193B42] dark:text-white">
                  {plan.name}
                </h2>
                {plan.validityLabel && (
                  <p className="mt-0.5 text-xs text-[#193B42]/70 dark:text-[#D6E9E3]/80">
                    Access duration: {plan.validityLabel}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <span
                  data-testid="payment-consent-price"
                  className="font-brand text-lg font-extrabold text-[#0A6265] dark:text-[#C58B43]"
                >
                  {formattedPrice}
                </span>
              </div>
            </div>
          </div>

          {/* Security Messaging */}
          <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[#193B42]/85 dark:text-[#D6E9E3]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#0A6265] dark:text-[#C58B43]" aria-hidden="true" />
            <p>
              Our payments are encrypted in transit over HTTPS and processed through our authorized hosted payment provider. Agree to the{" "}
              <Link
                href="/terms#refund-policy"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#0A6265] underline underline-offset-2 hover:text-[#193B42] dark:text-[#D6E9E3] dark:hover:text-white"
              >
                refund policy
              </Link>{" "}
              below to proceed.
            </p>
          </div>

          {/* Explicit Consent Box */}
          <label
            htmlFor={checkboxId}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
              agreed
                ? "border-[#0A6265] bg-[#D6E9E3]/70 dark:border-[#C58B43] dark:bg-[#0A6265]/35"
                : "border-[#0A6265]/25 bg-[#F5EDE2]/75 hover:border-[#0A6265]/50 dark:border-[#0A6265]/40 dark:bg-[#0A6265]/20"
            )}
          >
            <input
              id={checkboxId}
              data-testid="payment-consent-checkbox"
              type="checkbox"
              checked={agreed}
              disabled={isSubmitting}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#0A6265] text-[#0A6265] focus:ring-2 focus:ring-[#0A6265] focus:ring-offset-1"
            />
            <span className="text-xs leading-relaxed text-[#193B42] dark:text-[#F1F6F4]">
              By proceeding to make payment, I agree to the{" "}
              <Link
                href="/terms#refund-policy"
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-0.5 font-semibold text-[#0A6265] underline underline-offset-2 hover:text-[#193B42] dark:text-[#C58B43]"
              >
                refund policy
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>{" "}
              and understand that <strong className="font-bold">all digital subscription purchases are non-refundable</strong> once activated.
            </span>
          </label>

          {/* Actions */}
          <div className="flex flex-col gap-2 pt-1">
            <Button
              type="button"
              data-testid="payment-consent-submit"
              disabled={!agreed || isSubmitting}
              onClick={() => void onConfirmPay()}
              className="h-11 w-full rounded-xl bg-[#0A6265] font-brand text-sm font-bold text-white shadow-sm hover:bg-[#193B42] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Connecting to Secure Checkout…
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  Click to Pay
                </span>
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={isSubmitting}
              onClick={onCancel}
              className="h-9 w-full rounded-xl text-xs font-semibold text-[#193B42]/75 hover:bg-[#D6E9E3]/50 dark:text-[#D6E9E3]"
            >
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
