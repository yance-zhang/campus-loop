import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getListingImagePath } from "@/lib/storage/listing-images";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function moderateListing(
  _request: Request,
  context: RouteContext,
) {
  const { supabase, response } = await requireAdmin();
  if (response) {
    return response;
  }

  const { id } = await context.params;
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json(
      { error: "Listing id is invalid." },
      { status: 400 },
    );
  }

  const { data: listing, error: readError } = await supabase
    .from("listings")
    .select("id, seller_id, image_url")
    .eq("id", id)
    .maybeSingle();

  if (readError) {
    return NextResponse.json(
      { error: "Could not load the listing." },
      { status: 500 },
    );
  }
  if (!listing) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  const imagePath = getListingImagePath(listing.image_url, listing.seller_id);
  if (imagePath) {
    const { error: storageError } = await supabase.storage
      .from("listing-images")
      .remove([imagePath]);
    if (storageError) {
      return NextResponse.json(
        { error: "Could not remove the listing image." },
        { status: 500 },
      );
    }
  }

  const { data, error } = await supabase
    .from("listings")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) {
    return NextResponse.json(
      { error: "Could not remove the listing." },
      { status: 500 },
    );
  }

  if (!data || data.length === 0) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
