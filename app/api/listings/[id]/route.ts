/*
 * Name: Yance
 * Date: December 6, 2026
 * Program: GET, PUT, and DELETE /api/listings/[id]
 *
 * Input: A listing UUID in the route and, for PUT, supported listing fields as JSON.
 * Processing: GET reads one row, PUT validates and updates it, and DELETE removes it; writes require a signed-in user and are restricted by row-level security.
 * Output: JSON for the requested or changed listing, or an HTTP error for invalid input, missing rows, denied access, or database failures.
 * Owners can manage their listings, and administrators can manage any listing under the configured database policies.
 */

import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/require-user";
import { isUuid, parseListingUpdate } from "@/lib/api/listings";
import { getListingImagePath } from "@/lib/storage/listing-images";
import { createClient } from "@/lib/supabase/server";
import type { Listing } from "@/types/database";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  if (!isUuid(id))
    return NextResponse.json(
      { error: "Listing id is invalid." },
      { status: 400 },
    );

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("listings")
    .select(
      "id, seller_id, category_id, title, description, price, condition, status, image_url, created_at, updated_at, categories(name), profiles!listings_seller_id_fkey(display_name, contact_info)",
    )
    .eq("id", id)
    .maybeSingle();

  if (error)
    return NextResponse.json(
      { error: "Could not load listing." },
      { status: 500 },
    );
  if (!data)
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  return NextResponse.json({ listing: data });
}

export async function PUT(request: Request, context: RouteContext) {
  const { supabase, response } = await requireUser();
  if (response) return response;
  const { id } = await context.params;
  if (!isUuid(id))
    return NextResponse.json(
      { error: "Listing id is invalid." },
      { status: 400 },
    );

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "A valid JSON body is required." },
      { status: 400 },
    );
  }

  const parsed = parseListingUpdate(body);
  if ("error" in parsed)
    return NextResponse.json({ error: parsed.error }, { status: 400 });

  const { data, error } = await supabase
    .from("listings")
    .update(parsed.data)
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error)
    return NextResponse.json(
      { error: "Could not update listing." },
      { status: 500 },
    );
  if (!data)
    return NextResponse.json(
      { error: "Listing not found or access denied." },
      { status: 404 },
    );
  return NextResponse.json({ listing: data as Listing });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { supabase, user, response } = await requireUser();
  if (response) return response;
  const { id } = await context.params;
  if (!isUuid(id))
    return NextResponse.json(
      { error: "Listing id is invalid." },
      { status: 400 },
    );

  const { data: listing, error: readError } = await supabase
    .from("listings")
    .select("id, image_url")
    .eq("id", id)
    .maybeSingle();
  if (readError)
    return NextResponse.json(
      { error: "Could not load listing." },
      { status: 500 },
    );
  if (!listing)
    return NextResponse.json(
      { error: "Listing not found or access denied." },
      { status: 404 },
    );

  const imagePath = getListingImagePath(listing.image_url, user!.id);
  if (imagePath) {
    const { error: storageError } = await supabase.storage
      .from("listing-images")
      .remove([imagePath]);
    if (storageError)
      return NextResponse.json(
        { error: "Could not delete the listing image." },
        { status: 500 },
      );
  }

  const { data, error } = await supabase
    .from("listings")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error)
    return NextResponse.json(
      { error: "Could not delete listing." },
      { status: 500 },
    );
  if (!data)
    return NextResponse.json(
      { error: "Listing not found or access denied." },
      { status: 404 },
    );
  return NextResponse.json({ ok: true });
}
