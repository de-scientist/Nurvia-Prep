"use client";

import * as React from "react";
import { nurviaApi } from "@/lib/api-client";
import type { ApiResponse, AuthUserDto } from "@/lib/api-types";
import {
  deriveVerificationStatusFromUser,
  getAuthAccountKey,
  sanitizeVerificationErrorMessage,
  shouldShowVerificationDialog,
  subscribeVerificationSync,
  type AuthSessionStatus,
  type EmailVerificationStatus,
} from "@/lib/auth/verification-state";

type AuthStatus = AuthSessionStatus;

// Upper bound for the session/verification check. fetch() has no timeout of its own, so an
// API that accepts the connection but never answers would otherwise keep status at "loading"
// indefinitely. On timeout the status becomes "error"; the user is never treated as verified.
const SESSION_CHECK_TIMEOUT_MS = 15000;

export interface SignInCredentials {
  email: string;
  password?: string;
  pin?: string;
  loginMethod?: string;
  LoginProvider?: string;
  fingerprint?: string;
  dashboardName?: string;
  role?: string;
  rememberMe?: boolean;
}

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUserDto | null;
  error: string | null;
  verificationStatus: EmailVerificationStatus;
  verificationError: string | null;
  isVerificationLoading: boolean;
  requiresEmailVerification: boolean;
  signIn: (credentials: SignInCredentials) => Promise<ApiResponse<AuthUserDto>>;
  signOut: () => Promise<ApiResponse<string>>;
  updateProfile: (name: string) => Promise<ApiResponse<AuthUserDto>>;
  refresh: () => Promise<void>;
  recheckVerification: (options?: { force?: boolean }) => Promise<EmailVerificationStatus>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<AuthStatus>("loading");
  const [user, setUser] = React.useState<AuthUserDto | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] =
    React.useState<EmailVerificationStatus>("loading");
  const [verificationError, setVerificationError] = React.useState<string | null>(null);

  // Generation counter prevents stale in-flight verification checks from leaking across
  // sign-out, session expiration, or rapid account switches.
  const authGenerationRef = React.useRef(0);
  const activeAccountKeyRef = React.useRef<string | null>(null);
  const statusRef = React.useRef<AuthStatus>("loading");
  const userRef = React.useRef<AuthUserDto | null>(null);
  const inFlightCheckRef = React.useRef<{
    generation: number;
    promise: Promise<{
      authStatus: AuthStatus;
      verificationStatus: EmailVerificationStatus;
      user: AuthUserDto | null;
    }>;
  } | null>(null);

  statusRef.current = status;
  userRef.current = user;

  const runAuthoritativeSessionCheck = React.useCallback(
    async (options?: {
      force?: boolean;
      preserveAuthenticatedOnTransientError?: boolean;
      showLoadingState?: boolean;
      fallbackUser?: AuthUserDto | null;
    }): Promise<{
      authStatus: AuthStatus;
      verificationStatus: EmailVerificationStatus;
      user: AuthUserDto | null;
    }> => {
      const force = options?.force === true;
      const currentGen = authGenerationRef.current;

      // Deduplicate concurrent checks within the same authentication lifecycle
      if (!force && inFlightCheckRef.current && inFlightCheckRef.current.generation === currentGen) {
        return inFlightCheckRef.current.promise;
      }

      const generation = force ? ++authGenerationRef.current : currentGen;
      const fallbackUser = options?.fallbackUser ?? userRef.current;
      const preserveAuthenticated =
        options?.preserveAuthenticatedOnTransientError ??
        (statusRef.current === "authenticated" && fallbackUser !== null);

      if (options?.showLoadingState) {
        setVerificationStatus("loading");
        setVerificationError(null);
      }

      const checkPromise = (async () => {
        const controller = new AbortController();
        const timer = setTimeout(
          () =>
            controller.abort(
              new Error(
                "QuizNurse took too long to verify your sign-in status. Check your connection and try again."
              )
            ),
          SESSION_CHECK_TIMEOUT_MS
        );

        let response: ApiResponse<AuthUserDto>;
        try {
          response = await nurviaApi.getCurrentUser({ signal: controller.signal });
        } finally {
          clearTimeout(timer);
        }

        // Discard stale responses if another sign-in, sign-out, or forced recheck began
        if (generation !== authGenerationRef.current) {
          return {
            authStatus: statusRef.current,
            verificationStatus: deriveVerificationStatusFromUser(userRef.current),
            user: userRef.current,
          };
        }

        if (response.success && response.data) {
          const nextUser = response.data;
          const nextAccountKey = getAuthAccountKey(nextUser);
          const nextVerification = deriveVerificationStatusFromUser(nextUser);

          activeAccountKeyRef.current = nextAccountKey;
          setUser(nextUser);
          setStatus("authenticated");
          setError(null);
          setVerificationStatus(nextVerification);
          setVerificationError(
            nextVerification === "error"
              ? "We couldn't confirm your email verification status from the server. Please retry."
              : null
          );

          return {
            authStatus: "authenticated" as AuthStatus,
            verificationStatus: nextVerification,
            user: nextUser,
          };
        }

        if (response.statusCode === 401) {
          activeAccountKeyRef.current = null;
          setUser(null);
          setStatus("unauthenticated");
          setError(null);
          setVerificationStatus("loading");
          setVerificationError(null);

          return {
            authStatus: "unauthenticated" as AuthStatus,
            verificationStatus: "loading" as EmailVerificationStatus,
            user: null,
          };
        }

        // Explicit failure handling: NEVER treat an API failure or timeout as verified,
        // and NEVER falsely classify a verified user as unverified during a transient outage.
        const safeErrMsg = sanitizeVerificationErrorMessage(
          response.message,
          response.statusCode,
          "status"
        );

        if (preserveAuthenticated && fallbackUser) {
          activeAccountKeyRef.current = getAuthAccountKey(fallbackUser);
          setUser(fallbackUser);
          setStatus("authenticated");
          setError(null);
          setVerificationStatus("error");
          setVerificationError(safeErrMsg);
          return {
            authStatus: "authenticated" as AuthStatus,
            verificationStatus: "error" as EmailVerificationStatus,
            user: fallbackUser,
          };
        }

        activeAccountKeyRef.current = null;
        setUser(null);
        setStatus("error");
        setError(response.message || "Unable to verify your sign-in status.");
        setVerificationStatus("error");
        setVerificationError(safeErrMsg);

        return {
          authStatus: "error" as AuthStatus,
          verificationStatus: "error" as EmailVerificationStatus,
          user: null,
        };
      })();

      inFlightCheckRef.current = { generation, promise: checkPromise };

      try {
        return await checkPromise;
      } finally {
        if (inFlightCheckRef.current?.promise === checkPromise) {
          inFlightCheckRef.current = null;
        }
      }
    },
    []
  );

  const refresh = React.useCallback(async () => {
    await runAuthoritativeSessionCheck({
      force: false,
      preserveAuthenticatedOnTransientError: statusRef.current === "authenticated" && userRef.current !== null,
      showLoadingState: statusRef.current !== "authenticated",
    });
  }, [runAuthoritativeSessionCheck]);

  const recheckVerification = React.useCallback(
    async (options?: { force?: boolean }): Promise<EmailVerificationStatus> => {
      const result = await runAuthoritativeSessionCheck({
        force: options?.force ?? true,
        preserveAuthenticatedOnTransientError: true,
        showLoadingState: options?.force === true && verificationStatus === "error",
      });
      return result.verificationStatus;
    },
    [runAuthoritativeSessionCheck, verificationStatus]
  );

  // Initial session & background email-verification check on app load
  React.useEffect(() => {
    void runAuthoritativeSessionCheck({
      force: false,
      preserveAuthenticatedOnTransientError: false,
      showLoadingState: true,
    });
  }, [runAuthoritativeSessionCheck]);

  // Listen for profile avatar updates
  React.useEffect(() => {
    const handleAvatarUpdated = () => {
      void runAuthoritativeSessionCheck({
        force: true,
        preserveAuthenticatedOnTransientError: true,
      });
    };
    window.addEventListener("nurvia:avatar-updated", handleAvatarUpdated);
    return () => {
      window.removeEventListener("nurvia:avatar-updated", handleAvatarUpdated);
    };
  }, [runAuthoritativeSessionCheck]);

  // Cross-tab & tab-return synchronization while verification is pending or errored.
  // Verified users do not trigger extra background checks on focus or storage events.
  React.useEffect(() => {
    if (
      status !== "authenticated" ||
      (verificationStatus !== "unverified" && verificationStatus !== "error")
    ) {
      return;
    }

    return subscribeVerificationSync(() => {
      void runAuthoritativeSessionCheck({
        force: true,
        preserveAuthenticatedOnTransientError: true,
      });
    });
  }, [status, verificationStatus, runAuthoritativeSessionCheck]);

  const signIn = React.useCallback(
    async (credentials: SignInCredentials): Promise<ApiResponse<AuthUserDto>> => {
      // Invalidate any previous account's in-flight check before establishing a new session
      const loginGen = ++authGenerationRef.current;
      inFlightCheckRef.current = null;
      activeAccountKeyRef.current = null;
      setVerificationStatus("loading");
      setVerificationError(null);

      const response = await nurviaApi.login(credentials);
      if (loginGen !== authGenerationRef.current) {
        return response;
      }

      if (response.success && response.data) {
        const provisionalUser = response.data;
        activeAccountKeyRef.current = getAuthAccountKey(provisionalUser);

        // Immediately run the authoritative background email-verification check via /api/auth/me
        // before settling authenticated UI state so verified users proceed seamlessly without
        // seeing the verification dialog and unverified users are confirmed authoritatively.
        const resolved = await runAuthoritativeSessionCheck({
          force: true,
          preserveAuthenticatedOnTransientError: true,
          showLoadingState: true,
          fallbackUser: provisionalUser,
        });

        if (resolved.authStatus === "authenticated" && resolved.user) {
          return {
            ...response,
            data: resolved.user,
          };
        }
      }

      return response;
    },
    [runAuthoritativeSessionCheck]
  );

  const signOut = React.useCallback(async () => {
    // Invalidate all in-flight verification checks immediately
    authGenerationRef.current += 1;
    inFlightCheckRef.current = null;
    activeAccountKeyRef.current = null;

    const response = await nurviaApi.logout({
      scope: "distinct",
      target_dashboard: user?.role?.toLowerCase() === "learner" ? "learner" : "admin",
    });
    // Local HttpOnly cookies are always cleared by /api/auth/logout; clear client state too.
    setUser(null);
    setStatus("unauthenticated");
    setVerificationStatus("loading");
    setVerificationError(null);
    setError(
      response.success
        ? null
        : response.message || "Sign-out completed locally, but backend revocation failed."
    );
    return response;
  }, [user]);

  const updateProfile = React.useCallback(async (name: string) => {
    const response = await nurviaApi.updateProfile({ name });
    if (response.success && response.data) {
      setUser((prev) =>
        prev
          ? {
              ...prev,
              ...response.data,
              // Preserve authoritative verification status if profile update payload omits it
              emailVerified:
                typeof response.data?.emailVerified === "boolean"
                  ? response.data.emailVerified
                  : prev.emailVerified,
            }
          : response.data ?? null
      );
    }
    return response;
  }, []);

  const isVerificationLoading = status === "authenticated" && verificationStatus === "loading";
  const requiresEmailVerification = shouldShowVerificationDialog({
    authStatus: status,
    verificationStatus,
    user,
  });

  const value = React.useMemo(
    () => ({
      status,
      user,
      error,
      verificationStatus,
      verificationError,
      isVerificationLoading,
      requiresEmailVerification,
      signIn,
      signOut,
      updateProfile,
      refresh,
      recheckVerification,
    }),
    [
      status,
      user,
      error,
      verificationStatus,
      verificationError,
      isVerificationLoading,
      requiresEmailVerification,
      signIn,
      signOut,
      updateProfile,
      refresh,
      recheckVerification,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useOptionalAuth(): AuthContextValue | null {
  return React.useContext(AuthContext);
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
