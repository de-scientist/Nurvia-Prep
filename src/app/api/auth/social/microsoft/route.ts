import { NextRequest } from "next/server";
import { handleSocialAuthInitiation } from "@/lib/auth/social-oauth";

export async function GET(req: NextRequest) {
  return handleSocialAuthInitiation(req, "microsoft");
}
