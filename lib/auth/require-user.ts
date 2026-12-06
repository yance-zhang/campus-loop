import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { Database, Profile } from "@/types/database";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export type AuthContext = {
  supabase: ServerClient;
  user: User | null;
  profile: Profile | null;
  response: NextResponse | null;
};

export async function requireUser(): Promise<AuthContext> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      supabase,
      user: null,
      profile: null,
      response: NextResponse.json(
        { error: "Sign in required." },
        { status: 401 },
      ),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return {
      supabase,
      user,
      profile: null,
      response: NextResponse.json(
        { error: "Profile not found." },
        { status: 403 },
      ),
    };
  }

  return { supabase, user, profile, response: null };
}

export type { Database };
