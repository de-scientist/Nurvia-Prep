"use client";

import * as React from "react";
import Link from "next/link";

export default function AppErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-[#F1F6F4] px-4 py-12 text-[#193B42]">
      <div className="w-full max-w-md rounded-2xl border border-[#D6E9E3] bg-white p-6 sm:p-8 shadow-sm text-center space-y-4">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#F5EDE2] text-[#C58B43] font-bold text-xl">
          !
        </div>
        <h1 className="font-brand text-xl font-bold text-[#193B42]">
          Something went wrong
        </h1>
        <p className="text-sm text-[#193B42]/80 leading-relaxed">
          We encountered an unexpected issue while loading this QuizNurse page. Your progress is safe—please try again or return to the dashboard.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center rounded-xl bg-[#0A6265] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#084e51] transition-colors"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-[#D6E9E3] bg-[#F1F6F4] px-4 py-2.5 text-sm font-semibold text-[#193B42] hover:bg-[#D6E9E3]/60 transition-colors"
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
