
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/require-admin";

export async function getUsers() {
  const { supabase, response } = await requireAdmin();
  if (response) {
    return response;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, display_name, email, contact_info, role, created_at, updated_at")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "Could not load users." }, { status: 500 });
  }

  return NextResponse.json({ users: data ?? [] });
}
