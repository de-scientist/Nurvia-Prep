import { redirect } from "next/navigation";

export default async function ExamsRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolved = await searchParams;
  const params = new URLSearchParams();

  for (const [key, val] of Object.entries(resolved ?? {})) {
    if (typeof val === "string" && val.trim()) {
      params.set(key, val);
    } else if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === "string" && item.trim()) {
          params.append(key, item);
        }
      }
    }
  }

  const qs = params.toString();
  redirect(qs ? `/learner/library?${qs}` : "/learner/library");
}
