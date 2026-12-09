export interface ClientSubscriptionStatusData {
  success: boolean;
  status: string;
  allowed: boolean;
  errorCode?: string;
  planName?: string;
  expiresAt?: string;
  daysRemaining?: number;
  programName?: string;
  message?: string;
  isTrial?: boolean;
  crossPathwayMismatch?: boolean;
  crossPathwayTrialEligible?: boolean;
  subscribedPathway?: "RN" | "PN_LPN";
  requestedPathway?: "RN" | "PN_LPN";
  freeQuestionsRemaining?: number;
  trial?: {
    remaining: number;
    limit: number;
    totalAnswered: number;
    isExhausted: boolean;
    isAllowed: boolean;
  };
  activeSubscriptions?: Array<{
    packageName: string;
    programCode: string;
    programName: string;
    pathways: string[];
  }>;
}

const SUBSCRIPTION_STATUS_TTL_MS = 10_000;

const cachedStatusByEndpoint = new Map<
  string,
  { data: ClientSubscriptionStatusData; cachedAt: number }
>();
const inFlightByEndpoint = new Map<string, Promise<ClientSubscriptionStatusData>>();

export function invalidateClientSubscriptionStatusCache(): void {
  cachedStatusByEndpoint.clear();
}

/**
 * Deduplicated client-side fetcher for `/api/subscriptions/status`.
 * Shares a single in-flight request and short 10s TTL per endpoint query across navbar,
 * dashboard, cards, and exam session so concurrent checks do not hammer the backend.
 */
export async function fetchSubscriptionStatus(options?: {
  forceRefresh?: boolean;
  endpoint?: string;
}): Promise<ClientSubscriptionStatusData> {
  const forceRefresh = options?.forceRefresh === true;
  const endpoint = options?.endpoint || "/api/subscriptions/status";
  const now = Date.now();

  const cached = cachedStatusByEndpoint.get(endpoint);
  if (!forceRefresh && cached && now - cached.cachedAt < SUBSCRIPTION_STATUS_TTL_MS) {
    return cached.data;
  }

  const existingInFlight = inFlightByEndpoint.get(endpoint);
  if (!forceRefresh && existingInFlight) {
    return existingInFlight;
  }

  const promise = (async () => {
    try {
      const res = await fetch(endpoint, {
        headers: { "Cache-Control": "no-store" },
      });
      const data: ClientSubscriptionStatusData = await res.json().catch(() => ({
        success: false,
        status: "Error",
        allowed: false,
      }));
      if (res.ok) {
        cachedStatusByEndpoint.set(endpoint, { data, cachedAt: Date.now() });
      }
      return data;
    } catch {
      return {
        success: false,
        status: "Error",
        allowed: false,
      };
    } finally {
      inFlightByEndpoint.delete(endpoint);
    }
  })();

  inFlightByEndpoint.set(endpoint, promise);
  return promise;
}
