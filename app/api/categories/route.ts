/*
 * Name: Yance
 * Date: December 6, 2026
 * Program: GET /api/categories
 *
 * Input: A public HTTP GET request with no body.
 * Processing: The handler reads the small category list in name order from Supabase.
 * Output: JSON containing the categories or a 500 response when the query fails.
 * The endpoint gives listing forms and browse filters one shared source of category values.
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("categories").select("id, name").order("name");

  if (error) return NextResponse.json({ error: "Could not load categories." }, { status: 500 });
  return NextResponse.json({ categories: data ?? [] });
}
