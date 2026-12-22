// src/app/(web)/auth/onetap/page.tsx — replace only the handleCredentialResponse block
'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import Script from 'next/script'
import { oneTapLogin } from '@/lib/services/auth/socialService'
import {
  sanitizeInternalDestination,
  getAuthReturnContext,
  clearAuthReturnContext,
  subscriptionCart,
} from '@/lib/subscriptions/cart-store'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: GoogleIdConfig) => void;
          prompt: (momentCallback?: (notification: unknown) => void) => void;
          renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
          cancel: () => void;
        };
      };
    };
  }
}

interface GoogleIdConfig {
  client_id: string;
  callback: (response: { credential: string; select_by?: string }) => void;
  auto_select?: boolean;
  cancel_on_tap_outside?: boolean;
}

const DEFAULT_LANDING_PATH = "/learner";
const GOOGLE_CLIENT_ID = process.env.SKEW_LINE_GOOGLE_CLIENT_ID;

function resolveOneTapDestination(): string {
  if (typeof window === "undefined") return DEFAULT_LANDING_PATH;
  const params = new URLSearchParams(window.location.search);
  const requested = params.get("returnTo") || params.get("redirectPath") || params.get("next");
  const cleanRequested = sanitizeInternalDestination(requested);
  if (cleanRequested) return cleanRequested;
  const storedCtx = getAuthReturnContext();
  if (storedCtx?.returnTo) return storedCtx.returnTo;
  return DEFAULT_LANDING_PATH;
}

export default function GoogleOneTapPage() {
  const [error, setError] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success'>('idle')
  const buttonRef = useRef<HTMLDivElement>(null)
  const initialized = useRef(false)
  const inFlightRef = useRef(false)

  const handleCredentialResponse = useCallback(
    async (response: { credential: string; select_by?: string }) => {
      if (inFlightRef.current) return
      inFlightRef.current = true
      setStatus('loading')
      setError('')

      try {
        const data = await oneTapLogin({
          credential: response.credential,
          select_by: response.select_by,
          context: "login",
        })

        if (data?.error || data?.success === false) {
          setError(data?.error || data?.message || "One Tap login failed. Please try again.")
          setStatus('idle')
          inFlightRef.current = false
          return
        }

        const safeDestination = resolveOneTapDestination()

        if (data?.user?.id) {
          subscriptionCart.bindToAuthenticatedUser({
            id: data.user.id,
            email: data.user.email,
          })
        }

        if (data?.user && data.user.emailVerified === false) {
          setStatus('success')
          const verifyUrl = `/auth/validate?reason=verification${
            data.user.email ? `&email=${encodeURIComponent(data.user.email)}` : ""
          }&returnTo=${encodeURIComponent(safeDestination)}`
          window.location.assign(verifyUrl)
          return
        }

        if (data?.user?.emailVerified === true) {
          clearAuthReturnContext()
        }

        setStatus('success')
        window.location.assign(safeDestination)
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "One Tap login failed. Please try again.")
        setStatus('idle')
        inFlightRef.current = false
      }
    },
    []
  )

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) {
      console.error("SKEW_LINE_GOOGLE_CLIENT_ID is not set ⚓")
      setError("One Tap is not configured.")
      return
    }

    const tryInit = () => {
      if (initialized.current) return
      if (!window.google?.accounts?.id) return

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleCredentialResponse,
        auto_select: false,
        cancel_on_tap_outside: true,
      })

      window.google.accounts.id.prompt()

      if (buttonRef.current) {
        window.google.accounts.id.renderButton(buttonRef.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "pill",
          width: 320,
        })
      }

      initialized.current = true
    }

    const interval = setInterval(() => {
      tryInit()
      if (initialized.current) clearInterval(interval)
    }, 200)

    return () => {
      clearInterval(interval)
      window.google?.accounts?.id?.cancel()
    }
  }, [handleCredentialResponse])

  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
      />

      <div className="flex flex-col items-center justify-center min-h-[65vh] bg-[#F8FAFC] dark:bg-[#0B1220] px-4 py-12">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111C2E] p-8 shadow-sm text-center flex flex-col items-center gap-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#0D9488]/25 bg-[#0D9488]/10 px-3 py-0.5 text-[11px] font-semibold text-[#0D9488] dark:text-teal-300">
            QuizNurse Single Sign-On
          </div>
          <h1 className="text-2xl font-extrabold text-[#0F172A] dark:text-white">Continue with Google</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 text-center max-w-sm">
            Choose your Google account to continue. This uses Google&apos;s One Tap sign-in.
          </p>

          {error && (
            <div role="alert" className="w-full bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 px-4 py-3 rounded-xl text-sm flex items-center gap-3">
              <span className="flex-1 leading-tight">{error}</span>
            </div>
          )}

          {status === 'loading' && (
            <p className="text-sm font-medium text-[#0D9488]">Signing you in…</p>
          )}
          {status === 'success' && (
            <p className="text-sm font-medium text-emerald-600">Success! Redirecting…</p>
          )}

          <div ref={buttonRef} className="mt-2" />
        </div>
      </div>
    </>
  )
}

// ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// The End By : B.L.S.M.C ; - SkewBlanc - The Winds Chase Us ⚓
// ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────