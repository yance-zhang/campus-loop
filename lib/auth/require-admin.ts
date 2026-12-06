import { NextResponse } from "next/server";
import { requireUser, type AuthContext } from "@/lib/auth/require-user";

export async function requireAdmin(): Promise<AuthContext> {
  const result = await requireUser();
  if (result.response || result.profile?.role === "admin") {
    return result;
  }

  return {
    ...result,
    response: NextResponse.json(
      { error: "Administrator access required." },
      { status: 403 },
    ),
  };
}
