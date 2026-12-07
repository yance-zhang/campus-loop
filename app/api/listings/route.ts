/*
 * Name: Yance
 * Date: December 6, 2026
 * Program: GET and POST /api/listings
 *
 * Input: GET accepts search, category, price, status, page, and pageSize query parameters; POST accepts listing fields as JSON.
 * Processing: Reads are filtered and paginated, while creates validate the payload and derive the seller from the signed-in session.
 * Output: JSON listings with pagination metadata, or a created listing; invalid input, missing sessions, and database failures return suitable HTTP errors.
 * Supabase applies the current user's row-level security policies to every database operation.
 */

import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/auth/require-user";
import { isUuid, parseListing, parsePage } from "@/lib/api/listings";
import { createClient } from "@/lib/supabase/server";
import type { Listing, ListingStatus } from "@/types/database";

const statuses: ListingStatus[] = ["available", "sold"];

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const mine = params.get("mine") === "true";
  let supabase = await createClient();
  let ownerId: string | null = null;

  if (mine) {
    const auth = await requireUser();
    if (auth.response) return auth.response;
    supabase = auth.supabase;
    ownerId = auth.user!.id;
  }

  const page = parsePage(params.get("page"), 1, 1000000);
  const pageSize = parsePage(params.get("pageSize"), 12, 50);
  const categoryId = params.get("categoryId");
  const query = params.get("q")?.trim();
  const minPrice = params.get("minPrice");
  const maxPrice = params.get("maxPrice");
  const status = params.get("status");

  if (page === null || pageSize === null) {
    return NextResponse.json(
      { error: "page or pageSize is invalid." },
      { status: 400 },
    );
  }
  if (categoryId && !isUuid(categoryId)) {
    return NextResponse.json(
      { error: "categoryId is invalid." },
      { status: 400 },
    );
  }
  if (query && query.length > 120)
    return NextResponse.json({ error: "q is too long." }, { status: 400 });
  if (
    minPrice !== null &&
    (!Number.isFinite(Number(minPrice)) || Number(minPrice) < 0)
  ) {
    return NextResponse.json(
      { error: "minPrice is invalid." },
      { status: 400 },
    );
  }
  if (
    maxPrice !== null &&
    (!Number.isFinite(Number(maxPrice)) || Number(maxPrice) < 0)
  ) {
    return NextResponse.json(
      { error: "maxPrice is invalid." },
      { status: 400 },
    );
  }
  if (
    status &&
    status !== "all" &&
    !statuses.includes(status as ListingStatus)
  ) {
    return NextResponse.json({ error: "status is invalid." }, { status: 400 });
  }

  let dbQuery = supabase
    .from("listings")
    .select(
      "id, seller_id, category_id, title, description, price, condition, status, image_url, created_at, updated_at, categories(name)",
      { count: "exact" },
    )
    .order("created_at", { ascending: false });

  if (!status || status === "available")
    dbQuery = dbQuery.eq("status", "available");
  else if (status !== "all")
    dbQuery = dbQuery.eq("status", status as ListingStatus);
  if (ownerId) dbQuery = dbQuery.eq("seller_id", ownerId);
  if (categoryId) dbQuery = dbQuery.eq("category_id", categoryId);
  if (query) dbQuery = dbQuery.ilike("title", `%${query}%`);
  if (minPrice !== null) dbQuery = dbQuery.gte("price", Number(minPrice));
  if (maxPrice !== null) dbQuery = dbQuery.lte("price", Number(maxPrice));

  const from = (page - 1) * pageSize;
  const { data, count, error } = await dbQuery.range(from, from + pageSize - 1);
  if (error)
    return NextResponse.json(
      { error: "Could not load listings." },
      { status: 500 },
    );

  return NextResponse.json({
    listings: data ?? [],
    page,
    pageSize,
    total: count ?? 0,
  });
}

export async function POST(request: NextRequest) {
  const { supabase, user, response } = await requireUser();
  if (response) return response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "A valid JSON body is required." },
      { status: 400 },
    );
  }

  const parsed = parseListing(body);
  if ("error" in parsed)
    return NextResponse.json({ error: parsed.error }, { status: 400 });

  const { data, error } = await supabase
    .from("listings")
    .insert({ ...parsed.data, seller_id: user!.id })
    .select("*")
    .single();

  if (error)
    return NextResponse.json(
      { error: "Could not create listing." },
      { status: 500 },
    );
  return NextResponse.json({ listing: data as Listing }, { status: 201 });
}
