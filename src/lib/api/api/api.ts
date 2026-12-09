// castoline/src/lib/api.ts
import { renderSystemSessionHeaders } from "@/lib/services/partial/helper/systemSessionHeaders";

// Unified Frontend API Wrapper
// -------------------------------------------------------------------------------------------------
// IMPORTANT (OPTION A — Secure Architecture):
 
// - Frontend DOES NOT generate signatures
// - Frontend DOES NOT call backend directly
// - Frontend ONLY calls Next.js API routes
// - Next.js server routes handle signing + backend selection
 
// -------------------------------------------------------------------------------------------------

const ACTIVE_BACKEND = process.env.SKEW_LINE_ACTIVE_BACKEND || "dotnet";


// Resolve backend base URL based on active backend type.
// Used by Next.js API routes (server-side), NOT directly by frontend.
// But frontend must send the correct backend ID to internal routes.

export function getBackendBaseUrl(): string {
  switch (ACTIVE_BACKEND) {
    case "laravel":
      return process.env.SKEW_LINE_LARAVEL_BASE_URL?.split(",")[0] || "";

    case "dotnet":
      return process.env.SKEW_LINE_DOTNET_BASE_URL || "";

    case "fastapi":
    default:
      return process.env.SKEW_LINE_FASTAPI_BASE_URL?.split(",")[1] || "";
  }
}

// -------------------------------------------------------------------------------------------------

// Unified frontend fetcher
// 🚫 Frontend NEVER talks to backend directly
// ✔ Always calls: /api/{backend}/{path}
 

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const isInternalApi = path.startsWith("/api");

  // ❌ Block any direct backend access
  if (path.startsWith("http://") || path.startsWith("https://")) {
    throw new Error("Direct backend calls are NOT allowed. Use /api/* internal routes.");
  }

  // -------------------------------------------------------------------------------------------------

  // Final internal API route:
  // /api/{fastapi|laravel|dotnet}/{...path}
  const backendPrefix = `/api/${ACTIVE_BACKEND}`;
  const finalPath = isInternalApi ? path : `${backendPrefix}${path}`;

  // 🔥 DETECT FORMDATA
  const isFormData = options.body instanceof FormData;

  // Build headers as a real Headers object (TypeScript-safe)
  const headers = new Headers({
    ...renderSystemSessionHeaders(),
    ...(options.headers || {}),
  });

  // 🔥 CRITICAL CONTENT-TYPE RULE
  if (isFormData) {
    // ❌ NEVER set Content-Type for FormData
    headers.delete("Content-Type");
  } else if (!headers.has("Content-Type")) {
    // Default to JSON only when not multipart
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(finalPath, {
    ...options,
    headers,
    body: options.body, // ← DO NOT TOUCH / DO NOT STRINGIFY
  });

  // Single-pass body consumption: Read body text once to prevent "body stream already read"
  const rawText = await res.text();
  let parsedData: unknown = null;
  let isJson = false;

  if (rawText.trim()) {
    try {
      parsedData = JSON.parse(rawText);
      isJson = true;
    } catch {
      isJson = false;
    }
  }

  if (!res.ok) {
    let errorMessage = `API Error: ${res.status}`;

    if (isJson && parsedData && typeof parsedData === "object") {
      const errObj = parsedData as Record<string, unknown>;
      const baseMessage =
        (typeof errObj.error === "string" ? errObj.error : undefined) ??
        (typeof errObj.detail === "string" ? errObj.detail : undefined) ??
        (typeof errObj.message === "string" ? errObj.message : undefined);
      const extraErrors = Array.isArray(errObj.errors)
        ? errObj.errors.filter((item): item is string => typeof item === "string" && item.trim().length > 0 && item !== baseMessage)
        : [];
      errorMessage =
        baseMessage && extraErrors.length > 0
          ? `${baseMessage} (${extraErrors.join("; ")})`
          : baseMessage ?? (extraErrors.length > 0 ? extraErrors.join("; ") : errorMessage);

      console.error(`[API ERROR] ${res.status}:`, parsedData);
    } else {
      const trimmedText = rawText.trim();
      if (trimmedText && !trimmedText.startsWith("<")) {
        console.error(`[API ERROR] ${res.status}: ${trimmedText.slice(0, 300)}`);
      } else {
        console.error(`[API ERROR] ${res.status}: Request failed with status ${res.status}`);
      }
    }

    throw new Error(errorMessage);
  }

  if (isJson) {
    return parsedData as T;
  }

  if (!rawText.trim()) {
    return {} as T;
  }

  throw new Error(`Failed to parse JSON from: ${finalPath}`);
}

// -------------------------------------------------------------------------------------------------
